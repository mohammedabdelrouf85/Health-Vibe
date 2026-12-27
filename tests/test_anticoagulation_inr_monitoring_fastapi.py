"""
Automated FastAPI Verification Test Suite:
Longitudinal Anticoagulation & INR / D-Dimer Monitoring (Phase 2 - ML, Calibration, TTR Dashboard & Cross-Module Linkage)
File: tests/test_anticoagulation_inr_monitoring_fastapi.py
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.fastapi_service.main import app
from backend.fastapi_service.routers.thrombosis_coagulation import _reset_thrombosis_db_for_testing
from backend.fastapi_service.routers.anticoagulation_inr_monitoring import _reset_inr_db_for_testing


@pytest.fixture(autouse=True)
def reset_stores():
    _reset_thrombosis_db_for_testing()
    _reset_inr_db_for_testing()
    yield
    _reset_thrombosis_db_for_testing()
    _reset_inr_db_for_testing()


def test_1_openapi_and_clinical_variables():
    with TestClient(app) as client:
        openapi = client.get("/api/v1/openapi.json").json()
        assert "/api/v1/inr-monitoring/log" in openapi["paths"]
        assert "/api/v1/inr-monitoring/predict-ml" in openapi["paths"]
        assert "/api/v1/inr-monitoring/model-benchmark" in openapi["paths"]

        res = client.get("/api/v1/inr-monitoring/clinical-variables")
        assert res.status_code == 200
        body = res.json()
        assert body["ok"] is True
        assert body["specialty_consent_version"] == "HealthVibe-INR-DDimer-Monitoring-Consent-v1.0"
        assert len(body["biomarkers"]) == 12
        assert len(body["questionnaire_pillars"]) == 6


def test_2_pydantic_rejects_missing_labs_and_bad_target_range():
    with TestClient(app) as client:
        no_lab = client.post("/api/v1/inr-monitoring/predict-ml", json={"age": 60})
        assert no_lab.status_code == 422

        bad_rng = client.post(
            "/api/v1/inr-monitoring/predict-ml",
            json={"age": 60, "inr": 2.5, "target_inr_min": 3.5, "target_inr_max": 2.0}
        )
        assert bad_rng.status_code == 422


def test_3_predict_ml_panic_inr_and_xai_normalization():
    with TestClient(app) as client:
        res = client.post(
            "/api/v1/inr-monitoring/predict-ml",
            json={
                "age": 70,
                "indication": "afib_stroke_prevention",
                "anticoagulant_drug": "warfarin_marevan",
                "inr": 9.8,
                "active_major_bleeding": True
            }
        )
        assert res.status_code == 200
        pred = res.json()["prediction"]
        assert pred["emergency_123_triggered"] is True
        assert pred["inr_evaluation"]["status"] == "CRITICAL_PANIC_INR_EMERGENCY_123"
        assert pred["physician_dose_guidance_support"] == "EMERGENCY_123_REVERSAL_VIT_K_PCC"
        assert len(pred["xai_feature_attributions"]) == 6
        assert round(sum(x["importance_weight"] for x in pred["xai_feature_attributions"]), 3) == 1.0


def test_4_25_cohort_accuracy_benchmark_passes_all_7_gates():
    with TestClient(app) as client:
        res = client.get("/api/v1/inr-monitoring/model-benchmark")
        assert res.status_code == 200
        bench = res.json()["benchmark"]
        assert bench["cohort_count"] == 25
        assert bench["benchmark_passed"] is True
        m = bench["metrics"]
        assert m["inr_zone_classification_accuracy"] == 1.0
        assert m["out_of_range_alert_recall"] == 1.0
        assert m["emergency_123_recall"] == 1.0
        assert m["interaction_and_safety_alert_recall"] == 1.0
        assert m["roc_auc_intervention_needed"] >= 0.95
        assert m["expected_calibration_error_ece"] <= 0.08
        assert m["brier_score"] <= 0.12


def test_5_longitudinal_ttr_dashboard_and_thrombosis_linkage():
    with TestClient(app) as client:
        thb = client.post(
            "/api/v1/thrombosis-coagulation/assess",
            json={"patient_id": "PAT-PY-INR-01", "age": 60, "entire_leg_swollen": True, "calf_circumference_diff_cm": 3.8}
        )
        assert thb.status_code == 201
        thb_id = thb.json()["assessment"]["assessment_id"]

        for inr_val in (2.3, 2.6, 4.8):
            r = client.post(
                "/api/v1/inr-monitoring/log",
                json={
                    "patient_id": "PAT-PY-INR-01",
                    "thrombosis_assessment_id": thb_id,
                    "age": 60,
                    "indication": "dvt_pe_treatment_or_prevention",
                    "anticoagulant_drug": "warfarin_marevan",
                    "inr": inr_val
                }
            )
            assert r.status_code == 201
            assert r.json()["log"]["linked_thrombosis_assessment_id"] == thb_id

        dash = client.get("/api/v1/inr-monitoring/patient/PAT-PY-INR-01/dashboard")
        assert dash.status_code == 200
        d = dash.json()["dashboard"]
        assert d["total_logs"] == 3
        assert d["in_range_count"] == 2
        assert d["ttr_percent"] == 66.7


def test_6_physician_dose_adjustment_rbac_license_and_hmac():
    with TestClient(app) as client:
        log_res = client.post(
            "/api/v1/inr-monitoring/log",
            json={"patient_id": "PAT-PY-INR-REV", "age": 64, "indication": "afib_stroke_prevention", "inr": 5.1}
        )
        assert log_res.status_code == 201
        log_id = log_res.json()["log"]["log_id"]

        unauth = client.post(
            "/api/v1/inr-monitoring/review",
            json={"log_id": log_id, "reviewer_name": "Coach", "specialist_role": "trainer", "license_number": "EMS-99999"}
        )
        assert unauth.status_code == 403

        bad_lic = client.post(
            "/api/v1/inr-monitoring/review",
            json={"log_id": log_id, "reviewer_name": "د. حاتم السعيد", "specialist_role": "cardiologist", "license_number": "12"}
        )
        assert bad_lic.status_code == 400

        ok_rev = client.post(
            "/api/v1/inr-monitoring/review",
            json={
                "log_id": log_id,
                "reviewer_name": "د. حاتم السعيد — استشاري أمراض القلب",
                "specialist_role": "cardiologist",
                "license_number": "EMS-CARD-88310",
                "hold_doses_count": 1,
                "approved_weekly_warfarin_dose_mg": 30.0,
                "dose_schedule_instructions_ar": "إيقاف جرعة واحدة وخفض الجرعة الأسبوعية وإعادة التحليل بعد 5 أيام.",
                "next_inr_test_in_days": 5
            }
        )
        assert ok_rev.status_code == 200
        adj = ok_rev.json()["log"]["physician_adjustment"]
        assert adj["status"] == "APPROVED_BY_PHYSICIAN"
        assert adj["signature_algorithm"] == "HMAC-SHA256"
        assert len(adj["signature_sha256"]) == 64
