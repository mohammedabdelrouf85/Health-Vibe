"""
Automated FastAPI Verification Test Suite:
Simplified Visual Lipid Interpreter & Treatment Guidance (Phase 2 - ML, Calibration & Cross-Module Linkage)
File: tests/test_lipid_visual_interpreter_fastapi.py
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.fastapi_service.main import app
from backend.fastapi_service.routers.lipid_dyslipidemia import _reset_lipid_db_for_testing
from backend.fastapi_service.routers.lipid_visual_interpreter import _reset_visual_db_for_testing


@pytest.fixture(autouse=True)
def reset_stores():
    _reset_lipid_db_for_testing()
    _reset_visual_db_for_testing()
    yield
    _reset_lipid_db_for_testing()
    _reset_visual_db_for_testing()


def test_1_openapi_and_clinical_variables_schema():
    with TestClient(app) as client:
        openapi = client.get("/api/v1/openapi.json").json()
        assert "/api/v1/lipid-interpreter/interpret" in openapi["paths"]
        assert "/api/v1/lipid-interpreter/predict-ml" in openapi["paths"]
        assert "/api/v1/lipid-interpreter/model-benchmark" in openapi["paths"]

        res = client.get("/api/v1/lipid-interpreter/clinical-variables")
        assert res.status_code == 200
        body = res.json()
        assert body["ok"] is True
        assert body["specialty_consent_version"] == "HealthVibe-Lipid-Visual-Consent-v1.0"
        assert len(body["visual_color_zones_legend"]) == 5
        assert len(body["biomarkers"]) == 12
        assert len(body["questionnaire_pillars"]) == 6


def test_2_pydantic_validation_rejects_impossible_ratios():
    with TestClient(app) as client:
        bad = client.post(
            "/api/v1/lipid-interpreter/predict-ml",
            json={
                "age": 45,
                "gender": "male",
                "total_cholesterol": 120,
                "hdl_c": 130,
                "triglycerides": 110
            }
        )
        assert bad.status_code == 422


def test_3_predict_ml_xai_normalization_and_counterfactuals():
    with TestClient(app) as client:
        res = client.post(
            "/api/v1/lipid-interpreter/predict-ml",
            json={
                "age": 58,
                "gender": "male",
                "total_cholesterol": 256,
                "ldl_c": 172,
                "hdl_c": 38,
                "triglycerides": 220,
                "systolic": 146,
                "has_diabetes": True,
                "smoking_or_shisha_active": True
            }
        )
        assert res.status_code == 200
        pred = res.json()["prediction"]
        assert pred["overall_visual_summary"]["color_zone"] == "RED"
        assert len(pred["colored_marker_cards"]) == 7
        assert pred["recommended_pathway"] == "PHARMACOTHERAPY_STRONGLY_INDICATED"
        assert pred["calibrated_probabilities"]["pharmacotherapy_benefit_probability"] >= 0.90
        assert pred["calibrated_probabilities"]["lifestyle_sufficiency_probability"] <= 0.10

        xai = pred["xai_feature_attributions"]
        assert len(xai) == 6
        assert round(sum(item["importance_weight"] for item in xai), 3) == 1.0
        assert any(
            cf["intervention"] == "statin_plus_ezetimibe_65pct_drop"
            and cf["projected_color_zone"] in ("GREEN", "YELLOW")
            and cf["projected_ldl_mg_dl"] <= 65
            for cf in pred["visual_zone_counterfactuals"]
        )


def test_4_25_cohort_accuracy_benchmark_passes_all_7_gates():
    with TestClient(app) as client:
        res = client.get("/api/v1/lipid-interpreter/model-benchmark")
        assert res.status_code == 200
        bench = res.json()["benchmark"]
        assert bench["cohort_count"] == 25
        assert bench["benchmark_passed"] is True
        m = bench["metrics"]
        assert m["overall_color_zone_accuracy"] == 1.0
        assert m["treatment_pathway_concordance_rate"] >= 0.96
        assert m["safety_and_lab_quality_flag_recall"] == 1.0
        assert m["urgent_pancreatitis_and_pregnancy_recall"] == 1.0
        assert m["roc_auc_pharmacotherapy"] >= 0.95
        assert m["expected_calibration_error_ece"] <= 0.08
        assert m["brier_score"] <= 0.12


def test_5_cross_module_auto_linkage_with_lipid_dyslipidemia():
    with TestClient(app) as client:
        base_res = client.post(
            "/api/v1/lipid-dyslipidemia/assess",
            json={
                "patient_id": "PAT-PY-LINK-01",
                "age": 56,
                "gender": "male",
                "total_cholesterol": 265,
                "ldl_c": 180,
                "hdl_c": 37,
                "triglycerides": 240,
                "systolic": 144,
                "diastolic": 88,
                "has_diabetes": True
            }
        )
        assert base_res.status_code == 201
        lipid_id = base_res.json()["assessment"]["assessment_id"]

        vis_res = client.post(
            "/api/v1/lipid-interpreter/interpret",
            json={
                "patient_id": "PAT-PY-LINK-01",
                "lipid_assessment_id": lipid_id,
                "age": 56,
                "gender": "male",
                "has_diabetes": True
            }
        )
        assert vis_res.status_code == 201
        rec = vis_res.json()["interpretation"]
        assert rec["linkage"]["source"] == "lipid_module_linked_assessment"
        assert rec["linkage"]["linked_lipid_assessment_id"] == lipid_id
        assert rec["prediction"]["recommended_pathway"] == "PHARMACOTHERAPY_STRONGLY_INDICATED"


def test_6_physician_review_rbac_license_and_hmac_signoff():
    with TestClient(app) as client:
        create_res = client.post(
            "/api/v1/lipid-interpreter/interpret",
            json={
                "patient_id": "PAT-PY-REV-01",
                "age": 52,
                "gender": "male",
                "total_cholesterol": 242,
                "ldl_c": 162,
                "hdl_c": 44,
                "triglycerides": 160,
                "systolic": 132
            }
        )
        assert create_res.status_code == 201
        interp_id = create_res.json()["interpretation"]["interpretation_id"]

        unauth = client.post(
            "/api/v1/lipid-interpreter/review",
            json={
                "interpretation_id": interp_id,
                "reviewer_name": "Fitness Coach",
                "specialist_role": "gym_trainer",
                "license_number": "EMS-12345"
            }
        )
        assert unauth.status_code == 403

        bad_lic = client.post(
            "/api/v1/lipid-interpreter/review",
            json={
                "interpretation_id": interp_id,
                "reviewer_name": "د. كريم فؤاد",
                "specialist_role": "cardiologist",
                "license_number": "12"
            }
        )
        assert bad_lic.status_code == 400

        ok_rev = client.post(
            "/api/v1/lipid-interpreter/review",
            json={
                "interpretation_id": interp_id,
                "reviewer_name": "د. كريم فؤاد — استشاري أمراض القلب",
                "specialist_role": "cardiologist",
                "license_number": "EMS-CARD-88201",
                "final_treatment_decision": "PHARMACOTHERAPY_SHARED_DECISION",
                "patient_friendly_doctor_message_ar": "نبدأ بالنظام الغذائي والمشي ونناقش جرعة ستاتين خفيفة في الزيارة القادمة.",
                "recheck_weeks": 12
            }
        )
        assert ok_rev.status_code == 200
        dec = ok_rev.json()["interpretation"]["physician_decision"]
        assert dec["status"] == "APPROVED_BY_PHYSICIAN"
        assert dec["signature_algorithm"] == "HMAC-SHA256"
        assert len(dec["signature_sha256"]) == 64

        hist = client.get("/api/v1/lipid-interpreter/patient/PAT-PY-REV-01")
        assert hist.status_code == 200
        assert hist.json()["count"] == 1
