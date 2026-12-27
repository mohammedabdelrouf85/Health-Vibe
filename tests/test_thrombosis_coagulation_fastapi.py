"""
Automated FastAPI Verification Test Suite:
Thrombosis & Coagulation Module (Phase 2 - Wells DVT/PE, Caprini, Calibrated ML & 25-Cohort Benchmark)
File: tests/test_thrombosis_coagulation_fastapi.py
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.fastapi_service.main import app
from backend.fastapi_service.routers.thrombosis_coagulation import _reset_thrombosis_db_for_testing


@pytest.fixture(autouse=True)
def reset_store():
    _reset_thrombosis_db_for_testing()
    yield
    _reset_thrombosis_db_for_testing()


def test_1_openapi_and_clinical_variables():
    with TestClient(app) as client:
        openapi = client.get("/api/v1/openapi.json").json()
        assert "/api/v1/thrombosis-coagulation/assess" in openapi["paths"]
        assert "/api/v1/thrombosis-coagulation/predict-ml" in openapi["paths"]
        assert "/api/v1/thrombosis-coagulation/model-benchmark" in openapi["paths"]

        res = client.get("/api/v1/thrombosis-coagulation/clinical-variables")
        assert res.status_code == 200
        body = res.json()
        assert body["ok"] is True
        assert body["specialty_consent_version"] == "HealthVibe-Thrombosis-Coagulation-Consent-v1.0"
        assert len(body["biomarkers"]) == 14
        assert len(body["questionnaire_pillars"]) == 6


def test_2_pydantic_rejects_out_of_bounds_values():
    with TestClient(app) as client:
        bad = client.post(
            "/api/v1/thrombosis-coagulation/predict-ml",
            json={"age": 55, "inr": 45.0, "spo2_percent": 98}
        )
        assert bad.status_code == 422


def test_3_predict_ml_massive_pe_and_xai_normalization():
    with TestClient(app) as client:
        res = client.post(
            "/api/v1/thrombosis-coagulation/predict-ml",
            json={
                "age": 76,
                "hip_pelvis_leg_fracture_or_arthroplasty_1m": True,
                "entire_leg_swollen": True,
                "calf_circumference_diff_cm": 4.5,
                "clinical_signs_of_dvt": True,
                "pe_most_likely_diagnosis": True,
                "heart_rate_bpm": 132,
                "spo2_percent": 82,
                "systolic_bp": 80,
                "severe_chest_pain_or_sudden_dyspnea": True,
                "syncope_or_near_collapse": True,
                "current_anticoagulant": "none"
            }
        )
        assert res.status_code == 200
        pred = res.json()["prediction"]
        assert pred["urgency_tier"] == "EMERGENCY_123_IMMEDIATE_ER"
        assert pred["emergency_123_triggered"] is True
        assert pred["wells_dvt"]["two_tier_classification"] == "DVT_LIKELY"
        assert pred["wells_pe"]["two_tier_classification"] == "PE_LIKELY"
        assert pred["caprini_vte"]["risk_tier"] == "VERY_HIGH_EXTREME"
        assert len(pred["xai_feature_attributions"]) == 6
        assert round(sum(x["importance_weight"] for x in pred["xai_feature_attributions"]), 3) == 1.0


def test_4_25_cohort_accuracy_benchmark_passes_all_7_gates():
    with TestClient(app) as client:
        res = client.get("/api/v1/thrombosis-coagulation/model-benchmark")
        assert res.status_code == 200
        bench = res.json()["benchmark"]
        assert bench["cohort_count"] == 25
        assert bench["benchmark_passed"] is True
        m = bench["metrics"]
        assert m["urgency_tier_concordance_rate"] >= 0.96
        assert m["wells_and_caprini_classification_accuracy"] == 1.0
        assert m["emergency_123_recall"] == 1.0
        assert m["anticoagulation_safety_alert_recall"] == 1.0
        assert m["roc_auc_high_vte"] >= 0.95
        assert m["expected_calibration_error_ece"] <= 0.08
        assert m["brier_score"] <= 0.12


def test_5_age_adjusted_d_dimer_and_perc_rule():
    with TestClient(app) as client:
        res = client.post(
            "/api/v1/thrombosis-coagulation/predict-ml",
            json={"age": 64, "d_dimer_ng_ml": 590, "current_anticoagulant": "none"}
        )
        assert res.status_code == 200
        pred = res.json()["prediction"]
        assert pred["age_adjusted_d_dimer_cutoff_ng_ml"] == 640
        assert pred["d_dimer_interpretation"] == "NEGATIVE_BELOW_AGE_CUTOFF"
        assert pred["urgency_tier"] == "ROUTINE_LOW_RISK"


def test_6_assess_urgent_specialist_review_rbac_license_and_hmac():
    with TestClient(app) as client:
        create_res = client.post(
            "/api/v1/thrombosis-coagulation/assess",
            json={
                "patient_id": "PAT-PY-THB-01",
                "age": 60,
                "entire_leg_swollen": True,
                "calf_circumference_diff_cm": 4.0,
                "localized_tenderness_deep_veins": True,
                "current_anticoagulant": "none"
            }
        )
        assert create_res.status_code == 201
        asm_id = create_res.json()["assessment"]["assessment_id"]

        unauth = client.post(
            "/api/v1/thrombosis-coagulation/review",
            json={
                "assessment_id": asm_id,
                "reviewer_name": "Fitness Coach",
                "specialist_role": "gym_coach",
                "license_number": "EMS-99999"
            }
        )
        assert unauth.status_code == 403

        bad_lic = client.post(
            "/api/v1/thrombosis-coagulation/review",
            json={
                "assessment_id": asm_id,
                "reviewer_name": "د. شريف عبد العزيز",
                "specialist_role": "hematologist",
                "license_number": "12"
            }
        )
        assert bad_lic.status_code == 400

        ok_rev = client.post(
            "/api/v1/thrombosis-coagulation/review",
            json={
                "assessment_id": asm_id,
                "reviewer_name": "د. شريف عبد العزيز — استشاري أمراض الدم",
                "specialist_role": "hematologist",
                "license_number": "EMS-HEM-66201",
                "approved_clinical_disposition": "HIGH_PRIORITY_SAME_DAY_WORKUP",
                "imaging_order": "Urgent Venous Duplex Ultrasound",
                "anticoagulation_plan_ar": "بدء LMWH بعد تأكيد الدوبلكس وفحص الصفائح."
            }
        )
        assert ok_rev.status_code == 200
        rev = ok_rev.json()["assessment"]["specialist_review"]
        assert rev["status"] == "APPROVED_BY_SPECIALIST"
        assert rev["signature_algorithm"] == "HMAC-SHA256"
        assert len(rev["signature_sha256"]) == 64

        hist = client.get("/api/v1/thrombosis-coagulation/patient/PAT-PY-THB-01")
        assert hist.status_code == 200
        assert hist.json()["count"] == 1
