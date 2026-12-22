# Respiratory model evaluation: `resp_rf_v2.0.0`

> All 160 records are synthetic: dataset/generate_datasets.js draws the vital signs from ranges chosen for each triage label. The labels are therefore easy to recover and these scores do NOT show how the model performs on real patients. The model is not clinically validated.

## Baselines (stratified 5-fold, out-of-fold, training split)
| Model | urgent_sensitivity | urgent_specificity | macro_f1 | urgent_auc | log_loss |
|---|---|---|---|---|---|
| Logistic Regression | 0.8868 | 0.9831 | 0.8486 | 0.985 | 0.2667 |
| Random Forest | 0.9811 | 0.9661 | 0.9184 | 0.999 | 0.196 |
| XGBoost | 0.9811 | 0.9831 | 0.9065 | 0.9981 | 0.2135 |
| LightGBM | 0.9811 | 1.0 | 0.9189 | 0.9994 | 0.3721 |
| Calibrated Classifier | 1.0 | 0.7797 | 0.6324 | 0.9837 | 0.4839 |

Selection rule, fixed in the script before scoring: highest urgent sensitivity; models within 0.02 are treated as tied and the earliest in the table (simplest first) wins. Selected: **Random Forest**.

## Missing values and class imbalance (random forest)
| Model | urgent_sensitivity | urgent_specificity | macro_f1 | urgent_auc | log_loss |
|---|---|---|---|---|---|
| No balancing, median | 1.0 | 1.0 | 0.9517 | 1.0 | 0.1674 |
| class_weight=balanced, median | 0.9811 | 0.9831 | 0.9302 | 0.9992 | 0.196 |
| SMOTE, median | 1.0 | 1.0 | 0.9517 | 1.0 | 0.1729 |
| class_weight=balanced, KNN | 0.9811 | 0.9831 | 0.9302 | 0.9992 | 0.196 |

SMOTE, imputation and scaling run inside each fold on training rows only. The synthetic data has no missing values, so the two imputers cannot be told apart here.

## Hyperparameters
Grid search over 9 settings, maximising urgent sensitivity then lowest log loss: `{'max_depth': None, 'min_samples_leaf': 1}`.

## Calibration (out-of-fold)
| Model | brier | log_loss |
|---|---|---|
| Uncalibrated | 0.1094 | 0.196 |
| sigmoid | 0.1188 | 0.2635 |
| isotonic | 0.1008 | 0.1564 |

Sigmoid is used. Isotonic needs far more than 112 records to be reliable.

## Fairness audit (training + validation, out-of-fold)
| Group | n | urgent_sensitivity | urgent_sensitivity_ci95 | urgent_specificity | urgent_specificity_ci95 |
|---|---|---|---|---|---|
| sex:male | 69 | 1.0 | 0.89–1.0 | 0.8947 | 0.759–0.958 |
| sex:female | 68 | 1.0 | 0.898–1 | 0.8529 | 0.699–0.936 |
| age:child_0_17 | 26 | 1.0 | 0.772–1 | 0.8462 | 0.578–0.957 |
| age:adult_18_39 | 46 | 1.0 | 0.839–1 | 0.9615 | 0.811–0.993 |
| age:middle_40_64 | 41 | 1.0 | 0.839–1 | 0.8095 | 0.6–0.923 |
| age:older_65_plus | 24 | 1.0 | 0.757–1 | 0.8333 | 0.552–0.953 |

Groups are small, so a gap or its absence is not proof either way.

## Final test (read once, threshold 0.2)
| Model | n | urgent_sensitivity | urgent_specificity | macro_f1 | urgent_auc | log_loss |
|---|---|---|---|---|---|---|
| Full model | 23 | 1.0 | 1.0 | 0.7778 | 1.0 | 0.3705 |
| Without measurements | 23 | 0.9091 | 0.8333 | 0.6333 | 0.9848 | 0.4782 |

![ROC](roc_curve.png) ![Confusion matrix](confusion_matrix.png)

## Effect of the new questions (#118-#130)
Cannot be measured: no training record contains these answers. A model score with and without them would be identical by construction.
