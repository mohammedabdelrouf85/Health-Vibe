"""
Health Vibe AI - Integrated Cardiovascular Risk FastAPI & ML Accuracy Test Suite
File: tests/test_cardiovascular_risk_fastapi.py

Validates:
1. Singleton ML model preload & warmup in FastAPI lifespan
2. /api/v1/cardiovascular-risk/clinical-variables
3. /api/v1/cardiovascular-risk/assess with automatic BP linkage from /api/v1/hypertension/readings/batch
4. /api/v1/cardiovascular-risk/predict-ml (Platt probability, 4 complications, XAI attributions, counterfactuals)
5. Clinical safety alerts (ACS 123 emergency, Statin Gap LDL >= 190, Pregnancy Category X suppression)
6. /api/v1/cardiovascular-risk/model-benchmark (25 cohorts, concordance >= 95%, AUC >= 0.95, ECE <= 0.05, MAPE <= 8%)
7. /api/v1/cardiovascular-risk/review (Cardiologist/Internist RBAC 403, Syndicate license 400, HMAC-SHA256)
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.cardiovascular_ml_model import get_cardiovascular_model_manager
from backend.fastapi_service.routers.cardiovascular_risk import _reset_cv_db_for_testing
from backend.fastapi_service.routers.hypertension import _reset_db_for_testing


@pytest.fixture(autouse=True)
def clean_state():
    _reset_cv_db_for_testing()
    _reset_db_for_testing()
    yield
    _reset_cv_db_for_testing()
    _reset_db_for_testing()


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_singleton_model_preloaded(client: TestClient):
    mgr = get_cardiovascular_model_manager()
    assert mgr._is_preloaded is True
    assert "CalibratedEnsemble" in mgr._version


def test_clinical_variables_endpoint(client: TestClient):
    resp = client.get("/api/v1/cardiovascular-risk/clinical-variables")
    assert resp.status_code == 200
    data = resp.json()
    assert data["ok"] is True
    assert len(data["biomarkers"]) == 10
    assert len(data["questionnaire_pillars"]) == 6
    assert len(data["risk_tiers"]) == 5


def test_assess_with_auto_bp_linkage_from_hypertension(client: TestClient):
    pid = "patient_cv_link_01"
    # Ingest BP readings into hypertension router first
    batch_resp = client.post("/api/v1/hypertension/readings/batch", json={
        "patient_id": pid,
        "readings": [
            {"systolic": 152, "diastolic": 94, "pulse": 78, "timestamp": "2026-10-21T08:00:00Z"},
            {"systolic": 148, "diastolic": 90, "pulse": 74, "timestamp": "2026-10-21T20:00:00Z"}
        ]
    })
    assert batch_resp.status_code == 201

    # Assess cardiovascular risk WITHOUT manually passing systolic/diastolic
    resp = client.post("/api/v1/cardiovascular-risk/assess", json={
        "patient_id": pid,
        "age": 58,
        "gender": "male",
        "smoking_status": "current",
        "has_diabetes": True,
        "ldl_c": 165,
        "hdl_c": 38
    })
    assert resp.status_code == 201
    data = resp.json()
    assert data["success"] is True
    asm = data["assessment"]
    assert asm["bp_linkage"]["source"] == "hypertension_module_longitudinal_average"
    assert asm["bp_linkage"]["systolic"] == 150
    assert asm["bp_linkage"]["diastolic"] == 92
    assert asm["prediction"]["risk_tier"] in ("HIGH_RISK", "VERY_HIGH_RISK")


def test_predict_ml_with_xai_and_counterfactuals(client: TestClient):
    resp = client.post("/api/v1/cardiovascular-risk/predict-ml", json={
        "age": 60,
        "gender": "male",
        "systolic": 162,
        "diastolic": 98,
        "smoking_status": "current",
        "smoking_pack_years": 25,
        "has_diabetes": True,
        "hba1c": 8.4,
        "ldl_c": 180,
        "hdl_c": 35,
        "egfr": 54
    })
    assert resp.status_code == 200
    pred = resp.json()["prediction"]
    assert pred["risk_tier"] == "VERY_HIGH_RISK"
    assert 0.70 <= pred["calibrated_mace_probability"] <= 1.0
    assert len(pred["xai_feature_attributions"]) == 6
    assert abs(sum(x["importance_weight"] for x in pred["xai_feature_attributions"]) - 1.0) <= 0.03

    interventions = [c["intervention"] for c in pred["modifiable_risk_counterfactuals"]]
    assert "bp_control_to_target" in interventions
    assert "smoking_cessation" in interventions
    assert "statin_ldl_lowering" in interventions
    assert "combined_optimal_prevention" in interventions


def test_acs_emergency_and_pregnancy_safety_alerts(client: TestClient):
    # ACS Red Flag
    acs_resp = client.post("/api/v1/cardiovascular-risk/predict-ml", json={
        "age": 62,
        "systolic": 160,
        "diastolic": 96,
        "smoking_status": "current",
        "red_flags": {"exertional_chest_pain": True}
    })
    assert acs_resp.status_code == 200
    acs_pred = acs_resp.json()["prediction"]
    assert acs_pred["requires_emergency_hotline"] is True
    assert any(a["code"] == "ACS_RED_FLAG_EMERGENCY" for a in acs_pred["clinical_alerts"])

    # Pregnancy Category X Statin Contraindication
    preg_resp = client.post("/api/v1/cardiovascular-risk/predict-ml", json={
        "age": 35,
        "gender": "female",
        "systolic": 148,
        "diastolic": 92,
        "ldl_c": 205,
        "is_pregnant": True,
        "on_statin_therapy": False
    })
    assert preg_resp.status_code == 200
    preg_pred = preg_resp.json()["prediction"]
    alert_codes = [a["code"] for a in preg_pred["clinical_alerts"]]
    assert "PREGNANCY_STATIN_AND_ACEI_CONTRAINDICATION" in alert_codes
    assert "HIGH_RISK_STATIN_GAP" not in alert_codes


def test_invalid_bp_ratio_rejected(client: TestClient):
    resp = client.post("/api/v1/cardiovascular-risk/predict-ml", json={
        "age": 50,
        "systolic": 80,
        "diastolic": 95
    })
    assert resp.status_code == 400


def test_model_benchmark_25_cohorts_clinical_grade(client: TestClient):
    resp = client.get("/api/v1/cardiovascular-risk/model-benchmark")
    assert resp.status_code == 200
    bench = resp.json()["benchmark"]
    assert bench["total_clinical_cohorts_evaluated"] == 25
    assert bench["tier_concordance_rate_percent"] >= 95.0
    assert bench["high_risk_sensitivity_percent"] >= 95.0
    assert bench["acs_emergency_sensitivity_percent"] == 100.0
    assert bench["pregnancy_safety_specificity_percent"] == 100.0
    assert bench["calibrated_auc_roc"] >= 0.95
    assert bench["expected_calibration_error_ece"] <= 0.05
    assert bench["brier_score"] <= 0.08
    assert bench["mape_percent"] <= 8.0
    assert bench["is_clinical_grade"] is True


def test_cardiologist_review_rbac_and_signature(client: TestClient):
    asm_resp = client.post("/api/v1/cardiovascular-risk/assess", json={
        "patient_id": "patient_cv_rev_02",
        "age": 55,
        "systolic": 148,
        "diastolic": 92,
        "smoking_status": "current",
        "has_diabetes": True
    })
    asm_id = asm_resp.json()["assessment"]["assessment_id"]

    # Unauthorized role -> 403
    bad_role = client.post("/api/v1/cardiovascular-risk/review", json={
        "assessment_id": asm_id,
        "specialist_role": "nurse",
        "license_number": "EG-EMS-61942"
    })
    assert bad_role.status_code == 403

    # Short license -> 400
    bad_lic = client.post("/api/v1/cardiovascular-risk/review", json={
        "assessment_id": asm_id,
        "specialist_role": "cardiologist",
        "license_number": "123"
    })
    assert bad_lic.status_code == 400

    # Valid Cardiologist sign-off -> 200 + HMAC-SHA256
    ok_resp = client.post("/api/v1/cardiovascular-risk/review", json={
        "assessment_id": asm_id,
        "reviewer_name": "أ.د. طارق المنشاوي",
        "specialist_role": "cardiologist",
        "license_number": "EG-EMS-61942",
        "clinical_notes": "اعتماد الخطر القلبي وخطة الستاتين."
    })
    assert ok_resp.status_code == 200
    rev = ok_resp.json()["assessment"]["specialist_review"]
    assert rev["status"] == "SPECIALIST_CERTIFIED"
    assert len(rev["signature_hash"]) == 64

    # History endpoint
    hist_resp = client.get("/api/v1/cardiovascular-risk/patient/patient_cv_rev_02/history")
    assert hist_resp.status_code == 200
    assert hist_resp.json()["count"] == 1
