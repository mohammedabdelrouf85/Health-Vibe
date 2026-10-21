"""
Health Vibe AI - Hypertension & Cardiovascular Triage FastAPI Test Suite
File: tests/test_hypertension_fastapi.py

Validates:
1. /api/v1/hypertension/clinical-variables (AHA/ACC 2024, ESH 2023, ESHS standards)
2. /api/v1/hypertension/assess:
   - Normal, Elevated, Stage 1, Stage 2 classifications
   - Hypertensive Urgency vs Emergency triage (organ damage)
   - Occipital Morning Headache & Thunderclap Red-Flags
   - Obstetric Pre-eclampsia Safeguards
   - Physiological Bounds Enforcement (Systolic > Diastolic)
3. /api/v1/hypertension/predict-risk:
   - ML trajectory forecasting (ROC, 2-hr and 4-hr projections)
   - 10-Year ASCVD score & Vascular Age Estimation
   - Explainable AI (XAI) feature attributions
4. /api/v1/hypertension/model-benchmark:
   - 25-Cohort Clinical Evaluation
   - Concordance Rate >= 95%, Emergency Sensitivity >= 95%, MAPE <= 8.0%
5. /api/v1/hypertension/readings/batch & /api/v1/hypertension/patient/{id}/abpm-profile:
   - Batch ingestion for ABPM monitors
   - Diurnal dipping ratio, dipper status, and morning surge (MBPS)
6. /api/v1/hypertension/patient/{id}/dashboard:
   - Longitudinal control rate and blood pressure averages
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.routers.hypertension import _reset_db_for_testing
from backend.fastapi_service.schemas.hypertension import BloodPressureStageEnum, CrisisSubtypeEnum


@pytest.fixture(autouse=True)
def clean_database():
    _reset_db_for_testing()
    yield
    _reset_db_for_testing()


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


# =============================================================================
# 1. Clinical Variables & Guidelines Schema Tests
# =============================================================================

def test_clinical_variables_definitions(client: TestClient):
    response = client.get("/api/v1/hypertension/clinical-variables")
    assert response.status_code == 200
    data = response.json()
    assert data["ok"] is True
    assert "standards" in data
    assert "bp_stages" in data
    assert "headache_red_flags" in data
    assert "abpm_standards" in data
    assert "NORMAL" in data["bp_stages"]
    assert "HYPERTENSIVE_CRISIS" in data["bp_stages"]


# =============================================================================
# 2. Blood Pressure & Headache Assessment Tests
# =============================================================================

def test_assess_normal_bp(client: TestClient):
    payload = {
        "vital_signs": {"systolic": 115, "diastolic": 75, "pulse": 72},
        "headache": {"has_headache": False}
    }
    response = client.post("/api/v1/hypertension/assess", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["success"] is True
    assessment = data["assessment"]
    assert assessment["classification"]["stage"] == BloodPressureStageEnum.NORMAL.value
    assert assessment["hemodynamics"]["pulse_pressure"] == 40
    assert assessment["headache_evaluation"]["has_headache"] is False


def test_assess_elevated_bp(client: TestClient):
    payload = {
        "vital_signs": {"systolic": 124, "diastolic": 76, "pulse": 70}
    }
    response = client.post("/api/v1/hypertension/assess", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["assessment"]["classification"]["stage"] == BloodPressureStageEnum.ELEVATED.value


def test_assess_stage_1_hypertension(client: TestClient):
    payload = {
        "vital_signs": {"systolic": 134, "diastolic": 84, "pulse": 76}
    }
    response = client.post("/api/v1/hypertension/assess", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["assessment"]["classification"]["stage"] == BloodPressureStageEnum.STAGE_1.value


def test_assess_stage_2_hypertension(client: TestClient):
    payload = {
        "vital_signs": {"systolic": 155, "diastolic": 98, "pulse": 82}
    }
    response = client.post("/api/v1/hypertension/assess", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["assessment"]["classification"]["stage"] == BloodPressureStageEnum.STAGE_2.value
    assert data["assessment"]["hemodynamics"]["pulse_pressure"] == 57


def test_assess_hypertensive_urgency(client: TestClient):
    payload = {
        "vital_signs": {"systolic": 192, "diastolic": 115, "pulse": 90},
        "target_organ_damage": {"chest_pain": False, "dyspnea_shortness_of_breath": False}
    }
    response = client.post("/api/v1/hypertension/assess", json=payload)
    assert response.status_code == 201
    data = response.json()
    cls = data["assessment"]["classification"]
    assert cls["stage"] == BloodPressureStageEnum.HYPERTENSIVE_CRISIS.value
    assert cls["crisis_subtype"] == CrisisSubtypeEnum.HYPERTENSIVE_URGENCY.value
    assert cls["is_urgency"] is True
    assert cls["is_emergency"] is False


def test_assess_hypertensive_emergency_with_chest_pain(client: TestClient):
    payload = {
        "vital_signs": {"systolic": 205, "diastolic": 125, "pulse": 100},
        "target_organ_damage": {"chest_pain": True}
    }
    response = client.post("/api/v1/hypertension/assess", json=payload)
    assert response.status_code == 201
    data = response.json()
    cls = data["assessment"]["classification"]
    assert cls["stage"] == BloodPressureStageEnum.HYPERTENSIVE_CRISIS.value
    assert cls["crisis_subtype"] == CrisisSubtypeEnum.HYPERTENSIVE_EMERGENCY.value
    assert cls["is_emergency"] is True
    assert cls["requires_immediate_hospitalization"] is True


def test_assess_thunderclap_headache_emergency(client: TestClient):
    payload = {
        "vital_signs": {"systolic": 165, "diastolic": 102},
        "headache": {
            "has_headache": True,
            "severity": 10,
            "thunderclap": True,
            "neck_stiffness": True
        }
    }
    response = client.post("/api/v1/hypertension/assess", json=payload)
    assert response.status_code == 201
    data = response.json()
    headache_eval = data["assessment"]["headache_evaluation"]
    assert headache_eval["is_thunderclap"] is True
    assert headache_eval["is_critical_red_flag"] is True


def test_assess_classic_occipital_morning_headache(client: TestClient):
    payload = {
        "vital_signs": {"systolic": 150, "diastolic": 95},
        "headache": {
            "has_headache": True,
            "severity": 7,
            "location": "occipital",
            "character": "pulsatile_throbbing",
            "timing": "morning_awakening"
        }
    }
    response = client.post("/api/v1/hypertension/assess", json=payload)
    assert response.status_code == 201
    data = response.json()
    headache_eval = data["assessment"]["headache_evaluation"]
    assert headache_eval["is_classic_hypertensive_headache"] is True


def test_assess_obstetric_preeclampsia(client: TestClient):
    payload = {
        "vital_signs": {"systolic": 168, "diastolic": 112},
        "is_pregnant": True,
        "gestational_weeks": 32,
        "headache": {
            "has_headache": True,
            "severity": 8,
            "visual_blurring": True
        }
    }
    response = client.post("/api/v1/hypertension/assess", json=payload)
    assert response.status_code == 201
    data = response.json()
    preeclampsia = data["assessment"]["preeclampsia_evaluation"]
    assert preeclampsia["is_preeclampsia_suspected"] is True
    assert preeclampsia["is_severe_preeclampsia"] is True
    assert preeclampsia["alert_level"] == "CRITICAL_OBSTETRIC_EMERGENCY"


def test_assess_invalid_bp_bounds(client: TestClient):
    # Systolic <= Diastolic error
    payload = {
        "vital_signs": {"systolic": 80, "diastolic": 90}
    }
    response = client.post("/api/v1/hypertension/assess", json=payload)
    assert response.status_code == 400


# =============================================================================
# 3. Trajectory ML & ASCVD Risk Tests
# =============================================================================

def test_predict_risk_trajectory(client: TestClient):
    payload = {
        "systolic": 160,
        "diastolic": 95,
        "pulse": 80,
        "age": 58,
        "gender": "male",
        "smoking": True,
        "has_diabetes": True,
        "medication_adherence": "missed_dose",
        "rate_of_change": 16.0,
        "headache": {"has_headache": True, "location": "occipital", "severity": 7}
    }
    response = client.post("/api/v1/hypertension/predict-risk", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    pred = data["prediction"]
    assert pred["trend_direction"] == "RISING"
    assert pred["predictions"]["predicted_systolic_2hr"] >= 165
    assert pred["risk_stratification"]["ascvd_10yr_risk_percent"] >= 20.0
    assert pred["risk_stratification"]["ascvd_tier"] == "HIGH_RISK"
    assert len(pred["xai_feature_attributions"]) >= 5


# =============================================================================
# 4. Clinical Accuracy Benchmark (25 Cases) Tests
# =============================================================================

def test_model_benchmark_25_cases(client: TestClient):
    response = client.get("/api/v1/hypertension/model-benchmark")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    bench = data["benchmark"]
    assert bench["total_clinical_cohorts_evaluated"] == 25
    assert bench["overall_concordance_rate_percent"] >= 95.0
    assert bench["hypertensive_emergency_sensitivity_percent"] >= 95.0
    assert bench["preeclampsia_sensitivity_percent"] >= 95.0
    assert bench["trajectory_mape_percent"] <= 8.0
    assert bench["is_clinical_grade"] is True


# =============================================================================
# 5. Batch Ingestion & 24-hr ABPM Dipping Profile Tests
# =============================================================================

def test_batch_readings_and_abpm_profile(client: TestClient):
    patient_id = "patient_fastapi_abpm_001"
    batch_payload = {
        "patient_id": patient_id,
        "readings": [
            {"systolic": 128, "diastolic": 80, "pulse": 72, "timestamp": "2026-10-21T09:00:00Z"},
            {"systolic": 132, "diastolic": 84, "pulse": 76, "timestamp": "2026-10-21T13:00:00Z"},
            {"systolic": 126, "diastolic": 82, "pulse": 74, "timestamp": "2026-10-21T17:00:00Z"},
            {"systolic": 112, "diastolic": 68, "pulse": 66, "timestamp": "2026-10-21T23:30:00Z"},
            {"systolic": 110, "diastolic": 66, "pulse": 64, "timestamp": "2026-10-22T03:00:00Z"}
        ]
    }
    batch_resp = client.post("/api/v1/hypertension/readings/batch", json=batch_payload)
    assert batch_resp.status_code == 201
    assert batch_resp.json()["total_saved"] == 5

    # Check ABPM Profile
    abpm_resp = client.get(f"/api/v1/hypertension/patient/{patient_id}/abpm-profile")
    assert abpm_resp.status_code == 200
    abpm_data = abpm_resp.json()["abpm_profile"]
    assert abpm_data["total_readings"] == 5
    assert abpm_data["has_sufficient_data"] is True
    assert abpm_data["diurnal_profile"]["dipping_status"] == "DIPPER"


# =============================================================================
# 6. Patient Longitudinal Dashboard Tests
# =============================================================================

def test_patient_dashboard(client: TestClient):
    patient_id = "patient_dashboard_test_002"
    # Submit 2 assessments
    client.post("/api/v1/hypertension/assess", json={
        "patient_id": patient_id,
        "vital_signs": {"systolic": 120, "diastolic": 78}
    })
    client.post("/api/v1/hypertension/assess", json={
        "patient_id": patient_id,
        "vital_signs": {"systolic": 126, "diastolic": 76}
    })

    dash_resp = client.get(f"/api/v1/hypertension/patient/{patient_id}/dashboard")
    assert dash_resp.status_code == 200
    dash_data = dash_resp.json()["dashboard"]
    assert dash_data["total_readings"] == 2
    assert dash_data["control_rate_percent"] == 100.0
    assert dash_data["is_optimal_control"] is True
