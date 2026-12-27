"""
Health Vibe AI - Lipid / Dyslipidemia FastAPI ML & Accuracy Test Suite
File: tests/test_lipid_dyslipidemia_fastapi.py
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.lipid_dyslipidemia_ml_model import get_lipid_dyslipidemia_model_manager
from backend.fastapi_service.routers.lipid_dyslipidemia import _reset_lipid_db_for_testing
from backend.fastapi_service.routers.hypertension import _reset_db_for_testing


@pytest.fixture(autouse=True)
def clean_state():
    _reset_lipid_db_for_testing()
    _reset_db_for_testing()
    yield
    _reset_lipid_db_for_testing()
    _reset_db_for_testing()


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_singleton_model_preloaded_in_lifespan(client: TestClient):
    mgr = get_lipid_dyslipidemia_model_manager()
    assert mgr._is_preloaded is True
    assert mgr._warmup_runs >= 3
    assert "LipidDyslipidemia-CalibratedASCVD" in mgr._version


def test_clinical_variables_endpoint(client: TestClient):
    resp = client.get("/api/v1/lipid-dyslipidemia/clinical-variables")
    assert resp.status_code == 200
    data = resp.json()
    assert data["ok"] is True
    assert data["specialty_consent_version"] == "HealthVibe-Lipid-Consent-v1.0"
    assert len(data["biomarkers"]) == 14
    assert len(data["questionnaire_pillars"]) == 6


def test_assess_with_auto_bp_linkage(client: TestClient):
    pid = "patient_lip_bp_01"
    batch = client.post("/api/v1/hypertension/readings/batch", json={
        "patient_id": pid,
        "readings": [
            {"systolic": 150, "diastolic": 94, "pulse": 76, "timestamp": "2026-10-21T08:00:00Z"},
            {"systolic": 146, "diastolic": 90, "pulse": 74, "timestamp": "2026-10-21T20:00:00Z"}
        ]
    })
    assert batch.status_code == 201

    resp = client.post("/api/v1/lipid-dyslipidemia/assess", json={
        "patient_id": pid,
        "age": 58,
        "gender": "male",
        "total_cholesterol": 265,
        "hdl_c": 38,
        "triglycerides": 200,
        "smoking_status": "current",
        "has_diabetes": True
    })
    assert resp.status_code == 201
    asm = resp.json()["assessment"]
    assert asm["bp_linkage"]["source"] == "hypertension_module_longitudinal_average"
    assert asm["bp_linkage"]["systolic"] == 148
    assert asm["prediction"]["lipid_panel"]["ldl_c"] == 187
    assert asm["prediction"]["lipid_panel"]["ldl_source"] == "friedewald_calculated"
    assert asm["prediction"]["ascvd_10yr_assessment"]["ascvd_risk_category"] == "HIGH_RISK"


def test_predict_ml_pancreatitis_and_xai(client: TestClient):
    resp = client.post("/api/v1/lipid-dyslipidemia/predict-ml", json={
        "age": 51,
        "gender": "male",
        "total_cholesterol": 380,
        "hdl_c": 28,
        "triglycerides": 1150,
        "acute_epigastric_pain_radiating_back": True
    })
    assert resp.status_code == 200
    pred = resp.json()["prediction"]
    assert pred["urgent_action_required"] is True
    assert pred["lipid_panel"]["friedewald_invalid_tg_ge_400"] is True
    assert pred["calibrated_probabilities"]["acute_pancreatitis_risk_probability"] > 0.95
    assert len(pred["xai_feature_attributions"]) == 6
    assert abs(sum(x["importance_weight"] for x in pred["xai_feature_attributions"]) - 1.0) <= 0.01


def test_25_cohort_accuracy_benchmark(client: TestClient):
    resp = client.get("/api/v1/lipid-dyslipidemia/model-benchmark")
    assert resp.status_code == 200
    bench = resp.json()["benchmark"]
    assert bench["cohort_count"] == 25
    assert bench["benchmark_passed"] is True
    m = bench["metrics"]
    assert m["ascvd_category_concordance_rate"] >= 0.96
    assert m["esc_ldl_target_accuracy"] == 1.0
    assert m["pancreatitis_and_fh_recall"] == 1.0
    assert m["safety_alert_sensitivity"] == 1.0
    assert m["roc_auc_high_ascvd"] >= 0.95
    assert m["expected_calibration_error_ece"] <= 0.08
    assert m["brier_score"] <= 0.12


def test_specialist_review_rbac_and_hmac(client: TestClient):
    assess_resp = client.post("/api/v1/lipid-dyslipidemia/assess", json={
        "patient_id": "patient_lip_rev_01",
        "age": 55,
        "gender": "male",
        "total_cholesterol": 270,
        "ldl_c": 192,
        "hdl_c": 39,
        "triglycerides": 195,
        "systolic": 144,
        "diastolic": 88
    })
    assert assess_resp.status_code == 201
    asm_id = assess_resp.json()["assessment"]["assessment_id"]

    unauth = client.post("/api/v1/lipid-dyslipidemia/review", json={
        "assessment_id": asm_id,
        "reviewer_name": "Nurse",
        "specialist_role": "nurse",
        "license_number": "EG-NUR-12345"
    })
    assert unauth.status_code == 403

    bad_lic = client.post("/api/v1/lipid-dyslipidemia/review", json={
        "assessment_id": asm_id,
        "reviewer_name": "Dr. Tamer",
        "specialist_role": "cardiologist",
        "license_number": "123"
    })
    assert bad_lic.status_code == 400

    ok = client.post("/api/v1/lipid-dyslipidemia/review", json={
        "assessment_id": asm_id,
        "reviewer_name": "أ.د. تامر عبد السلام — استشاري أمراض القلب والدهون",
        "specialist_role": "lipidologist",
        "license_number": "EG-CARD-71204",
        "approved_ldl_target_mg_dl": 70,
        "retest_interval_weeks": 8
    })
    assert ok.status_code == 200
    rev = ok.json()["assessment"]["specialist_review"]
    assert rev["status"] == "APPROVED_BY_SPECIALIST"
    assert rev["signature_algorithm"] == "HMAC-SHA256"
    assert len(rev["signature_sha256"]) == 64

    assert client.get(f"/api/v1/lipid-dyslipidemia/assessment/{asm_id}").status_code == 200
    assert client.get("/api/v1/lipid-dyslipidemia/patient/patient_lip_rev_01").json()["count"] == 1
