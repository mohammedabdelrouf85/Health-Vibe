# HealthVibe AI — Machine Learning Models (`ml_models/`)

This directory houses the clinical machine learning models, inference engines, feature extraction pipelines, model registries, reproducibility verification engines, and evaluation suites for **HealthVibe AI**.

---

## 📂 Directory Layout

```
ml_models/
├── requirements.txt                 # Strictly pinned Python ML dependencies (== only)
├── MODEL_CARD.md                    # FDA/WHO-aligned clinical model card for resp_rf_v1.0.2
├── README.md                        # Architectural documentation and usage guide
├── model_registry.json              # Version catalog, hyperparameters, validation hashes & seed
├── reproducibility_service.js       # Output determinism verification & requirements auditor
├── feature_extractor.js             # Standardized feature normalization & boundary clamping
├── evaluate_spo2_preprocessing.js    # SpO₂ encoding, imputation, and held-out robustness comparison
├── evaluate_respiratory_rate_preprocessing.js # Respiratory-rate preprocessing and robustness comparison
├── evaluate_mmrc_preprocessing.js      # mMRC encoding and labeled-holdout availability check
├── respiratory_rf_classifier.js     # Random Forest clinical inference engine & safety rules
├── training_pipeline.py             # Python training script (Deterministic RANDOM_SEED = 42)
└── evaluate_models.js               # Clinical benchmark & reproducibility runner
```

---

## 🧠 Active Production Model

| Property | Value |
| :--- | :--- |
| **Model ID** | `resp_rf_v1.0.2` |
| **Algorithm** | Hand-written rules in `respiratory_rf_classifier.js` (not a trained model) |
| **Clinical Specialty** | Pulmonology Triage & Urgency Stratification |
| **Random Seed** | `42` (Strictly pinned across Python & Node.js) |
| **Reproducibility Guarantee** | Zero variance ($s = 0.000$) on identical inputs |
| **Measured performance** | None on record. Earlier figures were withdrawn, see [MODEL_CARD.md](MODEL_CARD.md) |
| **Safety Overrides** | Hard triage triggers for $SpO_2 < 90\%$, $RR \ge 32$, and hemoptysis |

---

## 💻 Quick Usage Example (Node.js)

```javascript
const { RespiratoryRFClassifier } = require('./respiratory_rf_classifier');

const classifier = new RespiratoryRFClassifier();

const assessment = classifier.predict({
  age: 48,
  oxygen_saturation: 92,
  respiratory_rate: 26,
  dyspnea_severity: 2,
  has_cough: true,
  cough_duration_days: 14,
  has_asthma: true
});

console.log('Triage Category:', assessment.triage_category); // 'HIGH_RISK'
console.log('Urgency Code:', assessment.urgency_code);       // 'ORANGE'
console.log('Risk Score:', assessment.risk_score);           // 75/100
console.log('Probabilities:', assessment.probabilities);
console.log('Reproducibility Fingerprint:', assessment.reproducibility.feature_fingerprint);
```

---

## 🔬 Deterministic Training Pipeline (Python)

To retrain or validate with strictly pinned clinical dependencies and deterministic RNG:

```bash
# 1. Install strictly locked dependencies (PRD Req #77)
pip install -r ml_models/requirements.txt

# 2. Run deterministic training pipeline with fixed seed (42)
python ml_models/training_pipeline.py --dataset dataset/train_dataset.json --output ml_models/artifacts/ --seed 42
```

---

## 🧪 Model Evaluation & Reproducibility Verification

Run the automated JavaScript evaluation harness verifying both clinical thresholds and 50-run determinism:

```bash
node ml_models/evaluate_models.js
```

Or run the full reproducibility suite:

```bash
npm run test:reproducibility
```

## SpO₂ Feature Processing Candidate

The respiratory feature extractor now emits SpO₂ z-score, one-hot severity bands, and a missingness indicator. Imputation statistics are fitted from the training split only. Run the comparison with:

```bash
node ml_models/evaluate_spo2_preprocessing.js
```

The held-out split currently has no missing SpO₂ values, so it cannot estimate natural missing-value impact. The script includes a clearly labeled artificial missingness stress check. See [`reports/SPO2_PREPROCESSING_EVALUATION.md`](../reports/SPO2_PREPROCESSING_EVALUATION.md) for results and limitations. The added columns are candidate retraining inputs; the active model does not learn from them until it is retrained and clinically reviewed.

## Respiratory-Rate Feature Processing Candidate

The feature extractor also emits a training-fitted z-score, one-hot low/normal/elevated/tachypnea bands, and a missingness flag for respiratory rate. Run `node ml_models/evaluate_respiratory_rate_preprocessing.js` for complete-case and artificial missingness comparisons. Results and limitations are in [`reports/RESPIRATORY_RATE_PREPROCESSING_EVALUATION.md`](../reports/RESPIRATORY_RATE_PREPROCESSING_EVALUATION.md). The current active model has not been retrained to use the appended encoded columns.

## mMRC Feature Processing Candidate

The feature extractor accepts grades 0–4, emits midpoint-centered normalization, five one-hot columns, and a missingness indicator. Run `node ml_models/evaluate_mmrc_preprocessing.js`. Current train/test data contain no mMRC labels, so the fallback midpoint (grade 2) is provisional and predictive accuracy impact cannot be estimated from this cohort. See [`reports/MMRC_PREPROCESSING_EVALUATION.md`](../reports/MMRC_PREPROCESSING_EVALUATION.md). Do not treat the active model's parity result as evidence that mMRC improves prediction; retraining and a labeled, held-out cohort are required.

## Fever, Chills, and Night Sweats Feature Processing Candidate

Temperature emits a training-fitted standardized value, normal/fever one-hot bands, median imputation, and a missingness flag. Chills and night sweats use tri-state one-hot encoding and separate missingness flags. Run `npm run evaluate:fever-preprocessing` for holdout parity and a clearly labeled artificial missingness stress test. Current datasets have no labeled chills/night-sweat values and the active model has not been retrained to consume these appended features, so symptom-related accuracy impact is not estimable. See [`reports/FEVER_CHILLS_PREPROCESSING_EVALUATION.md`](../reports/FEVER_CHILLS_PREPROCESSING_EVALUATION.md).

## Smoking History and Pack-Year Feature Processing Candidate

The feature extractor accepts pack-years directly or derives them from packs per day × years smoked. It keeps the legacy smoking feature position, adds a 0–120 normalized value and missing flag, one-hot cigarette status, and tri-state one-hot values plus missing flags for shisha, vaping, and passive smoke. Fit statistics are learned only from the training partition; the current dataset has no pack-year labels, so its documented fallback is zero with explicit missingness. Run `npm run evaluate:smoking-history-preprocessing`. See [`reports/SMOKING_HISTORY_PREPROCESSING_EVALUATION.md`](../reports/SMOKING_HISTORY_PREPROCESSING_EVALUATION.md). The current model has not been retrained on the appended categorical features, and no accuracy benefit can be inferred from holdout parity.

## Egyptian Environmental Exposure Feature Processing Candidate

The extractor multi-hot encodes dust, vehicle exhaust, rice-straw/crop-residue burning, factory fumes, and household birds as binary-normalized values. Separate `none`, `unknown`, and missing flags preserve the distinction between a confirmed absence, an explicit unknown answer, and no response. The current training data contain no exposure labels, so missing entries impute to unknown with a missing flag. Run `npm run evaluate:environmental-exposure-preprocessing` for holdout compatibility and encoding checks. See [`reports/ENVIRONMENTAL_EXPOSURE_PREPROCESSING_EVALUATION.md`](../reports/ENVIRONMENTAL_EXPOSURE_PREPROCESSING_EVALUATION.md). The inference model has not been retrained on these added exposure features.
## Atopy History Feature Processing Candidate

The extractor encodes allergic rhinitis, eczema, childhood asthma, family asthma, and family pulmonary fibrosis using separate yes/no/unknown one-hot values with an explicit missing flag per field. Missing values are imputed to `unknown`; the training-only fit metadata remains unfitted while the current cohort has no atopy labels. Run `npm run evaluate:atopy-history-preprocessing` for encoding, missingness, and holdout compatibility checks. This cohort cannot estimate predictive accuracy impact; a retrained model and labeled holdout are required.

## Trained model (`resp_rf_v2.0.0`)

Shown to doctors as decision support only. Trained on synthetic data, not clinically validated.

```
python ml_models/train_respiratory_model.py
```

Results: [EVALUATION.md](../reports/respiratory_model/EVALUATION.md). Limits: [MODEL_CARD.md](MODEL_CARD.md).
