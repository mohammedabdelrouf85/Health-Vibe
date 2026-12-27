"""
Automated FastAPI Verification Test Suite:
Pulmonary Fibrosis Expansion (IPF / ILD & Longitudinal FVC Tracking)
File: tests/test_pulmonary_fibrosis_fastapi.py
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.fastapi_service.main import app
from backend.fastapi_service.routers.pulmonary_fibrosis import _reset_pf_db_for_testing


@pytest.fixture(autouse=True)
def reset_store():
    _reset_pf_db_for_testing()
    yield
    _reset_pf_db_for_testing()


def test_1_openapi_and_clinical_variables():
    with TestClient(app) as client:
        openapi = client.get("/api/v1/openapi.json").json()
        assert "/api/v1/pulmonary-fibrosis/assess" in openapi["paths"]
        assert "/api/v1/pulmonary-fibrosis/predict-ml" in openapi["paths"]
        assert "/api/v1/pulmonary-fibrosis/model-benchmark" in openapi["paths"]

        res = client.get("/api/v1/pulmonary-fibrosis/clinical-variables")
        assert res.status_code == 200
        body = res.json()
        assert body["ok"] is True
        assert body["specialty_consent_version"] == "HealthVibe-Pulmonary-Fibrosis-ILD-Consent-v1.0"
        assert len(body["biomarkers"]) == 14
        assert len(body["questionnaire_pillars"]) == 6


def test_2_pydantic_rejects_out_of_bounds_fvc_and_spo2():
    with TestClient(app) as client:
        bad_fvc = client.post(
            "/api/v1/pulmonary-fibrosis/predict-ml",
            json={"age": 62, "fvc_percent_predicted": 220}
        )
        assert bad_fvc.status_code == 422

        bad_spo2 = client.post(
            "/api/v1/pulmonary-fibrosis/predict-ml",
            json={"age": 62, "fvc_percent_predicted": 65, "spo2_rest_percent": 30}
        )
        assert bad_spo2.status_code == 422


def test_3_predict_ml_ppf_xai_and_ae_ipf_emergency():
    with TestClient(app) as client:
        ppf_res = client.post(
            "/api/v1/pulmonary-fibrosis/predict-ml",
            json={
                "age": 64,
                "gender": "male",
                "fvc_percent_predicted": 62,
                "baseline_fvc_percent_predicted": 72,
                "fvc_liters": 2.35,
                "baseline_fvc_liters": 2.75,
                "months_since_baseline_fvc": 12,
                "dlco_percent_predicted": 46,
                "baseline_dlco_percent_predicted": 56,
                "progressive_exertional_dyspnea": True,
                "mmrc_dyspnea_grade": 2,
                "hrct_pattern": "uip_definite",
                "radiological_progression_hrct": True
            }
        )
        assert ppf_res.status_code == 200
        pred = ppf_res.json()["prediction"]
        assert pred["gap_index"]["stage"] == "STAGE_II"
        assert pred["fvc_progression"]["ppf_criteria_met"] is True
        assert pred["fvc_progression"]["annualized_fvc_ml_slope"] == -400
        assert len(pred["xai_feature_attributions"]) == 6
        assert round(sum(x["importance_weight"] for x in pred["xai_feature_attributions"]), 3) == 1.0

        ae_res = client.post(
            "/api/v1/pulmonary-fibrosis/predict-ml",
            json={
                "age": 71,
                "gender": "male",
                "fvc_percent_predicted": 44,
                "dlco_percent_predicted": 28,
                "spo2_rest_percent": 83,
                "acute_worsening_dyspnea_lt_30d": True,
                "new_fever_or_hypoxemic_distress": True
            }
        )
        assert ae_res.status_code == 200
        assert ae_res.json()["prediction"]["emergency_123_triggered"] is True


def test_4_25_cohort_accuracy_benchmark_passes_all_7_gates():
    with TestClient(app) as client:
        res = client.get("/api/v1/pulmonary-fibrosis/model-benchmark")
        assert res.status_code == 200
        bench = res.json()["benchmark"]
        assert bench["cohort_count"] == 25
        assert bench["benchmark_passed"] is True
        m = bench["metrics"]
        assert m["gap_stage_classification_accuracy"] == 1.0
        assert m["ppf_progression_detection_recall"] == 1.0
        assert m["emergency_123_ae_ipf_recall"] == 1.0
        assert m["safety_and_ph_alert_recall"] == 1.0
        assert m["roc_auc_progression"] >= 0.95
        assert m["expected_calibration_error_ece"] <= 0.08
        assert m["brier_score"] <= 0.12


def test_5_longitudinal_fvc_baseline_auto_linkage_and_dashboard():
    with TestClient(app) as client:
        v1 = client.post(
            "/api/v1/pulmonary-fibrosis/assess",
            json={
                "patient_id": "PAT-PY-PF-01",
                "age": 63,
                "gender": "male",
                "fvc_percent_predicted": 74,
                "fvc_liters": 2.85,
                "dlco_percent_predicted": 56,
                "spo2_rest_percent": 95
            }
        )
        assert v1.status_code == 201

        v2 = client.post(
            "/api/v1/pulmonary-fibrosis/assess",
            json={
                "patient_id": "PAT-PY-PF-01",
                "age": 64,
                "gender": "male",
                "fvc_percent_predicted": 66,
                "fvc_liters": 2.52,
                "months_since_baseline_fvc": 12,
                "dlco_percent_predicted": 46,
                "spo2_rest_percent": 93,
                "progressive_exertional_dyspnea": True,
                "mmrc_dyspnea_grade": 2
            }
        )
        assert v2.status_code == 201
        rec2 = v2.json()["assessment"]
        assert rec2["linkage_source"] == "longitudinal_baseline_auto_linked"
        assert rec2["prediction"]["fvc_progression"]["ppf_criteria_met"] is True

        dash = client.get("/api/v1/pulmonary-fibrosis/patient/PAT-PY-PF-01/dashboard")
        assert dash.status_code == 200
        d = dash.json()["dashboard"]
        assert d["total_visits"] == 2
        assert d["overall_fvc_delta_pct"] == -8.0
        assert d["ppf_ever_detected"] is True


def test_6_specialist_review_rbac_license_and_hmac():
    with TestClient(app) as client:
        create_res = client.post(
            "/api/v1/pulmonary-fibrosis/assess",
            json={
                "patient_id": "PAT-PY-PF-REV",
                "age": 65,
                "gender": "male",
                "fvc_percent_predicted": 62,
                "baseline_fvc_percent_predicted": 70,
                "dlco_percent_predicted": 44,
                "hrct_pattern": "uip_definite"
            }
        )
        assert create_res.status_code == 201
        asm_id = create_res.json()["assessment"]["assessment_id"]

        unauth = client.post(
            "/api/v1/pulmonary-fibrosis/review",
            json={
                "assessment_id": asm_id,
                "reviewer_name": "Coach",
                "specialist_role": "gym_trainer",
                "license_number": "EMS-99999"
            }
        )
        assert unauth.status_code == 403

        bad_lic = client.post(
            "/api/v1/pulmonary-fibrosis/review",
            json={
                "assessment_id": asm_id,
                "reviewer_name": "د. خالد عبد المنعم",
                "specialist_role": "pulmonologist",
                "license_number": "12"
            }
        )
        assert bad_lic.status_code == 400

        ok_rev = client.post(
            "/api/v1/pulmonary-fibrosis/review",
            json={
                "assessment_id": asm_id,
                "reviewer_name": "د. خالد عبد المنعم — استشاري الأمراض الصدرية",
                "specialist_role": "pulmonologist",
                "license_number": "EMS-PULM-71042",
                "approved_antifibrotic_plan": "START_NINTEDANIB_150MG_BID",
                "next_fvc_retest_months": 3
            }
        )
        assert ok_rev.status_code == 200
        rev = ok_rev.json()["assessment"]["specialist_review"]
        assert rev["status"] == "APPROVED_BY_SPECIALIST"
        assert rev["signature_algorithm"] == "HMAC-SHA256"
        assert len(rev["signature_sha256"]) == 64
