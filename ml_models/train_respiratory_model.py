"""Rebuild the respiratory triage model with one command (#131-#138, #142, #155, #162, #182, #183).

    .venv/Scripts/python.exe ml_models/train_respiratory_model.py

Order of use: the training split fits everything; the validation split picks the
urgent threshold; the test split is read once, at the end. Every number in the
generated reports is computed here. Nothing is typed in by hand.
"""
import argparse
import hashlib
import json
import math
import os
import platform
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "2")

import joblib
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import sklearn
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline
from lightgbm import LGBMClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import KNNImputer, SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, f1_score, log_loss, precision_score, roc_auc_score, roc_curve
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_predict
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

sys.path.insert(0, str(Path(__file__).parent))
from feature_schema import FEATURES, MEASUREMENTS, from_dataset, to_numeric

SEED = 42
ROOT = Path(__file__).resolve().parent.parent
ARTIFACTS = ROOT / "ml_models" / "artifacts"
REPORTS = ROOT / "reports" / "respiratory_model"
BACKEND = ROOT / "backend" / "models"
CLASSES = ["normal", "high", "urgent"]
URGENT = 2
LIMITATION = (
    "All 160 records are synthetic: dataset/generate_datasets.js draws the vital signs from ranges chosen "
    "for each triage label. The labels are therefore easy to recover and these scores do NOT show how the "
    "model performs on real patients. The model is not clinically validated."
)


def sha256(path):
    # Normalised line endings keep the hash identical on Windows and Linux checkouts.
    data = Path(path).read_bytes()
    if Path(path).suffix in {".json", ".md"}:
        data = data.replace(b"\r\n", b"\n")
    return hashlib.sha256(data).hexdigest()


def load(split):
    rows = json.loads((ROOT / "dataset" / f"{split}_dataset.json").read_text(encoding="utf8"))
    clean = [from_dataset(r) for r in rows]
    x = np.array([to_numeric(r) for r in clean])
    y = np.array([CLASSES.index(r["groundTruth"]["triage"]) for r in rows])
    return x, y, clean, {r["subjectId"] for r in rows}


def folds():
    return StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)


def make(clf, imputer=None, smote=False):
    steps = [("imputer", imputer or SimpleImputer(strategy="median", keep_empty_features=True))]
    if smote:
        steps.append(("smote", SMOTE(random_state=SEED, k_neighbors=3)))
    return Pipeline(steps + [("scaler", StandardScaler()), ("clf", clf)])


def wilson(hits, n):
    if not n:
        return None
    p, z = hits / n, 1.96
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return [round(max(0, centre - half), 3), round(min(1, centre + half), 3)]


def decide(proba, threshold):
    return np.where(proba[:, URGENT] >= threshold, URGENT, np.argmax(proba[:, :URGENT], axis=1))


def metrics(y, proba, threshold=None):
    pred = np.argmax(proba, axis=1) if threshold is None else decide(proba, threshold)
    pos, neg = y == URGENT, y != URGENT
    tp, tn = int(((pred == URGENT) & pos).sum()), int(((pred != URGENT) & neg).sum())
    one_hot = np.eye(3)[y]
    return {
        "n": int(len(y)),
        "urgent_sensitivity": round(tp / pos.sum(), 4) if pos.any() else None,
        "urgent_sensitivity_ci95": wilson(tp, int(pos.sum())),
        "urgent_specificity": round(tn / neg.sum(), 4) if neg.any() else None,
        "urgent_specificity_ci95": wilson(tn, int(neg.sum())),
        "urgent_precision": round(float(precision_score(pos, pred == URGENT, zero_division=0)), 4),
        "urgent_f1": round(float(f1_score(pos, pred == URGENT, zero_division=0)), 4),
        "macro_f1": round(float(f1_score(y, pred, average="macro", labels=[0, 1, 2], zero_division=0)), 4),
        "urgent_auc": round(float(roc_auc_score(pos, proba[:, URGENT])), 4) if pos.any() and neg.any() else None,
        "brier": round(float(((proba - one_hot) ** 2).sum(axis=1).mean()), 4),
        "log_loss": round(float(log_loss(y, proba, labels=[0, 1, 2])), 4),
    }


def cv_metrics(model, x, y):
    """Out-of-fold predictions: imputer, SMOTE and scaler are refitted inside every fold."""
    return metrics(y, cross_val_predict(model, x, y, cv=folds(), method="predict_proba"))


def logistic(**kw):
    return LogisticRegression(max_iter=5000, random_state=SEED, **kw)


def forest(**kw):
    return RandomForestClassifier(100, class_weight="balanced", random_state=SEED, n_jobs=2, **kw)


def fit_calibrated(params, x, y):
    base = Pipeline([("imputer", SimpleImputer(strategy="median", keep_empty_features=True)), ("clf", forest(**params))])
    return CalibratedClassifierCV(base, method="sigmoid", cv=folds(), ensemble=False).fit(x, y)


def export(model, names):
    """Plain numbers so Node can run exactly the same model (#143)."""
    inner = model.calibrated_classifiers_[0]
    pipe, cals = inner.estimator, inner.calibrators
    trees = []
    for est in pipe.named_steps["clf"].estimators_:
        t = est.tree_
        value = t.value[:, 0, :] / t.value[:, 0, :].sum(axis=1, keepdims=True)
        trees.append({"feature": t.feature.tolist(), "threshold": t.threshold.tolist(), "left": t.children_left.tolist(), "right": t.children_right.tolist(),
                      "cover": t.weighted_n_node_samples.tolist(), "value": value.tolist()})
    return {"features": names, "impute": pipe.named_steps["imputer"].statistics_.tolist(), "trees": trees,
            "calibration": [{"a": float(c.a_), "b": float(c.b_)} for c in cals]}


def fairness(y, proba, rows, threshold):
    """Pooled out-of-fold audit by sex and age band (#138)."""
    def band(age):
        return "child_0_17" if age < 18 else "adult_18_39" if age < 40 else "middle_40_64" if age < 65 else "older_65_plus"
    groups = {f"sex:{s}": np.array([r["sex"] == s for r in rows]) for s in ("male", "female")}
    groups.update({f"age:{b}": np.array([band(r["age"]) == b for r in rows]) for b in ("child_0_17", "adult_18_39", "middle_40_64", "older_65_plus")})
    keep = ("n", "urgent_sensitivity", "urgent_sensitivity_ci95", "urgent_specificity", "urgent_specificity_ci95")
    return {k: {m: v for m, v in metrics(y[mask], proba[mask], threshold).items() if m in keep} for k, mask in groups.items() if mask.any()}


def urgent_shap(model, x):
    """SHAP values for the urgent class, before calibration (#137). Node must reproduce them."""
    import shap
    pipe = model.calibrated_classifiers_[0].estimator
    values = shap.TreeExplainer(pipe.named_steps["clf"]).shap_values(pipe.named_steps["imputer"].transform(x), check_additivity=True)
    return values[URGENT] if isinstance(values, list) else values[:, :, URGENT]


def plots(y, proba, threshold, folder):
    fpr, tpr, _ = roc_curve(y == URGENT, proba[:, URGENT])
    fig, ax = plt.subplots(figsize=(4.6, 4.2))
    ax.plot(fpr, tpr, color="#0f766e", linewidth=2)
    ax.plot([0, 1], [0, 1], color="#94a3b8", linestyle="--", linewidth=1)
    ax.set(xlabel="1 - specificity", ylabel="Sensitivity", title=f"ROC, urgent class (synthetic test, n={len(y)})")
    fig.tight_layout(); fig.savefig(folder / "roc_curve.png", dpi=130, metadata={"Software": None}); plt.close(fig)
    cm = confusion_matrix(y, decide(proba, threshold), labels=[0, 1, 2])
    fig, ax = plt.subplots(figsize=(4.6, 4.2))
    ax.imshow(cm, cmap="Blues")
    for i in range(3):
        for j in range(3):
            ax.text(j, i, cm[i, j], ha="center", va="center", color="white" if cm[i, j] > cm.max() / 2 else "#0f172a")
    ax.set(xticks=range(3), yticks=range(3), xticklabels=CLASSES, yticklabels=CLASSES, xlabel="Predicted", ylabel="Label", title=f"Confusion matrix (synthetic test, n={len(y)})")
    fig.tight_layout(); fig.savefig(folder / "confusion_matrix.png", dpi=130, metadata={"Software": None}); plt.close(fig)
    return {"confusion_matrix": cm.tolist(), "roc": {"fpr": [round(float(v), 4) for v in fpr], "tpr": [round(float(v), 4) for v in tpr]}}


def table(rows, columns):
    def cell(v):
        return "—" if v is None else f"{v[0]}–{v[1]}" if isinstance(v, list) else str(v)
    head = "| Model | " + " | ".join(columns) + " |\n|" + "---|" * (len(columns) + 1)
    return head + "\n" + "\n".join(f"| {name} | " + " | ".join(cell(m.get(c)) for c in columns) + " |" for name, m in rows.items())


def model_card(r):
    test, cols = r["test"], ["n", "urgent_sensitivity", "urgent_sensitivity_ci95", "urgent_specificity", "urgent_specificity_ci95", "urgent_f1", "urgent_auc"]
    return f"""# Model Card: respiratory triage support (`{r['version']}`)

> **Not clinically validated. Not for use without a doctor.** {LIMITATION}

## Model
- Type: random forest (100 trees), sigmoid-calibrated, seed {SEED}. Trained {r['trained_at'][:10]} with scikit-learn {r['environment']['scikit-learn']}.
- Output: triage tier (normal / high / urgent), probability, top contributing factors. It does not diagnose and never proposes a medicine.
- Final tier: the most severe of the model, the clinical rules and the red flags. Red flags can only raise the tier.
- Second model without SpO2, respiratory rate, temperature and heart rate, used when SpO2 was not measured.

## Data
- Source: `dataset/*.json`, generated by `dataset/generate_datasets.js`. **Synthetic, no real patients.**
- Size: {r['data']['train']['n']} training, {r['data']['validation']['n']} validation, {r['data']['test']['n']} test records; no subject appears in two splits.
- Inputs used ({len(FEATURES)}): {', '.join(FEATURES)}.
- Not in the data, so not used by the model and their effect on accuracy is unknown: orthopnea/PND, leg edema, constitutional symptoms, ACT, CAT, PEF, spirometry, BMI. The clinical rules and the doctor view do use them.

## Results on the frozen synthetic test split
{table({'Full model': test['full'], 'Without measurements': test['symptoms_only']}, cols)}

With only {test['full']['n']} test records the 95% intervals are wide. Baselines, imbalance handling, calibration and fairness: `reports/respiratory_model/EVALUATION.md`.

## Known failures and risks
- The training data has no missing measurements, so behaviour with missing values was not evaluated on realistic gaps.
- Performance on real patients is unknown; expect it to be worse than the table above.
- A missing measurement other than SpO2 is imputed with the training median, which can hide risk. Confidence is lowered and the doctor is alerted.
- Children, pregnancy and rare diseases are thinly represented.
- The symptoms-only model cannot see silent hypoxia.

## Required before clinical use
Real, consented, doctor-labelled Egyptian cases; external validation; review by a chest physician; regulatory review.

## History
Metrics published for `resp_rf_v1.0.2` (sensitivity 96.2%, AUROC 0.974, N = 2,450) had no supporting data or training code in this repository and were withdrawn.
"""


def evaluation_report(r):
    cols = ["urgent_sensitivity", "urgent_specificity", "macro_f1", "urgent_auc", "log_loss"]
    fair = table(r["fairness"], ["n", "urgent_sensitivity", "urgent_sensitivity_ci95", "urgent_specificity", "urgent_specificity_ci95"]).replace("| Model |", "| Group |", 1)
    return f"""# Respiratory model evaluation: `{r['version']}`

> {LIMITATION}

## Baselines (stratified 5-fold, out-of-fold, training split)
{table(r['baselines'], cols)}

Selection rule, fixed in the script before scoring: highest urgent sensitivity; models within 0.02 are treated as tied and the earliest in the table (simplest first) wins. Selected: **{r['selected']}**.

## Missing values and class imbalance (random forest)
{table(r['preparation'], cols)}

SMOTE, imputation and scaling run inside each fold on training rows only. The synthetic data has no missing values, so the two imputers cannot be told apart here.

## Hyperparameters
Grid search over {r['tuning']['candidates']} settings, maximising urgent sensitivity then lowest log loss: `{r['tuning']['best']}`.

## Calibration (out-of-fold)
{table(r['calibration'], ['brier', 'log_loss'])}

Sigmoid is used. Isotonic needs far more than {r['data']['train']['n']} records to be reliable.

## Fairness audit (training + validation, out-of-fold)
{fair}

Groups are small, so a gap or its absence is not proof either way.

## Final test (read once, threshold {r['threshold']})
{table({'Full model': r['test']['full'], 'Without measurements': r['test']['symptoms_only']}, ['n'] + cols)}

![ROC](roc_curve.png) ![Confusion matrix](confusion_matrix.png)

## Effect of the new questions (#118-#130)
Cannot be measured: no training record contains these answers. A model score with and without them would be identical by construction.
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", default="resp_rf_v2.0.0")
    parser.add_argument("--note", default="Reproducible training on the synthetic dataset")
    args = parser.parse_args()

    x, y, rows, ids = load("train")
    xv, yv, rows_v, ids_v = load("validation")
    if ids & ids_v:
        raise SystemExit("Patient leakage between splits.")

    baselines = {
        "Logistic Regression": make(logistic(class_weight="balanced")),
        "Random Forest": make(RandomForestClassifier(200, class_weight="balanced", random_state=SEED, n_jobs=2)),
        "XGBoost": make(XGBClassifier(n_estimators=120, max_depth=3, learning_rate=0.1, random_state=SEED, n_jobs=2)),
        "LightGBM": make(LGBMClassifier(n_estimators=120, num_leaves=7, min_child_samples=5, class_weight="balanced", random_state=SEED, n_jobs=2, verbose=-1)),
        "Calibrated Classifier": CalibratedClassifierCV(make(logistic(class_weight="balanced")), method="sigmoid", cv=3),
    }
    base_scores = {k: cv_metrics(m, x, y) for k, m in baselines.items()}
    best = max(m["urgent_sensitivity"] for m in base_scores.values())
    selected = next(k for k, m in base_scores.items() if m["urgent_sensitivity"] >= best - 0.02)
    if selected != "Random Forest":
        raise SystemExit(f"{selected} was selected, but tuning and the Node export below are written for Random Forest.")

    preparation = {
        "No balancing, median": make(RandomForestClassifier(100, random_state=SEED, n_jobs=2)),
        "class_weight=balanced, median": make(forest()),
        "SMOTE, median": make(RandomForestClassifier(100, random_state=SEED, n_jobs=2), smote=True),
        "class_weight=balanced, KNN": make(forest(), KNNImputer(n_neighbors=5)),
    }
    preparation = {k: cv_metrics(m, x, y) for k, m in preparation.items()}

    grid = GridSearchCV(make(forest()), {"clf__max_depth": [3, 5, None], "clf__min_samples_leaf": [1, 3, 5]}, cv=folds(),
                        scoring={"urgent": lambda m, a, b: float((m.predict(a)[b == URGENT] == URGENT).mean()), "nll": "neg_log_loss"},
                        refit=lambda cv: int(np.lexsort((-cv["mean_test_nll"], -cv["mean_test_urgent"]))[0])).fit(x, y)
    params = {k.removeprefix("clf__"): v for k, v in grid.best_params_.items()}

    tuned = make(forest(**params))
    calibration = {"Uncalibrated": cv_metrics(tuned, x, y)}
    for method in ("sigmoid", "isotonic"):
        calibration[method] = cv_metrics(CalibratedClassifierCV(tuned, method=method, cv=3), x, y)

    full = fit_calibrated(params, x, y)
    keep = [i for i, name in enumerate(FEATURES) if name not in MEASUREMENTS]
    symptoms = fit_calibrated(params, x[:, keep], y)

    # Lowest threshold that keeps validation specificity at 0.90 or more: favours sensitivity.
    def pick(model, xval):
        proba = model.predict_proba(xval)
        ok = [t for t in np.arange(0.2, 0.51, 0.05) if metrics(yv, proba, t)["urgent_specificity"] >= 0.9]
        return round(float(ok[0] if ok else 0.5), 2)
    threshold, threshold_s = pick(full, xv), pick(symptoms, xv[:, keep])

    x_all, y_all = np.vstack([x, xv]), np.concatenate([y, yv])
    oof = cross_val_predict(CalibratedClassifierCV(tuned, method="sigmoid", cv=3), x_all, y_all, cv=folds(), method="predict_proba")
    audit = fairness(y_all, oof, rows + rows_v, threshold)
    importance = np.abs(urgent_shap(full, x)).mean(axis=0)

    xt, yt, rows_t, ids_t = load("test")
    if ids_t & (ids | ids_v):
        raise SystemExit("Patient leakage between splits.")
    proba_t = full.predict_proba(xt)

    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    REPORTS.mkdir(parents=True, exist_ok=True)
    joblib_path = ARTIFACTS / f"{args.version}.joblib"
    if joblib_path.exists():
        archive = ARTIFACTS / "archive"
        archive.mkdir(exist_ok=True)
        stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        shutil.copy2(joblib_path, archive / f"{args.version}-{stamp}.joblib")

    environment = {"python": platform.python_version(), "scikit-learn": sklearn.__version__, "numpy": np.__version__, "joblib": joblib.__version__}
    joblib.dump({"version": args.version, "classes": CLASSES, "features": FEATURES, "full": full, "symptoms_only": symptoms, "environment": environment}, joblib_path)
    reference = {f: {"mean": round(float(x[:, i].mean()), 4), "std": round(float(x[:, i].std()), 4), "edges": np.quantile(x[:, i], [0.2, 0.4, 0.6, 0.8]).round(3).tolist()} for i, f in enumerate(FEATURES)}
    reference["_quintiles"] = {f: np.bincount(np.searchsorted(reference[f]["edges"], x[:, i], side="right"), minlength=5).tolist() for i, f in enumerate(FEATURES)}
    parity = [{"input": x_row.tolist(), "full": full.predict_proba(x_row[None])[0].tolist(), "symptoms_only": symptoms.predict_proba(x_row[None, keep])[0].tolist(), "urgent_shap": urgent_shap(full, x_row[None])[0].tolist()} for x_row in xt[:8]]
    names_s = [FEATURES[i] for i in keep]
    serving = {"version": args.version, "classes": CLASSES, "clinically_validated": False, "limitation": LIMITATION,
               "full": {**export(full, FEATURES), "threshold": threshold}, "symptoms_only": {**export(symptoms, names_s), "threshold": threshold_s},
               "training_reference": reference, "parity": parity}
    serving_path = ARTIFACTS / f"{args.version}.json"
    serving_path.write_text(json.dumps(serving, separators=(",", ":")) + "\n", encoding="utf8", newline="\n")

    result = {
        "version": args.version, "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "seed": SEED, "environment": environment,
        "data": {s: {"n": n, "sha256": sha256(ROOT / "dataset" / f"{s}_dataset.json"), "synthetic": True} for s, n in (("train", len(y)), ("validation", len(yv)), ("test", len(yt)))},
        "baselines": base_scores, "selected": selected, "preparation": preparation,
        "tuning": {"candidates": len(grid.cv_results_["params"]), "best": params}, "calibration": calibration, "threshold": threshold,
        "fairness": audit, "importance": dict(sorted(zip(FEATURES, importance.round(4).tolist()), key=lambda kv: -kv[1])),
        "test": {"full": metrics(yt, proba_t, threshold), "symptoms_only": metrics(yt, symptoms.predict_proba(xt[:, keep]), threshold_s)},
        "plots": plots(yt, proba_t, threshold, REPORTS), "clinically_validated": False, "limitation": LIMITATION,
    }
    (REPORTS / "evaluation.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf8", newline="\n")
    (REPORTS / "EVALUATION.md").write_text(evaluation_report(result), encoding="utf8", newline="\n")
    (ROOT / "ml_models" / "MODEL_CARD.md").write_text(model_card(result), encoding="utf8", newline="\n")
    manifest = {"active": args.version, "files": {p.name: sha256(p) for p in (joblib_path, serving_path)}, "frozen_test_sha256": result["data"]["test"]["sha256"], "environment": environment, "clinically_validated": False}
    (ARTIFACTS / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf8", newline="\n")
    # Only backend/ is uploaded with the cloud function, so it gets its own copy.
    BACKEND.mkdir(parents=True, exist_ok=True)
    for name in (serving_path.name, "manifest.json"):
        shutil.copyfile(ARTIFACTS / name, BACKEND / name)
    for name in ("evaluation.json", "roc_curve.png", "confusion_matrix.png"):
        shutil.copyfile(REPORTS / name, BACKEND / name)
    with (ROOT / "ml_models" / "experiments.jsonl").open("a", encoding="utf8", newline="\n") as log:
        log.write(json.dumps({"at": result["trained_at"], "version": args.version, "note": args.note, "params": params, "cv": {k: v["urgent_sensitivity"] for k, v in base_scores.items()}, "test": result["test"]["full"], "synthetic_data": True}) + "\n")
    print(json.dumps({"version": args.version, "selected": selected, "params": params, "thresholds": [threshold, threshold_s], "test": result["test"], "baselines": base_scores}, indent=1))


if __name__ == "__main__":
    main()
