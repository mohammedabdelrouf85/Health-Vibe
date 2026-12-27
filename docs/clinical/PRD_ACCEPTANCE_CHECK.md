# PRD section 16 (page 19) acceptance check, respiratory flow

Checked 2026-12-22 against `HealthVibe_AI_PRD.pdf`.

| Feature | Criterion | Status | Evidence |
| :--- | :--- | :--- | :--- |
| Login | Each role reaches its own dashboard only | Not re-checked with real accounts | Existing role tests |
| Patient profile | Saves and restores required data | Covered by tests | `respiratory_form_browser.test.js` |
| Respiratory ML | Reproducible, with model version and metrics on test data | Met on synthetic data only | `respiratory_model.test.js`, `reports/respiratory_model/EVALUATION.md` |
| Doctor review | Result stays Pending until approval | Covered by tests | `respiratory_api.test.js`, `firestore.rules` |
| Report | PDF opens with branding, patient, doctor, result, recommendations, disclaimer | Existing PDF tests; not opened by hand | `strict_certified_report_pdf_engine.test.js` |
| History | Approved assessments appear by date and open their report | Existing tests | `strict_patient_history_and_pdf_export.test.js` |
| Admin | Users, doctors, usage and model metrics by permission | Covered by tests | `respiratory_workspace_browser.test.js` |
| Language | Arabic and English without breaking the layout | Checked at 375, 768 and 1280 px | Browser tests |

## Open items

- Clinical validation on real patients, and a doctor's review of the rules, templates and thresholds.
- Usability test with non-technical users.
- Firestore rules on the emulator (needs Java 21).
