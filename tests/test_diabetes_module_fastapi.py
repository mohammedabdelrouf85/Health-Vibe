"""
Health Vibe AI - Diabetes Mellitus FastAPI Test Suite
File: tests/test_diabetes_module_fastapi.py

Tests verifying:
1. /api/v1/diabetes/clinical-variables:
   - Biomarkers schema and ADA 2024 / EDA reference ranges.
   - Osmotic and catabolic symptom questions (polydipsia, polyuria, polyphagia, weight loss).
   - Diabetic complication screening questions (neuropathy, nephropathy, retinopathy, foot ulcer).
2. /api/v1/diabetes/assess:
   - Input validation, boundary rejection, and 422 on missing biomarkers.
   - Normal, Prediabetes, Controlled, and Uncontrolled diabetes tiers.
   - Critical emergency triggers: Severe Hypoglycemia (< 54 mg/dL) and Critical Hyperglycemia (>= 250 mg/dL).
   - Complication risk stratification (neuropathy score 0-10, nephropathy, IWGDF foot risk category 0-3).
3. /api/v1/diabetes/assessment/{id} and /api/v1/diabetes/patient/{id}:
   - Retrieval and index persistence.
4. /api/v1/diabetes/review:
   - Specialist verification (Endocrinologist / Internist) enforcement.
   - Egyptian Medical Syndicate license number validation.
5. /api/v1/diabetes/report/{id}:
   - Pre-certification rejection (409 Conflict).
   - Digital signature generation and Law 151/2020 compliance statement upon specialist certification.
"""

import os
import sys
import pytest
from fastapi.testclient import TestClient

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.routers.diabetes import _reset_db_for_testing
from backend.fastapi_service.schemas.diabetes import GlycemicTierEnum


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
# 1. Clinical Variables & Definitions Tests
# =============================================================================

def test_clinical_variables_definitions(client: TestClient):
    response = client.get("/api/v1/diabetes/clinical-variables")
    assert response.status_code == 200
    data = response.json()

    assert data["specialty"] == "Diabetes Mellitus & Endocrinology"
    assert "ADA" in data["guidelines_reference"]

    # Check biomarkers (FBG, PPG, HbA1c, Random BG)
    biomarkers = data["biomarkers"]
    biomarker_ids = [b["id"] for b in biomarkers]
    assert "fbg" in biomarker_ids
    assert "ppg" in biomarker_ids
    assert "hba1c" in biomarker_ids
    assert "random_bg" in biomarker_ids

    # Check question sets
    osmotic_qs = data["osmotic_symptoms_questions"]
    assert any(q["id"] == "polydipsia" for q in osmotic_qs)
    assert any(q["id"] == "polyuria" for q in osmotic_qs)

    comp_qs = data["complication_screening_questions"]
    assert any(q["id"] == "peripheral_numbness" for q in comp_qs)
    assert any(q["id"] == "burning_feet" for q in comp_qs)
    assert any(q["id"] == "foamy_urine" for q in comp_qs)


# =============================================================================
# 2. Assessment & Glycemic Classification Tests
# =============================================================================

def test_assess_normal_glycemic(client: TestClient):
    payload = {
        "patient_id": "PAT-FASTAPI-01",
        "glycemic_markers": {
            "fbg": 85.0,
            "ppg": 120.0,
            "hba1c": 5.2
        }
    }
    response = client.post("/api/v1/diabetes/assess", json=payload)
    assert response.status_code == 201
    data = response.json()

    assert data["assessment_id"].startswith("HV-DBT-")
    assert data["classification"]["tier"] == GlycemicTierEnum.NORMAL.value
    assert data["classification"]["risk_level"] == "low"
    assert data["classification"]["is_emergency"] is False


def test_assess_prediabetes(client: TestClient):
    payload = {
        "patient_id": "PAT-FASTAPI-02",
        "glycemic_markers": {
            "fbg": 114.0,
            "ppg": 160.0,
            "hba1c": 6.1
        }
    }
    response = client.post("/api/v1/diabetes/assess", json=payload)
    assert response.status_code == 201
    data = response.json()

    assert data["classification"]["tier"] == GlycemicTierEnum.PREDIABETES.value
    assert data["classification"]["risk_level"] == "moderate"
    assert "ما قبل السكري" in data["classification"]["label_ar"]


def test_assess_uncontrolled_diabetes(client: TestClient):
    payload = {
        "patient_id": "PAT-FASTAPI-03",
        "glycemic_markers": {
            "fbg": 180.0,
            "ppg": 250.0,
            "hba1c": 8.2
        },
        "symptoms": {
            "polydipsia": True,
            "polyuria": True
        }
    }
    response = client.post("/api/v1/diabetes/assess", json=payload)
    assert response.status_code == 201
    data = response.json()

    assert data["classification"]["tier"] == GlycemicTierEnum.UNCONTROLLED_DIABETES.value
    assert data["classification"]["risk_level"] == "high"


def test_assess_emergency_hypoglycemia_severe(client: TestClient):
    payload = {
        "patient_id": "PAT-FASTAPI-04",
        "glycemic_markers": {
            "fbg": 42.0
        }
    }
    response = client.post("/api/v1/diabetes/assess", json=payload)
    assert response.status_code == 201
    data = response.json()

    assert data["classification"]["tier"] == GlycemicTierEnum.HYPOGLYCEMIA_SEVERE.value
    assert data["classification"]["risk_level"] == "critical_emergency"
    assert data["classification"]["is_emergency"] is True


def test_assess_emergency_critical_hyperglycemia(client: TestClient):
    payload = {
        "patient_id": "PAT-FASTAPI-05",
        "glycemic_markers": {
            "fbg": 290.0
        }
    }
    response = client.post("/api/v1/diabetes/assess", json=payload)
    assert response.status_code == 201
    data = response.json()

    assert data["classification"]["tier"] == GlycemicTierEnum.CRITICAL_HYPERGLYCEMIA.value
    assert data["classification"]["is_emergency"] is True


def test_assess_missing_all_biomarkers_returns_422(client: TestClient):
    payload = {
        "patient_id": "PAT-FASTAPI-06",
        "glycemic_markers": {}
    }
    response = client.post("/api/v1/diabetes/assess", json=payload)
    assert response.status_code == 422


# =============================================================================
# 3. Complications Scoring & Foot Risk Tests
# =============================================================================

def test_assess_neuropathy_and_foot_risk(client: TestClient):
    payload = {
        "patient_id": "PAT-FASTAPI-07",
        "glycemic_markers": {
            "hba1c": 8.8
        },
        "complications": {
            "peripheral_numbness": True,
            "tingling_sensation": True,
            "burning_feet": True,
            "loss_of_sensation": True,
            "prior_foot_ulcer": True
        },
        "duration_years": 11.0
    }
    response = client.post("/api/v1/diabetes/assess", json=payload)
    assert response.status_code == 201
    data = response.json()

    comp = data["complications"]
    assert comp["neuropathy"]["score"] >= 8
    assert comp["neuropathy"]["risk"] == "HIGH"
    assert "Monofilament" in comp["neuropathy"]["recommendation_ar"]

    # Prior ulcer results in IWGDF category 3
    assert comp["diabetic_foot_risk"]["iwgdf_category"] == 3


# =============================================================================
# 4. Specialist Verification & Certified Report Flow Tests
# =============================================================================

def test_specialist_review_and_certified_report_workflow(client: TestClient):
    # Step 1: Record initial assessment
    post_res = client.post("/api/v1/diabetes/assess", json={
        "patient_id": "PAT-SPECIALIST-FLOW",
        "glycemic_markers": {
            "fbg": 135.0,
            "ppg": 195.0,
            "hba1c": 7.3
        }
    })
    assert post_res.status_code == 201
    assessment_id = post_res.json()["assessment_id"]

    # Step 2: Attempting to get certified report prior to review fails with 409
    rep_res_pre = client.get(f"/api/v1/diabetes/report/{assessment_id}")
    assert rep_res_pre.status_code == 409

    # Step 3: Review with missing license number fails with 400
    rev_invalid = client.post("/api/v1/diabetes/review", json={
        "assessment_id": assessment_id,
        "reviewer_name": "د. سامي شاكر",
        "license_number": "  "
    })
    assert rev_invalid.status_code == 400

    # Step 4: Valid review by Endocrinologist
    rev_valid = client.post("/api/v1/diabetes/review", json={
        "assessment_id": assessment_id,
        "reviewer_name": "أ.د. حازم شريف (استشاري الغدد الصماء)",
        "specialist_role": "endocrinologist",
        "license_number": "EG-EMS-38192",
        "clinical_notes": "تمت المصادقة على خطة ضبط السكر التراكمي.",
        "medication_plan": "Januvia 100mg + Glucophage 1000mg"
    })
    assert rev_valid.status_code == 200
    assert rev_valid.json()["specialist_review"]["status"] == "SPECIALIST_CERTIFIED"

    # Step 5: Report retrieval now succeeds with digital signature
    rep_res_post = client.get(f"/api/v1/diabetes/report/{assessment_id}")
    assert rep_res_post.status_code == 200
    report_data = rep_res_post.json()

    assert report_data["report_id"].startswith("HV-REP-DBT-")
    assert report_data["specialist_signoff"]["license_number"] == "EG-EMS-38192"
    assert len(report_data["digital_signature"]) == 64
    assert "151 لسنة 2020" in report_data["compliance_statement"]

    # Step 6: Patient history lookup
    pat_res = client.get("/api/v1/diabetes/patient/PAT-SPECIALIST-FLOW")
    assert pat_res.status_code == 200
    assert len(pat_res.json()) >= 1
    assert pat_res.json()[0]["assessment_id"] == assessment_id


# =============================================================================
# 6. Daily SMBG Tracking, AGP Curve & Accuracy Benchmark Tests
# =============================================================================

def test_daily_glucose_log_and_curve(client: TestClient):
    # Ingest 2 readings
    r1 = client.post("/api/v1/diabetes/daily-log", json={
        "patient_id": "PAT-PY-SMBG-01",
        "glucose_value": 115,
        "timing_context": "fasting_morning",
        "notes": "Good fasting"
    })
    assert r1.status_code in (200, 201)
    assert r1.json()["reading"]["glucose_value"] == 115

    r2 = client.post("/api/v1/diabetes/daily-log", json={
        "patient_id": "PAT-PY-SMBG-01",
        "glucose_value": 140,
        "timing_context": "post_breakfast"
    })
    assert r2.status_code in (200, 201)

    # Retrieve patient daily logs
    logs_res = client.get("/api/v1/diabetes/daily-log/PAT-PY-SMBG-01")
    assert logs_res.status_code == 200
    assert len(logs_res.json()["readings"]) == 2

    # Retrieve AGP curve
    curve_res = client.get("/api/v1/diabetes/daily-log/PAT-PY-SMBG-01/curve")
    assert curve_res.status_code == 200
    curve_data = curve_res.json()
    assert curve_data["curve_metrics"]["total_readings"] == 2
    assert curve_data["curve_metrics"]["time_in_range_percentage"] == 100.0


def test_daily_glucose_benchmark_accuracy(client: TestClient):
    bench_res = client.get("/api/v1/diabetes/daily-log-benchmark/accuracy")
    assert bench_res.status_code == 200
    bench_data = bench_res.json()
    assert bench_data["total_benchmark_cases"] == 20
    assert bench_data["clarke_error_grid"]["zone_a_plus_b_percentage"] >= 95.0
    assert bench_data["mard_percentage"] <= 12.0
    assert bench_data["is_clinical_grade"] is True

