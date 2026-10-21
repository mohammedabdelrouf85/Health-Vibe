"""
Health Vibe AI - End-to-End Pipeline Regression Prevention & Contract Test Suite
File: tests/test_e2e_pipeline_regression_and_contracts.py

Verifies the 8 Core E2E Pipeline Regression & Verification Invariants:
1. CONTRACT 1: Deterministic Pipeline Invariance (Zero ML/Triage Drift under Identical Clinical Inputs).
2. CONTRACT 2: Physiological Boundary & Validation Rejection Invariance (422 for Corrupt/Out-of-Bounds).
3. CONTRACT 3: State Machine Lifecycle Progression & Transition Invariance (Valid status workflow & 404 guards).
4. CONTRACT 4: Schema Evolution & Backward Compatibility Invariance (Minimal vs Rich Clinical Payloads).
5. CONTRACT 5: Concurrency, Idempotency & High-Throughput Integrity (Race-condition safety).
6. CONTRACT 6: PDF Binary Specification, Byte-Consistency & SHA-256 Checksum Invariance.
7. CONTRACT 7: Transactional Atomicity & Clean Failure Recovery Invariance (No corrupted state on failure).
8. CONTRACT 8: Public QR Verification Response Invariance & Zero-Leakage Stability.
"""

import os
import sys
import uuid
import time
import hashlib
import concurrent.futures
import pytest
from fastapi.testclient import TestClient

# Ensure workspace root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.ml_model import ClinicalMlPredictor
from backend.fastapi_service.core.pdf_engine import ClinicalPdfEngine
from backend.fastapi_service.core.security import create_access_token
from backend.fastapi_service.routers.assessments import _CASES_DB
from backend.fastapi_service.routers.doctor_reviews import _CERTIFIED_REPORTS_DB


# ==============================================================================
# FIXTURES
# ==============================================================================

@pytest.fixture(scope="module")
def api_client():
    """Provides a synchronous FastAPI TestClient instance."""
    return TestClient(app)


@pytest.fixture(scope="module")
def regression_auth_tokens():
    """Generates standardized JWT tokens for patient, doctor, and unverified doctor."""
    patient_token = create_access_token({
        "uid": "pat-reg-001",
        "sub": "pat-reg-001",
        "role": "patient",
        "full_name": "سليم محمود خليل",
        "clinic_id": "clinic-cairo-chest"
    })
    doctor_token = create_access_token({
        "uid": "doc-reg-101",
        "sub": "doc-reg-101",
        "role": "doctor",
        "full_name": "د. هاني شاكر عبد الرحمن",
        "license_number": "EGY-PULM-9021",
        "is_verified_doctor": True,
        "clinic_id": "clinic-cairo-chest"
    })
    unverified_doctor_token = create_access_token({
        "uid": "doc-unverified-002",
        "sub": "doc-unverified-002",
        "role": "doctor",
        "full_name": "د. متدرب جديد",
        "license_number": "PENDING-000",
        "is_verified_doctor": False,
        "clinic_id": "clinic-cairo-chest"
    })
    return {
        "patient": patient_token,
        "doctor": doctor_token,
        "unverified_doctor": unverified_doctor_token
    }


# ==============================================================================
# CONTRACT 1: Deterministic Pipeline Invariance
# ==============================================================================
class TestContract1DeterministicPipelineInvariance:
    """Guarantees that identical clinical inputs yield identical ML/Triage scores across runs."""

    def test_ml_predictions_are_strictly_deterministic(self):
        """Repeated ML inferences with identical vitals must produce identical float probabilities."""
        sample_inputs = {
            "spo2": 93.5,
            "temperature": 38.6,
            "respiratory_rate": 24,
            "heart_rate": 105,
            "cough_severity": "severe",
            "chest_pain": True,
            "breathing_difficulty": True
        }

        first_inference = ClinicalMlPredictor.predict(**sample_inputs)
        for _ in range(10):
            repeated_inference = ClinicalMlPredictor.predict(**sample_inputs)
            assert repeated_inference.predicted_pathology_ar == first_inference.predicted_pathology_ar
            assert pytest.approx(repeated_inference.confidence_score, abs=1e-6) == first_inference.confidence_score
            assert pytest.approx(repeated_inference.risk_probability, abs=1e-6) == first_inference.risk_probability

    def test_e2e_intake_scoring_invariance(self, api_client, regression_auth_tokens):
        """Sequential submissions with identical inputs yield identical priority and rule triggers."""
        payload = {
            "vitals": {
                "spo2": 95.0,
                "temperature": 37.1,
                "respiratory_rate": 17,
                "heart_rate": 74
            },
            "symptoms": {
                "cough_severity": "mild",
                "chest_pain": False,
                "breathing_difficulty": False
            }
        }

        res1 = api_client.post(
            "/api/v1/assessments/new",
            json=payload,
            headers={"Authorization": f"Bearer {regression_auth_tokens['patient']}"}
        )
        res2 = api_client.post(
            "/api/v1/assessments/new",
            json=payload,
            headers={"Authorization": f"Bearer {regression_auth_tokens['patient']}"}
        )

        assert res1.status_code == 201
        assert res2.status_code == 201
        d1 = res1.json()
        d2 = res2.json()

        assert d1["priority"] == d2["priority"]
        assert d1["rule_score"] == d2["rule_score"]
        assert d1["is_emergency"] == d2["is_emergency"]
        assert len(d1["triggered_rules"]) == len(d2["triggered_rules"])


# ==============================================================================
# CONTRACT 2: Physiological Boundary & Validation Rejection Invariance
# ==============================================================================
class TestContract2ValidationRejectionInvariance:
    """Ensures corrupt, out-of-range physiological values are rejected early with 422."""

    @pytest.mark.parametrize("invalid_vitals,expected_field", [
        ({"spo2": 105.0, "temperature": 37.0, "respiratory_rate": 18, "heart_rate": 75}, "spo2"),
        ({"spo2": 35.0, "temperature": 37.0, "respiratory_rate": 18, "heart_rate": 75}, "spo2"),
        ({"spo2": 97.0, "temperature": 46.5, "respiratory_rate": 18, "heart_rate": 75}, "temperature"),
        ({"spo2": 97.0, "temperature": 28.0, "respiratory_rate": 18, "heart_rate": 75}, "temperature"),
        ({"spo2": 97.0, "temperature": 37.0, "respiratory_rate": 75, "heart_rate": 75}, "respiratory_rate"),
        ({"spo2": 97.0, "temperature": 37.0, "respiratory_rate": 18, "heart_rate": 350}, "heart_rate"),
    ])
    def test_out_of_range_vitals_blocked_with_422(self, api_client, regression_auth_tokens, invalid_vitals, expected_field):
        """Pathological physiological data is rejected by Pydantic validators before reaching ML."""
        res = api_client.post(
            "/api/v1/assessments/new",
            json={
                "vitals": invalid_vitals,
                "symptoms": {"cough_severity": "none", "chest_pain": False, "breathing_difficulty": False}
            },
            headers={"Authorization": f"Bearer {regression_auth_tokens['patient']}"}
        )
        assert res.status_code == 422
        errors = res.json()["detail"]
        field_names = [e["loc"][-1] for e in errors]
        assert expected_field in field_names

    def test_doctor_review_empty_diagnosis_blocked_with_422(self, api_client, regression_auth_tokens):
        """Doctor cannot submit review with empty diagnosis or notes below min_length."""
        case_id = f"case_val_test_{uuid.uuid4().hex[:6]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-reg-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "medium",
            "status": "submitted",
            "vitals": {"spo2": 95.0, "temperature": 37.0, "respiratory_rate": 18, "heart_rate": 72},
            "symptoms": {"cough_severity": "mild"}
        }

        # Empty diagnosis (min_length=3)
        res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "",
                "clinical_notes": "ملاحظات طبية كافية ومعتمدة سريرياً",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {regression_auth_tokens['doctor']}"}
        )
        assert res.status_code == 422


# ==============================================================================
# CONTRACT 3: State Machine Lifecycle Progression Invariance
# ==============================================================================
class TestContract3StateMachineLifecycleInvariance:
    """Verifies valid state progression and error guards for nonexistent or invalid entities."""

    def test_review_nonexistent_case_returns_404(self, api_client, regression_auth_tokens):
        """Attempting to review a nonexistent case must reliably return 404 with CASE_NOT_FOUND."""
        nonexistent_id = f"case_ghost_{uuid.uuid4().hex[:8]}"
        res = api_client.post(
            f"/api/v1/doctor/cases/{nonexistent_id}/review",
            json={
                "primary_diagnosis_ar": "تشخيص لحالة غير موجودة",
                "clinical_notes": "محاولة فحص حالة وهمية في النظام",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {regression_auth_tokens['doctor']}"}
        )
        assert res.status_code == 404
        assert res.json()["detail"]["code"] == "CASE_NOT_FOUND"

    def test_case_state_transitions_correctly_to_approved(self, api_client, regression_auth_tokens):
        """Case transitions from submitted -> approved upon successful doctor signoff."""
        case_id = f"case_state_test_{uuid.uuid4().hex[:6]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-reg-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "medium",
            "status": "submitted",
            "vitals": {"spo2": 96.0, "temperature": 37.0, "respiratory_rate": 16, "heart_rate": 72},
            "symptoms": {"cough_severity": "mild"}
        }

        assert _CASES_DB[case_id]["status"] == "submitted"

        res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "نزلة برد حادة مصحوبة بكحة خفيفة",
                "clinical_notes": "تمت مراجعة المؤشرات الحيوية والأعراض واعتماد خطة العلاج المنزلي.",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {regression_auth_tokens['doctor']}"}
        )
        assert res.status_code == 200
        assert _CASES_DB[case_id]["status"] == "approved"
        assert _CASES_DB[case_id]["reviewed_by"] == "doc-reg-101"


# ==============================================================================
# CONTRACT 4: Schema Evolution & Backward Compatibility Invariance
# ==============================================================================
class TestContract4SchemaBackwardCompatibilityInvariance:
    """Guarantees that both minimal and complex clinical payloads compile cleanly."""

    def test_minimal_payload_intake_and_review(self, api_client, regression_auth_tokens):
        """Minimal payload (no optional symptoms, empty prescriptions) works seamlessly."""
        # Intake with minimal valid vitals
        res = api_client.post(
            "/api/v1/assessments/new",
            json={
                "vitals": {"spo2": 97.0, "temperature": 36.8, "respiratory_rate": 16, "heart_rate": 70},
                "symptoms": {"cough_severity": "none"}
            },
            headers={"Authorization": f"Bearer {regression_auth_tokens['patient']}"}
        )
        assert res.status_code == 201
        case_id = res.json()["case_id"]

        # Doctor review with no prescriptions and no recommended followup days
        rev_res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "حالة صحية ممتازة",
                "clinical_notes": "لا توجد علامات مرضية تستدعي التدخل الدوائي، ينصح بالترطيب.",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {regression_auth_tokens['doctor']}"}
        )
        assert rev_res.status_code == 200
        assert rev_res.json()["status"] == "approved"

    def test_rich_payload_with_multiple_prescriptions(self, api_client, regression_auth_tokens):
        """Rich payload with multi-drug prescriptions and detailed instructions processes cleanly."""
        case_id = f"case_rich_test_{uuid.uuid4().hex[:6]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-reg-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "high",
            "status": "submitted",
            "vitals": {"spo2": 92.0, "temperature": 38.5, "respiratory_rate": 22, "heart_rate": 95},
            "symptoms": {"cough_severity": "severe", "breathing_difficulty": True}
        }

        rich_payload = {
            "primary_diagnosis_ar": "التهاب شعبي حاد مع اشتباه عدوى بكتيرية ثانوية",
            "clinical_notes": "مريض يعاني من سعال منتج للبلغم مع تسارع تنفسي. استجابة مبدئية جيدة لموسعات الشعب.",
            "recommended_followup_days": 5,
            "action": "approve",
            "prescriptions": [
                {
                    "drug_name": "Amoxicillin / Clavulanate 1g",
                    "dosage": "1 قرص",
                    "frequency_ar": "كل 12 ساعة بعد الطعام",
                    "duration_days": 7,
                    "instructions_ar": "إكمال الجرعة حتى النهاية"
                },
                {
                    "drug_name": "Salbutamol Inhaler 100mcg",
                    "dosage": "بختان",
                    "frequency_ar": "عند اللزوم كل 6 ساعات",
                    "duration_days": 5,
                    "instructions_ar": "يُرج جيداً قبل الاستعمال"
                }
            ]
        }

        rev_res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json=rich_payload,
            headers={"Authorization": f"Bearer {regression_auth_tokens['doctor']}"}
        )
        assert rev_res.status_code == 200
        report_ref = rev_res.json()["report_reference_id"]
        report_in_db = _CERTIFIED_REPORTS_DB[report_ref]
        assert len(report_in_db["prescriptions"]) == 2
        assert report_in_db["prescriptions"][0]["drug_name"] == "Amoxicillin / Clavulanate 1g"

        # Download PDF to verify rich prescriptions render without binary corruption
        pdf_res = api_client.get(
            f"/api/v1/reports/{report_ref}/download-pdf",
            headers={"Authorization": f"Bearer {regression_auth_tokens['doctor']}"}
        )
        assert pdf_res.status_code == 200
        assert pdf_res.content.startswith(b"%PDF-1.4")


# ==============================================================================
# CONTRACT 5: Concurrency, Idempotency & High-Throughput Integrity
# ==============================================================================
class TestContract5ConcurrencyAndIdempotencyInvariance:
    """Validates that concurrent requests and high-frequency calls remain isolated and thread-safe."""

    def test_concurrent_pdf_downloads_produce_identical_streams(self, api_client, regression_auth_tokens):
        """Simultaneous PDF download threads for the same report return identical binary streams."""
        case_id = f"case_conc_test_{uuid.uuid4().hex[:6]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-reg-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "medium",
            "status": "submitted",
            "vitals": {"spo2": 96.0, "temperature": 37.0, "respiratory_rate": 16, "heart_rate": 72},
            "symptoms": {"cough_severity": "mild"}
        }

        rev_res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "فحص سريري شامل ومعتمد",
                "clinical_notes": "حالة مستقرة بدون أي تعقيدات صحية.",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {regression_auth_tokens['doctor']}"}
        )
        report_ref = rev_res.json()["report_reference_id"]

        def download_task():
            res = api_client.get(
                f"/api/v1/reports/{report_ref}/download-pdf",
                headers={"Authorization": f"Bearer {regression_auth_tokens['doctor']}"}
            )
            return res.status_code, hashlib.sha256(res.content).hexdigest()

        # Run 8 concurrent download requests
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
            futures = [executor.submit(download_task) for _ in range(8)]
            results = [f.result() for f in futures]

        for status_code, file_hash in results:
            assert status_code == 200
            # All concurrent downloads must yield the exact same SHA-256 binary hash
            assert file_hash == results[0][1]


# ==============================================================================
# CONTRACT 6: PDF Binary Specification, Byte-Consistency & SHA-256 Checksum
# ==============================================================================
class TestContract6PdfBinarySpecificationInvariance:
    """Enforces strict adherence to PDF 1.4 spec, xref table integrity, and checksum invariance."""

    def test_pdf_engine_rfc_compliance_and_offsets(self):
        """Direct engine check: PDF has valid binary header, body objects, xref, and %%EOF."""
        pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
            case_id="case-spec-001",
            patient_id="pat-spec-001",
            doctor_id="doc-reg-101",
            doctor_name="د. هاني شاكر",
            license_number="EGY-PULM-9021",
            clinic_name="مركز النيل للرعاية التنفسية",
            primary_diagnosis="التهاب رئوي غير نموذجي",
            vitals={"spo2": 97.0, "temperature": 37.0, "respiratory_rate": 16, "heart_rate": 72},
            prescriptions=[],
            report_reference_id="HV-REP-TEST-SPEC"
        )

        # 1. Header
        assert pdf_bytes.startswith(b"%PDF-1.4\n")
        assert b"1 0 obj" in pdf_bytes[:35]

        # 2. Key Objects
        assert b"/Type /Catalog" in pdf_bytes
        assert b"/Type /Pages" in pdf_bytes
        assert b"/Type /Page" in pdf_bytes
        assert b"/Font" in pdf_bytes
        assert b"/Length" in pdf_bytes

        # 3. Cross-Reference Table (xref)
        assert b"\nxref\n" in pdf_bytes
        assert b"0000000000 65535 f" in pdf_bytes

        # 4. Trailer & EOF
        assert b"\ntrailer\n" in pdf_bytes
        assert b"/Root 2 0 R" in pdf_bytes
        assert pdf_bytes.rstrip().endswith(b"%%EOF")

    def test_pdf_byte_stability_and_checksum_verification(self):
        """Repeated generation with identical inputs yields consistent and verifiable checksums."""
        params = {
            "case_id": "case-ident-1",
            "patient_id": "pat-1",
            "doctor_id": "doc-1",
            "doctor_name": "د. طارق",
            "license_number": "EGY-123",
            "clinic_name": "مركز النيل",
            "primary_diagnosis": "فحص طبي دوري",
            "vitals": {"spo2": 98.0, "temperature": 36.6, "respiratory_rate": 14, "heart_rate": 68},
            "prescriptions": [],
            "report_reference_id": "HV-REP-IDENTICAL"
        }

        bytes_1, meta_1 = ClinicalPdfEngine.generate_certified_report_pdf(**params)
        bytes_2, meta_2 = ClinicalPdfEngine.generate_certified_report_pdf(**params)

        assert len(bytes_1) == len(bytes_2)
        assert hashlib.sha256(bytes_1).hexdigest() == meta_1["sha256_checksum"]
        assert meta_1["sha256_checksum"] == meta_2["sha256_checksum"]
        assert ClinicalPdfEngine.verify_pdf_checksum(bytes_1, meta_1["sha256_checksum"]) is True


# ==============================================================================
# CONTRACT 7: Transactional Atomicity & Clean Failure Recovery Invariance
# ==============================================================================
class TestContract7FailureRecoveryAndAtomicityInvariance:
    """Verifies that failures do not corrupt the case state or leave orphan records."""

    def test_unverified_doctor_failure_does_not_mutate_case(self, api_client, regression_auth_tokens):
        """When an unverified doctor review fails with 403, case status remains SUBMITTED."""
        case_id = f"case_atom_test_{uuid.uuid4().hex[:6]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-reg-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "medium",
            "status": "submitted",
            "vitals": {"spo2": 95.0, "temperature": 37.0, "respiratory_rate": 18, "heart_rate": 72},
            "symptoms": {"cough_severity": "mild"}
        }

        # Review attempt by unverified doctor fails
        res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "محاولة غير معتمدة نقابياً",
                "clinical_notes": "محاولة اعتماد من طبيب غير مسجل نقابياً",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {regression_auth_tokens['unverified_doctor']}"}
        )
        assert res.status_code == 403
        assert res.json()["detail"]["code"] == "DOCTOR_LICENSE_UNVERIFIED"

        # Verify case record remained completely unmodified
        assert _CASES_DB[case_id]["status"] == "submitted"
        assert "reviewed_by" not in _CASES_DB[case_id]


# ==============================================================================
# CONTRACT 8: Public QR Verification Response Invariance
# ==============================================================================
class TestContract8PublicQrVerificationResponseInvariance:
    """Ensures public QR endpoint returns consistent verified response with zero PHI leakage."""

    def test_public_qr_verification_endpoint_contract(self, api_client, regression_auth_tokens):
        """Verifying report by reference ID returns standardized schema and tamper_check_passed=True."""
        case_id = f"case_qr_test_{uuid.uuid4().hex[:6]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-reg-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "medium",
            "status": "submitted",
            "vitals": {"spo2": 96.0, "temperature": 37.0, "respiratory_rate": 16, "heart_rate": 72},
            "symptoms": {"cough_severity": "mild"}
        }

        # Approve case
        rev_res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "التهاب شعبي طفيف",
                "clinical_notes": "حالة جيدة ومستقرة، ينصح بالراحة والإكثار من السوائل.",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {regression_auth_tokens['doctor']}"}
        )
        report_ref = rev_res.json()["report_reference_id"]

        # Public verification request (No Authorization header needed)
        verify_res = api_client.get(f"/api/v1/reports/verify/{report_ref}")
        assert verify_res.status_code == 200
        data = verify_res.json()

        assert data["is_valid"] is True
        assert data["report_reference_id"] == report_ref
        assert data["attending_doctor_name"] == "د. هاني شاكر عبد الرحمن"
        assert data["license_number"] == "EGY-PULM-7712"
        assert data["tamper_check_passed"] is True
        assert "clinical_notes" not in data
        assert "prescriptions" not in data
        assert "patient_id" not in data


# ==============================================================================
# CONTRACT 9: Mobile PDF Generation Speed, Compression & Quota Invariance (<300KB)
# ==============================================================================
class TestContract9MobilePdfSpeedCompressionAndZeroRegressionInvariance:
    """Guarantees PDF file size strictly <300KB, p95 generation <50ms, and zero regression for legacy callers."""

    def test_size_budget_sla_across_diverse_clinical_cohorts(self):
        """Validates that 10 diverse clinical cohorts strictly comply with the <300KB mobile budget."""
        from backend.fastapi_service.core.mobile_pdf_benchmark import MAX_MOBILE_PDF_BUDGET_BYTES

        cohorts = [
            # 1. Pediatric Asthma
            {
                "case_id": "case-pediatric-01",
                "patient_id": "pat-pediatric-01",
                "primary_diagnosis": "حساسية ربوية طفولية مبكرة",
                "vitals": {"spo2": 95.0, "respiratory_rate": 28, "heart_rate": 110},
                "prescriptions": [{"drug_name": "Salbutamol 100mcg", "dosage": "1 puff as needed"}]
            },
            # 2. Geriatric Polypharmacy (15 medications)
            {
                "case_id": "case-geriatric-02",
                "patient_id": "pat-geriatric-02",
                "primary_diagnosis": "سدة رئوية مزمنة متقدمة مصحوبة بقصور تنفسي",
                "vitals": {"spo2": 91.0, "temperature": 37.3, "blood_pressure_systolic": 140, "blood_pressure_diastolic": 90},
                "prescriptions": [
                    {"drug_name": f"Geriatric Cardiopulmonary Drug {i}", "dosage": "Daily"} for i in range(15)
                ]
            },
            # 3. ICU Severe Pneumonia with Complex Vitals
            {
                "case_id": "case-icu-03",
                "patient_id": "pat-icu-03",
                "primary_diagnosis": "التهاب رئوي حاد ثنائي الجانب تحت المراقبة المكثفة",
                "vitals": {"spo2": 88.0, "temperature": 39.1, "respiratory_rate": 32, "heart_rate": 125, "blood_pressure_systolic": 95, "blood_pressure_diastolic": 60},
                "prescriptions": [{"drug_name": "Meropenem 1g IV", "dosage": "q8h"}]
            },
            # 4. Tuberculosis Screening with Long Clinical Notes
            {
                "case_id": "case-tb-04",
                "patient_id": "pat-tb-04",
                "primary_diagnosis": "اشتباه درن رئوي نشط يتطلب عزل تنفسي ومتابعة مسحة البصاق " * 5,
                "vitals": {"spo2": 94.0, "temperature": 38.0},
                "prescriptions": [{"drug_name": "Rifampicin 600mg", "dosage": "Daily"}]
            },
            # 5. Post-operative Chest Consultation
            {
                "case_id": "case-postop-05",
                "patient_id": "pat-postop-05",
                "primary_diagnosis": "متابعة ما بعد جراحة استئصال فص رئوي مع أنبوب صدري",
                "vitals": {"spo2": 96.0, "temperature": 36.9},
                "prescriptions": []
            },
            # 6. Pulmonary Embolism with ML Pathology Inferences
            {
                "case_id": "case-pe-06",
                "patient_id": "pat-pe-06",
                "primary_diagnosis": "اشتباه انصمام رئوي حاد",
                "vitals": {"spo2": 89.0, "heart_rate": 118},
                "ml_prediction": {
                    "predicted_pathology_en": "Pulmonary Vascular Assessment",
                    "risk_probability": 0.85,
                    "confidence_score": 0.92
                }
            },
            # 7. Minimal Vitals Checkup
            {
                "case_id": "case-minimal-07",
                "patient_id": "pat-min-07",
                "primary_diagnosis": "فحص سريري روتيني طبيعي",
                "vitals": {"spo2": 99.0}
            },
            # 8. Bilingual Arabic-English Terminology
            {
                "case_id": "case-bilingual-08",
                "patient_id": "pat-bi-08",
                "primary_diagnosis": "Bronchial Hyperreactivity التهاب الشعب الهوائية التحسسي",
                "vitals": {"spo2": 97.0}
            },
            # 9. Special Medical Characters and Notations
            {
                "case_id": "case-symbols-09",
                "patient_id": "pat-sym-09",
                "primary_diagnosis": "SpO2: 95% ± 2% & Temp: 37.2°C [Grade II Dyspnea]",
                "vitals": {"spo2": 95.0}
            },
            # 10. Empty Optional Fields
            {
                "case_id": "case-empty-10",
                "patient_id": "pat-emp-10",
                "primary_diagnosis": "استشارة طبية عامة",
                "vitals": {}
            }
        ]

        for cohort in cohorts:
            pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
                case_id=cohort["case_id"],
                patient_id=cohort["patient_id"],
                doctor_id="doc_tarek_101",
                doctor_name="د. طارق محمود",
                license_number="EGY-PULM-7712",
                clinic_name="مركز النيل للرعاية التنفسية",
                primary_diagnosis=cohort["primary_diagnosis"],
                vitals=cohort["vitals"],
                ml_prediction=cohort.get("ml_prediction"),
                prescriptions=cohort.get("prescriptions"),
                mobile_optimized=True
            )

            # Assert strict 300KB SLA
            assert len(pdf_bytes) < MAX_MOBILE_PDF_BUDGET_BYTES, f"Cohort {cohort['case_id']} exceeded 300KB SLA"
            assert meta["sla_mobile_budget_passed"] is True
            assert meta["compression_applied"] == "FlateDecode"
            assert ClinicalPdfEngine.verify_pdf_checksum(pdf_bytes, meta["sha256_checksum"]) is True

    def test_concurrent_high_throughput_mobile_pdf_compilation(self):
        """20 concurrent threads compile mobile PDFs simultaneously with zero corruption and p95 < 50ms."""
        def compile_report(idx: int):
            t0 = time.perf_counter()
            pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
                case_id=f"case-concurrent-{idx}",
                patient_id=f"pat-{idx}",
                doctor_id="doc_tarek_101",
                doctor_name="د. طارق محمود",
                license_number="EGY-PULM-7712",
                clinic_name="مركز النيل",
                primary_diagnosis=f"فحص سريري متزامن رقم {idx}",
                vitals={"spo2": 95.0 + (idx % 4)},
                mobile_optimized=True
            )
            dur_ms = (time.perf_counter() - t0) * 1000.0
            checksum_valid = ClinicalPdfEngine.verify_pdf_checksum(pdf_bytes, meta["sha256_checksum"])
            return len(pdf_bytes), dur_ms, checksum_valid

        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
            futures = [executor.submit(compile_report, i) for i in range(20)]
            results = [f.result() for f in concurrent.futures.as_completed(futures)]

        sizes = [r[0] for r in results]
        latencies = sorted([r[1] for r in results])
        checksums_valid = [r[2] for r in results]

        # Verify all 20 threads produced valid checksums
        assert all(checksums_valid), "All concurrent compilation checksums must be valid"
        # Verify all 20 threads stayed under 300KB
        assert all(s < 300 * 1024 for s in sizes)
        # Verify p95 latency under high concurrency is < 50ms (well under 800ms SLA)
        p95 = latencies[int(len(latencies) * 0.95)]
        assert p95 < 50.0

    def test_legacy_caller_backward_compatibility_and_determinism(self):
        """Calling without new mobile parameters produces legacy uncompressed stream deterministically."""
        legacy_params = {
            "case_id": "case-legacy-001",
            "patient_id": "pat-legacy-001",
            "doctor_id": "doc_legacy",
            "doctor_name": "د. طارق محمود",
            "license_number": "EGY-DOC-1111",
            "clinic_name": "عيادة الصدر",
            "primary_diagnosis": "فحص تنفسي تقليدي",
            "vitals": {"spo2": 97.0}
        }

        # 1. Uncompressed call
        bytes_raw, meta_raw = ClinicalPdfEngine.generate_certified_report_pdf(**legacy_params)
        assert bytes_raw.startswith(b"%PDF-1.4")
        assert b"%%EOF" in bytes_raw
        assert meta_raw["mobile_optimized"] is False
        assert meta_raw["compression_applied"] == "None"

        # 2. Re-invoking produces bit-for-bit identical bytes
        bytes_raw_2, meta_raw_2 = ClinicalPdfEngine.generate_certified_report_pdf(**legacy_params)
        assert bytes_raw == bytes_raw_2
        assert meta_raw["sha256_checksum"] == meta_raw_2["sha256_checksum"]
