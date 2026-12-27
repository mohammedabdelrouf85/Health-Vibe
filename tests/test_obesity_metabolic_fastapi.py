"""
Health Vibe AI - Obesity & Metabolic Health FastAPI ML & Accuracy Test Suite
File: tests/test_obesity_metabolic_fastapi.py

Validates:
1. Singleton ML model preload & warmup in FastAPI lifespan
2. GET /api/v1/obesity-metabolic/clinical-variables
3. POST /api/v1/obesity-metabolic/assess with automatic BP linkage from /api/v1/hypertension/readings/batch
4. POST /api/v1/obesity-metabolic/predict-ml (Platt probabilities, BMI/WHtR, MetS, STOP-BANG, 6 XAI features, What-If counterfactuals)
5. All 5 Clinical Safety Alerts (HF Fluid Retention, Unexplained Weight Loss, Pregnancy GLP-1 Contraindication, Class III OHS, Pediatric Percentile)
6. GET /api/v1/obesity-metabolic/model-benchmark (25 cohorts, AUC >= 0.95, ECE <= 0.08, Brier <= 0.12, 100% OSA & safety recall)
7. POST /api/v1/obesity-metabolic/review (RBAC 403, Egyptian Syndicate license 400, HMAC-SHA256)
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.obesity_metabolic_ml_model import get_obesity_metabolic_model_manager
from backend.fastapi_service.routers.obesity_metabolic import _reset_obesity_db_for_testing
from backend.fastapi_service.routers.hypertension import _reset_db_for_testing


@pytest.fixture(autouse=True)
def clean_state():
    _reset_obesity_db_for_testing()
    _reset_db_for_testing()
    yield
    _reset_obesity_db_for_testing()
    _reset_db_for_testing()


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_singleton_model_preloaded_in_lifespan(client: TestClient):
    mgr = get_obesity_metabolic_model_manager()
    assert mgr._is_preloaded is True
    assert mgr._warmup_runs >= 3
    assert "ObesityMetabolic-CalibratedEnsemble" in mgr._version


def test_clinical_variables_endpoint(client: TestClient):
    resp = client.get("/api/v1/obesity-metabolic/clinical-variables")
    assert resp.status_code == 200
    data = resp.json()
    assert data["ok"] is True
    assert data["specialty_consent_version"] == "HealthVibe-Weight-Consent-v1.0"
    assert len(data["biomarkers"]) == 14
    assert len(data["questionnaire_pillars"]) == 6
    assert data["mena_waist_cutoffs_cm"] == {"male": 94, "female": 80}


def test_assess_with_auto_bp_linkage_from_hypertension(client: TestClient):
    pid = "patient_obm_link_01"
    batch_resp = client.post("/api/v1/hypertension/readings/batch", json={
        "patient_id": pid,
        "readings": [
            {"systolic": 146, "diastolic": 92, "pulse": 76, "timestamp": "2026-10-21T08:00:00Z"},
            {"systolic": 142, "diastolic": 88, "pulse": 74, "timestamp": "2026-10-21T20:00:00Z"}
        ]
    })
    assert batch_resp.status_code == 201

    resp = client.post("/api/v1/obesity-metabolic/assess", json={
        "patient_id": pid,
        "age": 53,
        "gender": "male",
        "weight_kg": 106,
        "height_cm": 175,
        "waist_cm": 110,
        "neck_cm": 44,
        "fasting_glucose": 118,
        "triglycerides": 190,
        "hdl_c": 37,
        "snoring_loudly": True,
        "daytime_tiredness": True
    })
    assert resp.status_code == 201
    asm = resp.json()["assessment"]
    assert asm["bp_linkage"]["source"] == "hypertension_module_longitudinal_average"
    assert asm["bp_linkage"]["systolic"] == 144
    assert asm["bp_linkage"]["diastolic"] == 90
    assert asm["prediction"]["metabolic_syndrome"]["has_metabolic_syndrome"] is True
    assert asm["prediction"]["metabolic_syndrome"]["criteria"]["elevated_blood_pressure"] is True
    assert asm["prediction"]["sleep_apnea_osa"]["tier"] == "HIGH_RISK"


def test_predict_ml_with_xai_and_counterfactuals(client: TestClient):
    resp = client.post("/api/v1/obesity-metabolic/predict-ml", json={
        "age": 55,
        "gender": "male",
        "weight_kg": 114,
        "height_cm": 174,
        "waist_cm": 116,
        "neck_cm": 45,
        "systolic": 148,
        "diastolic": 92,
        "fasting_glucose": 126,
        "triglycerides": 230,
        "hdl_c": 34,
        "has_fatty_liver_masld": True,
        "snoring_loudly": True,
        "daytime_tiredness": True,
        "observed_apnea": True
    })
    assert resp.status_code == 200
    pred = resp.json()["prediction"]
    assert pred["predicted_risk_tier"] == "VERY_HIGH_OR_URGENT"
    assert pred["anthropometrics"]["bmi"] == 37.7
    assert pred["anthropometrics"]["whtr_tier"] == "HIGH_CARDIOMETABOLIC_RISK"
    assert pred["calibrated_probabilities"]["metabolic_syndrome_probability"] > 0.90
    assert pred["calibrated_probabilities"]["moderate_to_severe_osa_probability"] > 0.90

    xai = pred["xai_feature_attributions"]
    assert len(xai) == 6
    assert abs(sum(x["importance_weight"] for x in xai) - 1.0) <= 0.01

    cf_names = [c["intervention"] for c in pred["modifiable_risk_counterfactuals"]]
    assert "weight_loss_10_pct_and_waist_reduction" in cf_names
    assert "osa_sleep_study_and_cpap_therapy" in cf_names
    assert "combined_multidisciplinary_metabolic_care" in cf_names


def test_clinical_safety_alerts_pregnancy_pediatric_and_urgent(client: TestClient):
    # Urgent fluid retention + unexplained weight loss + Class III OHS
    urgent_resp = client.post("/api/v1/obesity-metabolic/predict-ml", json={
        "age": 61,
        "gender": "male",
        "weight_kg": 130,
        "height_cm": 175,
        "waist_cm": 126,
        "acute_weight_gain_72h_kg": 3.5,
        "unexplained_weight_loss_30d_pct": 6.5,
        "daytime_hypoventilation_or_cyanosis": True
    })
    assert urgent_resp.status_code == 200
    u_codes = [a["code"] for a in urgent_resp.json()["prediction"]["clinical_safety_alerts"]]
    assert "ACUTE_FLUID_RETENTION_HEART_FAILURE_ALERT" in u_codes
    assert "RAPID_UNEXPLAINED_WEIGHT_LOSS_RED_FLAG" in u_codes
    assert "CLASS_3_SEVERE_OBESITY_OHS_ALERT" in u_codes

    # Pregnancy suppresses weight loss counterfactuals & applies IOM targets
    preg_resp = client.post("/api/v1/obesity-metabolic/predict-ml", json={
        "age": 29,
        "gender": "female",
        "is_pregnant": True,
        "pre_pregnancy_bmi": 27.0,
        "weight_kg": 77,
        "height_cm": 164,
        "waist_cm": 94
    })
    assert preg_resp.status_code == 200
    p_pred = preg_resp.json()["prediction"]
    assert "PREGNANCY_WEIGHT_LOSS_AND_GLP1_CONTRAINDICATION" in [a["code"] for a in p_pred["clinical_safety_alerts"]]
    assert p_pred["iom_pregnancy_guidance"]["pre_pregnancy_category"] == "OVERWEIGHT"
    assert p_pred["modifiable_risk_counterfactuals"][0]["intervention"] == "iom_gestational_weight_monitoring"

    # Pediatric routing
    ped_resp = client.post("/api/v1/obesity-metabolic/predict-ml", json={
        "age": 12,
        "gender": "male",
        "weight_kg": 58,
        "height_cm": 150,
        "waist_cm": 79
    })
    assert ped_resp.status_code == 200
    ped_pred = ped_resp.json()["prediction"]
    assert ped_pred["anthropometrics"]["bmi_category"] == "PEDIATRIC_PERCENTILE_REQUIRED"
    assert "PEDIATRIC_BMI_PERCENTILE_REFERRAL" in [a["code"] for a in ped_pred["clinical_safety_alerts"]]


def test_25_cohort_accuracy_benchmark(client: TestClient):
    resp = client.get("/api/v1/obesity-metabolic/model-benchmark")
    assert resp.status_code == 200
    bench = resp.json()["benchmark"]
    assert bench["cohort_count"] == 25
    assert bench["benchmark_passed"] is True
    m = bench["metrics"]
    assert m["tier_concordance_rate"] >= 0.92
    assert m["metabolic_syndrome_accuracy"] >= 0.96
    assert m["osa_high_risk_sensitivity"] == 1.0
    assert m["safety_alert_sensitivity"] == 1.0
    assert m["roc_auc_metabolic_syndrome"] >= 0.95
    assert m["roc_auc_osa"] >= 0.95
    assert m["expected_calibration_error_ece"] <= 0.08
    assert m["brier_score_metabolic_syndrome"] <= 0.12
    assert m["brier_score_osa"] <= 0.12


def test_specialist_review_rbac_license_and_hmac(client: TestClient):
    assess_resp = client.post("/api/v1/obesity-metabolic/assess", json={
        "patient_id": "patient_obm_rev_01",
        "age": 47,
        "gender": "female",
        "weight_kg": 98,
        "height_cm": 162,
        "waist_cm": 102,
        "systolic": 140,
        "diastolic": 88,
        "fasting_glucose": 115,
        "triglycerides": 195,
        "hdl_c": 42
    })
    assert assess_resp.status_code == 201
    asm_id = assess_resp.json()["assessment"]["assessment_id"]

    # Unauthorized role -> 403
    unauth = client.post("/api/v1/obesity-metabolic/review", json={
        "assessment_id": asm_id,
        "reviewer_name": "Nurse User",
        "specialist_role": "nurse",
        "license_number": "EG-NUR-99999"
    })
    assert unauth.status_code == 403

    # Short license -> 400
    bad_lic = client.post("/api/v1/obesity-metabolic/review", json={
        "assessment_id": asm_id,
        "reviewer_name": "Dr. Khaled",
        "specialist_role": "obesity_medicine_physician",
        "license_number": "123"
    })
    assert bad_lic.status_code == 400

    # Valid review -> 200 + HMAC-SHA256
    ok = client.post("/api/v1/obesity-metabolic/review", json={
        "assessment_id": asm_id,
        "reviewer_name": "أ.د. هالة عبد الفتاح — استشاري طب السمنة والغدد الصماء",
        "specialist_role": "endocrinologist",
        "license_number": "EG-ENDO-88412",
        "clinical_notes": "اعتماد خطة التدخل الأيضي والتغذية العلاجية ومراجعة التحاليل بعد 12 أسبوعاً.",
        "sleep_study_referral_ordered": True
    })
    assert ok.status_code == 200
    rev = ok.json()["assessment"]["specialist_review"]
    assert rev["status"] == "APPROVED_BY_SPECIALIST"
    assert rev["signature_algorithm"] == "HMAC-SHA256"
    assert len(rev["signature_sha256"]) == 64

    # Fetch stored assessment and patient history
    get_resp = client.get(f"/api/v1/obesity-metabolic/assessment/{asm_id}")
    assert get_resp.status_code == 200
    hist_resp = client.get("/api/v1/obesity-metabolic/patient/patient_obm_rev_01")
    assert hist_resp.status_code == 200
    assert hist_resp.json()["count"] == 1
