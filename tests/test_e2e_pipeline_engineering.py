"""
Health Vibe AI - End-to-End Integration Tests (Core Engineering Suite)
File: tests/test_e2e_pipeline_engineering.py

Verifies the complete automated clinical pipeline:
  [UI Connector / Patient Input]
        │
        ▼
  [FastAPI REST API /api/v1/assessments/new]
        │
        ▼
  [Clinical ML Predictor (XAI + Calibration) & Triage Engine]
        │
        ▼
  [Database Persistence & AES-256-GCM Encrypted PHI Vault]
        │
        ▼
  [Doctor Clinical Review & Digital Sign-off /api/v1/doctor/cases/{id}/review]
        │
        ▼
  [Certified PDF Report Engine (RFC-compliant %PDF-1.4 + SHA-256 Checksum)]
        │
        ▼
  [Public QR Verification & Tamper-Proof Audit Check /api/v1/reports/verify/{ref}]
"""

import os
import sys
import math
import hashlib
import pytest
from fastapi.testclient import TestClient

# Ensure workspace root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.ml_model import ClinicalMlPredictor, MlPredictionResult
from backend.fastapi_service.core.pdf_engine import ClinicalPdfEngine
from backend.fastapi_service.core.security import create_access_token


@pytest.fixture(scope="module")
def api_client():
    """Provides a synchronous FastAPI TestClient instance."""
    return TestClient(app)


@pytest.fixture(scope="module")
def clinic_tokens():
    """Provides tokens for patient, verified doctor, and unverified doctor."""
    clinic_id = "clinic-nile-chest"
    tokens = {
        "patient": create_access_token({
            "sub": "pat-e2e-001",
            "email": "patient.e2e@healthvibe.eg",
            "role": "patient",
            "clinic_id": clinic_id
        }),
        "doctor": create_access_token({
            "sub": "doc-tarek-101",
            "email": "dr.tarek@nilechest.eg",
            "full_name": "د. طارق محمود",
            "role": "doctor",
            "clinic_id": clinic_id,
            "is_verified_doctor": True
        }),
        "unverified_doctor": create_access_token({
            "sub": "doc-unverified-999",
            "email": "unverified@nilechest.eg",
            "full_name": "د. غير معتمد",
            "role": "doctor",
            "clinic_id": clinic_id,
            "is_verified_doctor": False
        })
    }
    return tokens


# ==============================================================================
# 1. Clinical ML Model Unit Tests (Calibration, XAI, Inference)
# ==============================================================================
class TestClinicalMlModelEngineering:
    """Verifies ClinicalMlPredictor accuracy, Platt calibration, and feature attributions."""

    def test_pneumonia_prediction_under_hypoxemia_and_fever(self):
        """SpO2=89%, Temp=39.0C, Tachypnea=30 triggers acute hypoxemic failure / severe pneumonia."""
        pred = ClinicalMlPredictor.predict(
            spo2=89.0,
            temperature=39.0,
            respiratory_rate=30,
            heart_rate=115,
            cough_severity="severe",
            duration_days=4
        )

        assert isinstance(pred, MlPredictionResult)
        assert pred.risk_probability > 0.60
        assert pred.is_critical_alert is True
        assert "التهاب رئوي" in pred.predicted_pathology_ar or "فشل تنفسي" in pred.predicted_pathology_ar
        assert "spo2_impact" in pred.feature_attributions
        assert pred.feature_attributions["spo2_impact"] > 0.20
        assert pred.confidence_score >= 0.80

    def test_acute_coronary_syndrome_detection(self):
        """Chest pain with dyspnea prioritizes suspected Acute Coronary Syndrome."""
        pred = ClinicalMlPredictor.predict(
            spo2=94.0,
            temperature=37.0,
            respiratory_rate=22,
            heart_rate=90,
            chest_pain=True,
            breathing_difficulty=True
        )

        assert pred.is_critical_alert is True
        assert "شريان تاجي" in pred.predicted_pathology_ar
        assert pred.feature_attributions["chest_pain_impact"] == 0.50
        assert "رسم قلب" in pred.recommended_clinical_path

    def test_mild_viral_uri_prediction(self):
        """Normal vitals with mild cough predicts Viral Upper Respiratory Infection."""
        pred = ClinicalMlPredictor.predict(
            spo2=98.0,
            temperature=36.9,
            respiratory_rate=15,
            heart_rate=68,
            cough_severity="mild",
            chest_pain=False,
            breathing_difficulty=False
        )

        assert pred.is_critical_alert is False
        assert pred.risk_probability < 0.35
        assert "فيروسي" in pred.predicted_pathology_ar
        assert "علاج تحفظي" in pred.recommended_clinical_path

    def test_extreme_bounds_and_zero_nan_vulnerability(self):
        """Extreme physiological values are safely clamped without producing NaN or Inf."""
        pred = ClinicalMlPredictor.predict(
            spo2=40.0,  # Clamped to 50
            temperature=45.0,
            respiratory_rate=80,
            heart_rate=250,
            duration_days=200
        )

        assert not math.isnan(pred.risk_probability)
        assert not math.isinf(pred.risk_probability)
        assert 0.0 <= pred.risk_probability <= 1.0


# ==============================================================================
# 2. Certified Clinical PDF Report Engine Unit Tests
# ==============================================================================
class TestClinicalPdfEngineEngineering:
    """Verifies ClinicalPdfEngine RFC-compliance, SHA-256 checksums, and digital stamps."""

    def test_pdf_generation_produces_compliant_binary_stream(self):
        """Verifies binary %PDF-1.4 header and %%EOF footer."""
        pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
            case_id="case-test-777",
            patient_id="pat-444",
            doctor_id="doc-101",
            doctor_name="د. طارق محمود",
            license_number="EGY-PULM-7712",
            clinic_name="مركز النيل للرعاية التنفسية",
            primary_diagnosis="التهاب شعبي رئوي حاد",
            vitals={"spo2": 95.0, "temperature": 37.2, "respiratory_rate": 18, "heart_rate": 78},
            prescriptions=[
                {"drug_name": "Amoxicillin 500mg", "dosage": "500mg", "frequency_ar": "3 مرات يومياً"}
            ]
        )

        assert isinstance(pdf_bytes, bytes)
        assert pdf_bytes.startswith(b"%PDF-1.4")
        assert b"%%EOF" in pdf_bytes
        assert meta["file_size_bytes"] == len(pdf_bytes)
        assert meta["mime_type"] == "application/pdf"
        assert len(meta["sha256_checksum"]) == 64

    def test_pdf_sha256_checksum_integrity_verification(self):
        """Verifies SHA-256 checksum matches actual bytes and detects any byte tampering."""
        pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
            case_id="case-tamper-check",
            patient_id="pat-999",
            doctor_id="doc-101",
            doctor_name="د. طارق محمود",
            license_number="EGY-PULM-7712",
            clinic_name="عيادة الصدر",
            primary_diagnosis="حالة مستقرة",
            vitals={"spo2": 98.0}
        )

        calculated_sha = hashlib.sha256(pdf_bytes).hexdigest()
        assert calculated_sha == meta["sha256_checksum"]

        # Tampered bytes must result in mismatched checksum
        tampered_bytes = bytearray(pdf_bytes)
        tampered_bytes[50] = (tampered_bytes[50] + 1) % 256
        tampered_sha = hashlib.sha256(tampered_bytes).hexdigest()
        assert tampered_sha != meta["sha256_checksum"]


# ==============================================================================
# 3. Complete End-to-End Automated Pipeline Integration Test
# ==============================================================================
class TestEndToEndClinicalPipeline:
    """Verifies the complete automated flow across UI -> API -> ML -> DB -> Review -> PDF -> Verification."""

    def test_complete_e2e_clinical_lifecycle(self, api_client, clinic_tokens):
        """Executes full clinical journey from intake to certified PDF download and QR validation."""

        # ----------------------------------------------------------------------
        # STEP 1: Patient Submits Assessment via API
        # ----------------------------------------------------------------------
        intake_payload = {
            "vitals": {
                "spo2": 91.0,
                "temperature": 38.6,
                "respiratory_rate": 26,
                "heart_rate": 96,
                "blood_pressure_systolic": 130,
                "blood_pressure_diastolic": 85
            },
            "symptoms": {
                "cough_severity": "severe",
                "chest_pain": False,
                "breathing_difficulty": True,
                "duration_days": 3
            },
            "patient_notes": "أعاني من سعال شديد مع صعوبة في التنفس ليلاً"
        }

        intake_res = api_client.post(
            "/api/v1/assessments/new",
            json=intake_payload,
            headers={"Authorization": f"Bearer {clinic_tokens['patient']}"}
        )
        assert intake_res.status_code == 201
        intake_data = intake_res.json()

        case_id = intake_data["case_id"]
        assert case_id is not None
        assert intake_data["priority"] in ["critical", "high", "medium"]

        # ----------------------------------------------------------------------
        # STEP 2: Verify ML Model Inference Was Attached to Case
        # ----------------------------------------------------------------------
        from backend.fastapi_service.routers.assessments import _CASES_DB
        case_record = _CASES_DB.get(case_id)
        assert case_record is not None
        assert "ml_inference" in case_record
        ml_data = case_record["ml_inference"]
        assert "predicted_pathology_ar" in ml_data
        assert ml_data["risk_probability"] > 0.40
        assert "encrypted_phi_vault" in case_record  # Law 151 PHI AES-256 Vault

        # ----------------------------------------------------------------------
        # STEP 3: Doctor Queries Clinical Queue
        # ----------------------------------------------------------------------
        queue_res = api_client.get(
            "/api/v1/doctor/cases",
            headers={"Authorization": f"Bearer {clinic_tokens['doctor']}"}
        )
        assert queue_res.status_code == 200
        cases = queue_res.json()
        assert any(c["case_id"] == case_id for c in cases)

        # ----------------------------------------------------------------------
        # STEP 4: Doctor Reviews Case, Signs Off Diagnosis & Prescriptions
        # ----------------------------------------------------------------------
        review_payload = {
            "primary_diagnosis_ar": "التهاب شعبي رئوي بكتيري حاد",
            "clinical_notes": "المريض يحتاج كورس مضاد حيوي وموسعات شعب هوائية ومتابعة الأكسجين",
            "prescriptions": [
                {
                    "drug_name": "Levofloxacin 500mg",
                    "dosage": "500mg",
                    "frequency_ar": "قرص مرة واحدة يومياً بعد الغداء",
                    "duration_days": 7
                },
                {
                    "drug_name": "Salbutamol Inhaler 100mcg",
                    "dosage": "100mcg",
                    "frequency_ar": "بختان عند اللزوم",
                    "duration_days": 14
                }
            ],
            "action": "approve"
        }

        review_res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json=review_payload,
            headers={"Authorization": f"Bearer {clinic_tokens['doctor']}"}
        )
        assert review_res.status_code == 200
        review_data = review_res.json()

        report_ref = review_data["report_reference_id"]
        assert report_ref.startswith("HV-REP-")
        assert review_data["integrity_signature"] is not None

        # ----------------------------------------------------------------------
        # STEP 5: Download Certified Medical Report PDF
        # ----------------------------------------------------------------------
        pdf_res = api_client.get(
            f"/api/v1/reports/{report_ref}/download-pdf",
            headers={"Authorization": f"Bearer {clinic_tokens['patient']}"}
        )
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert f"attachment; filename=\"healthvibe_certified_report_{report_ref}.pdf\"" in pdf_res.headers["content-disposition"]

        downloaded_bytes = pdf_res.content
        assert downloaded_bytes.startswith(b"%PDF-1.4")
        assert b"%%EOF" in downloaded_bytes

        # Verify SHA-256 header matches payload
        expected_sha = hashlib.sha256(downloaded_bytes).hexdigest()
        assert pdf_res.headers["x-sha256-checksum"] == expected_sha

        # ----------------------------------------------------------------------
        # STEP 6: Public Report Verification via QR/Reference ID
        # ----------------------------------------------------------------------
        verify_res = api_client.get(f"/api/v1/reports/verify/{report_ref}")
        assert verify_res.status_code == 200
        verify_data = verify_res.json()

        assert verify_data["is_valid"] is True
        assert verify_data["tamper_check_passed"] is True
        assert verify_data["report_reference_id"] == report_ref
        assert verify_data["attending_doctor_name"] == "د. طارق محمود"
        assert verify_data["license_number"] == "EGY-PULM-7712"
        assert "معتمد وموثق" in verify_data["status_ar"]

    def test_unverified_doctor_blocked_from_signing_off(self, api_client, clinic_tokens):
        """Unverified doctor attempting to review case receives 403 DOCTOR_LICENSE_UNVERIFIED."""
        review_payload = {
            "primary_diagnosis_ar": "تشخيص غير مصرح",
            "clinical_notes": "لا يحق للطبيب غير المعتمد إصدار التقارير",
            "prescriptions": [],
            "action": "approve"
        }

        res = api_client.post(
            "/api/v1/doctor/cases/case-demo-1/review",
            json=review_payload,
            headers={"Authorization": f"Bearer {clinic_tokens['unverified_doctor']}"}
        )

        assert res.status_code == 403
        assert res.json()["detail"]["code"] == "DOCTOR_LICENSE_UNVERIFIED"
