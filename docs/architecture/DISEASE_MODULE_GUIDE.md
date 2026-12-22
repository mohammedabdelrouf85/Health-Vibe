# Adding a disease module

All diseases share `BaseDiseaseModule` ([source](../../app/modules/disease/base-disease-module.js)). The respiratory module is the working example. Diabetes, hypertension and obesity still run on their own services; this guide is how to move them over.

## What you write

| Method | Returns |
| :--- | :--- |
| `readFeatures(record)` | Normalised values. Anything unknown is `null`. |
| `detectRedFlags(features)` | `[{ code, tier, ar, en }]` |
| `grade(features)` | `normal`, `high`, `urgent`, or `null` if there is not enough data |
| `recommend(features, tier, redFlags)` | Draft text for the doctor, with no medicine or dose |

The base class then combines them. A red flag can only raise the level, and every result has `requiresDoctorApproval: true`.

## Starting points

| Disease | Inputs | Red flags to agree with a specialist |
| :--- | :--- | :--- |
| Diabetes | Glucose with timing, HbA1c, symptoms, current treatment | Very low or very high glucose, vomiting, confusion |
| Hypertension | Systolic, diastolic, pulse, posture | Crisis readings, chest pain, neurological symptoms |
| Obesity | Height, weight, waist, related conditions | Breathing pauses in sleep, chest pain |

Thresholds are not fixed here on purpose. A specialist must approve them with a cited guideline first.

## Before release

1. A specialist signs off the inputs, thresholds and texts.
2. Tests cover missing data, each red flag, and the rule that nothing lowers a flagged level.
3. Reads and writes are limited to the patient and the assigned verified doctor.
4. Any trained model has a model card with measured results and its data source.
