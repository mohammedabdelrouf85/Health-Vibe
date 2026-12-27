"""
Health Vibe AI - Clinical Nutrition (MNT) & Physical Activity FastAPI Test Suite
File: tests/test_nutrition_activity_fastapi.py

Validates:
1. Singleton ML model preload & warmup in FastAPI lifespan
2. GET /api/v1/nutrition-activity/clinical-variables
3. POST /api/v1/nutrition-activity/assess with automatic Obesity assessment linkage
4. POST /api/v1/nutrition-activity/predict-ml (DASH, KDIGO CKD, XAI, What-If counterfactuals)
5. Safety alerts (Refeeding <800 kcal, Pregnancy Listeria, PAR-Q+ Cardiac Clearance)
6. GET /api/v1/nutrition-activity/model-benchmark (25 cohorts, AUC >= 0.95, ECE <= 0.08, Brier <= 0.12)
7. POST /api/v1/nutrition-activity/review (RBAC 403, License 400, HMAC-SHA256)
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.nutrition_activity_ml_model import get_nutrition_activity_model_manager
from backend.fastapi_service.routers.nutrition_activity import _reset_nutrition_db_for_testing
from backend.fastapi_service.routers.obesity_metabolic import _reset_obesity_db_for_testing


@pytest.fixture(autouse=True)
def clean_state():
    _reset_nutrition_db_for_testing()
    _reset_obesity_db_for_testing()
    yield
    _reset_nutrition_db_for_testing()
    _reset_obesity_db_for_testing()


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_singleton_model_preloaded_in_lifespan(client: TestClient):
    mgr = get_nutrition_activity_model_manager()
    assert mgr._is_preloaded is True
    assert mgr._warmup_runs >= 3
    assert "ClinicalNutritionMNT-CalibratedPlanner" in mgr._version


def test_clinical_variables_endpoint(client: TestClient):
    resp = client.get("/api/v1/nutrition-activity/clinical-variables")
    assert resp.status_code == 200
    data = resp.json()
    assert data["ok"] is True
    assert data["specialty_consent_version"] == "HealthVibe-Nutrition-Consent-v1.0"
    assert len(data["biomarkers"]) == 14
    assert len(data["questionnaire_pillars"]) == 6


def test_assess_with_auto_obesity_linkage(client: TestClient):
    pid = "patient_mnt_obm_link_01"
    obm_resp = client.post("/api/v1/obesity-metabolic/assess", json={
        "patient_id": pid,
        "age": 48,
        "gender": "male",
        "weight_kg": 108,
        "height_cm": 175,
        "waist_cm": 112
    })
    assert obm_resp.status_code == 201
    obm_id = obm_resp.json()["assessment"]["assessment_id"]

    # Assess nutrition WITHOUT passing weight_kg / height_cm manually
    mnt_resp = client.post("/api/v1/nutrition-activity/assess", json={
        "patient_id": pid,
        "obesity_assessment_id": obm_id,
        "has_hypertension": True,
        "sodium_mg": 3400,
        "weekly_aerobic_minutes": 30
    })
    assert mnt_resp.status_code == 201
    plan = mnt_resp.json()["plan"]
    assert plan["obesity_linkage"]["source"] == "obesity_module_linked_assessment"
    assert plan["obesity_linkage"]["linked_obesity_assessment_id"] == obm_id
    assert plan["prediction"]["recommended_diet_protocol"] == "DASH_HYPERTENSION"
    assert plan["prediction"]["energy_and_macro_targets"]["bmi"] == 35.3


def test_predict_ml_and_safety_alerts(client: TestClient):
    resp = client.post("/api/v1/nutrition-activity/predict-ml", json={
        "age": 34,
        "gender": "female",
        "weight_kg": 46,
        "height_cm": 164,
        "daily_calories_kcal": 600,
        "cardiac_exertional_red_flags": True
    })
    assert resp.status_code == 200
    pred = resp.json()["prediction"]
    assert pred["recommended_diet_protocol"] == "URGENT_REFEEDING_PROTOCOL"
    codes = [a["code"] for a in pred["clinical_safety_alerts"]]
    assert "REFEEDING_SYNDROME_CRITICAL_MALNUTRITION_ALERT" in codes
    assert "PARQ_EXERCISE_MEDICAL_CLEARANCE_REQUIRED" in codes
    assert len(pred["xai_feature_attributions"]) == 6
    assert abs(sum(x["importance_weight"] for x in pred["xai_feature_attributions"]) - 1.0) <= 0.01


def test_25_cohort_accuracy_benchmark(client: TestClient):
    resp = client.get("/api/v1/nutrition-activity/model-benchmark")
    assert resp.status_code == 200
    bench = resp.json()["benchmark"]
    assert bench["cohort_count"] == 25
    assert bench["benchmark_passed"] is True
    m = bench["metrics"]
    assert m["protocol_concordance_rate"] >= 0.96
    assert m["dash_sodium_guard_accuracy"] == 1.0
    assert m["ckd_renal_restriction_accuracy"] == 1.0
    assert m["safety_alert_sensitivity"] == 1.0
    assert m["roc_auc_high_nutritional_risk"] >= 0.95
    assert m["expected_calibration_error_ece"] <= 0.08
    assert m["brier_score"] <= 0.12


def test_specialist_review_rbac_and_hmac(client: TestClient):
    assess_resp = client.post("/api/v1/nutrition-activity/assess", json={
        "patient_id": "patient_mnt_rev_01",
        "age": 52,
        "gender": "female",
        "weight_kg": 86,
        "height_cm": 162,
        "has_hypertension": True,
        "sodium_mg": 3100
    })
    assert assess_resp.status_code == 201
    plan_id = assess_resp.json()["plan"]["plan_id"]

    unauth = client.post("/api/v1/nutrition-activity/review", json={
        "plan_id": plan_id,
        "reviewer_name": "Unauthorized",
        "specialist_role": "pharmacist",
        "license_number": "EG-PH-11111"
    })
    assert unauth.status_code == 403

    bad_lic = client.post("/api/v1/nutrition-activity/review", json={
        "plan_id": plan_id,
        "reviewer_name": "Dr. Salma",
        "specialist_role": "registered_dietitian",
        "license_number": "12"
    })
    assert bad_lic.status_code == 400

    ok = client.post("/api/v1/nutrition-activity/review", json={
        "plan_id": plan_id,
        "reviewer_name": "د. سلمى محمود — أخصائي التغذية الإكلينيكية",
        "specialist_role": "registered_dietitian",
        "license_number": "EG-RD-44120",
        "approved_sodium_cap_mg": 1500,
        "clinical_notes": "اعتماد حمية DASH الصارمة ومشي 150 دقيقة أسبوعياً."
    })
    assert ok.status_code == 200
    rev = ok.json()["plan"]["specialist_review"]
    assert rev["status"] == "APPROVED_BY_SPECIALIST"
    assert rev["signature_algorithm"] == "HMAC-SHA256"
    assert len(rev["signature_sha256"]) == 64

    assert client.get(f"/api/v1/nutrition-activity/plan/{plan_id}").status_code == 200
    assert client.get("/api/v1/nutrition-activity/patient/patient_mnt_rev_01").json()["count"] == 1
