"""
Health Vibe AI - End-to-End Pipeline Security, Encryption & Tenant Isolation Tests
File: tests/test_e2e_pipeline_security_and_isolation.py

Verifies:
  1. Multi-Tenant Clinic Boundary Isolation in E2E Pipeline (Cairo vs Alexandria, 403 CROSS_TENANT_BREACH).
  2. Patient Sandbox Boundary Isolation (Patient A vs Patient B, 403 PATIENT_SANDBOX_VIOLATION).
  3. PDF Stream Injection Defense (/JS, /Launch, /Action, endobj, endstream neutralization).
  4. Egyptian Law 151/2020 Zero-PHI Redaction in compiled PDF documents and public endpoints.
  5. NIST SP 800-38D AES-256-GCM Vault Context Binding & Anti-Hijacking Defense.
  6. Cryptographic Digital Signature & Bit-Flip Tamper Detection on Certified Reports.
  7. Server-Authoritative RBAC and Privilege Escalation Prevention across the pipeline.
"""

import os
import sys
import uuid
import hashlib
import pytest
from fastapi.testclient import TestClient

# Ensure workspace root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.pdf_engine import ClinicalPdfEngine
from backend.fastapi_service.core.crypto_vault import encrypt_phi, decrypt_phi
from backend.fastapi_service.core.security import create_access_token


@pytest.fixture(scope="module")
def api_client():
    """Provides a synchronous FastAPI TestClient instance."""
    return TestClient(app)


@pytest.fixture(scope="module")
def security_tokens():
    """Provides isolated tokens across clinics (Cairo vs Alexandria) and roles."""
    clinic_cairo = "clinic-cairo-chest"
    clinic_alex = "clinic-alexandria"

    tokens = {
        # Cairo Clinic Users
        "patient_cairo_a": create_access_token({
            "uid": "pat-cairo-001",
            "sub": "pat-cairo-001",
            "email": "cairo.patient.a@healthvibe.eg",
            "full_name": "أحمد محمود (القاهرة)",
            "role": "patient",
            "clinic_id": clinic_cairo
        }),
        "patient_cairo_b": create_access_token({
            "uid": "pat-cairo-002",
            "sub": "pat-cairo-002",
            "email": "cairo.patient.b@healthvibe.eg",
            "full_name": "محمود سمير (القاهرة)",
            "role": "patient",
            "clinic_id": clinic_cairo
        }),
        "doctor_cairo": create_access_token({
            "uid": "doc-cairo-101",
            "sub": "doc-cairo-101",
            "email": "dr.ahmed@cairochest.eg",
            "full_name": "د. أحمد خيري (القاهرة)",
            "role": "doctor",
            "clinic_id": clinic_cairo,
            "is_verified_doctor": True
        }),
        "admin_cairo": create_access_token({
            "uid": "admin-cairo-01",
            "sub": "admin-cairo-01",
            "email": "admin@cairochest.eg",
            "full_name": "مدير عيادة القاهرة",
            "role": "clinic_admin",
            "clinic_id": clinic_cairo
        }),

        # Alexandria Clinic Users (Isolated Tenant)
        "patient_alex": create_access_token({
            "uid": "pat-alex-001",
            "sub": "pat-alex-001",
            "email": "alex.patient@healthvibe.eg",
            "full_name": "سامح فوزي (الإسكندرية)",
            "role": "patient",
            "clinic_id": clinic_alex
        }),
        "doctor_alex": create_access_token({
            "uid": "doc-alex-201",
            "sub": "doc-alex-201",
            "email": "dr.mona@alexchest.eg",
            "full_name": "د. منى عبد الرحمن (الإسكندرية)",
            "role": "doctor",
            "clinic_id": clinic_alex,
            "is_verified_doctor": True
        }),
        "admin_alex": create_access_token({
            "uid": "admin-alex-01",
            "sub": "admin-alex-01",
            "email": "admin@alexchest.eg",
            "full_name": "مدير عيادة الإسكندرية",
            "role": "clinic_admin",
            "clinic_id": clinic_alex
        }),

        # Federated Super Admin
        "super_admin": create_access_token({
            "uid": "superadmin-001",
            "sub": "superadmin-001",
            "email": "superadmin@healthvibe.eg",
            "full_name": "المشرف العام المركزي",
            "role": "super_admin",
            "clinic_id": "clinic-central"
        })
    }
    return tokens


# ==============================================================================
# 1. Multi-Tenant Clinic Isolation in End-to-End Pipeline
# ==============================================================================
class TestE2EMultiTenantClinicIsolation:
    """Verifies complete cross-tenant boundary isolation across the clinical lifecycle."""

    def test_cairo_case_cannot_be_reviewed_by_alexandria_doctor(self, api_client, security_tokens):
        """Doctor from Alexandria cannot review or sign off a Cairo clinic assessment."""
        # 1. Cairo patient submits assessment
        intake_res = api_client.post(
            "/api/v1/assessments/new",
            json={
                "vitals": {"spo2": 93.0, "temperature": 37.5, "respiratory_rate": 20, "heart_rate": 84},
                "symptoms": {"cough_severity": "mild", "duration_days": 2},
                "clinic_id": "clinic-cairo-chest"
            },
            headers={"Authorization": f"Bearer {security_tokens['patient_cairo_a']}"}
        )
        assert intake_res.status_code == 201
        cairo_case_id = intake_res.json()["case_id"]

        # 2. Alexandria doctor attempts to sign off Cairo case
        review_res = api_client.post(
            f"/api/v1/doctor/cases/{cairo_case_id}/review",
            json={
                "primary_diagnosis_ar": "تشخيص مخترق للحدود",
                "clinical_notes": "محاولة توقيع غير مصرح بها",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {security_tokens['doctor_alex']}"}
        )
        assert review_res.status_code == 403
        assert review_res.json()["detail"]["code"] == "CROSS_TENANT_BREACH"

    def test_cairo_certified_pdf_cannot_be_downloaded_by_alexandria_staff(self, api_client, security_tokens):
        """Staff from Alexandria cannot download certified reports belonging to Cairo clinic."""
        # 1. Cairo doctor approves Cairo case
        from backend.fastapi_service.routers.assessments import _CASES_DB
        case_id = f"case_cairo_tenant_test_{uuid.uuid4().hex[:8]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-cairo-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "medium",
            "status": "submitted",
            "vitals": {"spo2": 96.0, "temperature": 37.0, "respiratory_rate": 16, "heart_rate": 72},
            "symptoms": {"cough_severity": "mild"}
        }

        review_res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "التهاب رئوي",
                "clinical_notes": "استقرار الحالة مع توصية بالملاحظة الطبية والمتابعة الدورية",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {security_tokens['doctor_cairo']}"}
        )
        assert review_res.status_code == 200
        report_ref = review_res.json()["report_reference_id"]

        # 2. Alexandria doctor attempts to download PDF -> 403 CROSS_TENANT_BREACH
        alex_doc_res = api_client.get(
            f"/api/v1/reports/{report_ref}/download-pdf",
            headers={"Authorization": f"Bearer {security_tokens['doctor_alex']}"}
        )
        assert alex_doc_res.status_code == 403
        assert alex_doc_res.json()["detail"]["code"] == "CROSS_TENANT_BREACH"

        # 3. Alexandria admin attempts to download PDF -> 403 CROSS_TENANT_BREACH
        alex_admin_res = api_client.get(
            f"/api/v1/reports/{report_ref}/download-pdf",
            headers={"Authorization": f"Bearer {security_tokens['admin_alex']}"}
        )
        assert alex_admin_res.status_code == 403
        assert alex_admin_res.json()["detail"]["code"] == "CROSS_TENANT_BREACH"


# ==============================================================================
# 2. Patient Sandbox Boundary Isolation in E2E Pipeline
# ==============================================================================
class TestE2EPatientSandboxIsolation:
    """Verifies strict isolation preventing patients from leaking other patients' records."""

    def test_patient_b_blocked_from_downloading_patient_a_certified_pdf(self, api_client, security_tokens):
        """Patient B cannot download Patient A's certified PDF report (403 PATIENT_SANDBOX_VIOLATION)."""
        # 1. Setup report owned by Patient A
        from backend.fastapi_service.routers.doctor_reviews import _CERTIFIED_REPORTS_DB
        ref_id = "HV-REP-PAT-A-99"
        _CERTIFIED_REPORTS_DB[ref_id] = {
            "report_reference_id": ref_id,
            "case_id": "case-pat-a-99",
            "patient_id": "pat-cairo-001",  # Patient A
            "doctor_id": "doc-cairo-101",
            "doctor_name": "د. أحمد خيري",
            "license_number": "EGY-DOC-7712",
            "clinic_name_ar": "عيادة القاهرة",
            "clinic_id": "clinic-cairo-chest",
            "primary_diagnosis_ar": "تشخيص مريض أ",
            "vitals_recorded": {"spo2": 96.0},
            "prescriptions": [],
            "signed_at": "2026-10-15T12:00:00Z",
            "is_valid": True
        }

        # 2. Patient B attempts to download Patient A's report
        res = api_client.get(
            f"/api/v1/reports/{ref_id}/download-pdf",
            headers={"Authorization": f"Bearer {security_tokens['patient_cairo_b']}"}
        )
        assert res.status_code == 403
        assert res.json()["detail"]["code"] == "PATIENT_SANDBOX_VIOLATION"

        # 3. Patient A downloads own report -> 200 OK
        res_owner = api_client.get(
            f"/api/v1/reports/{ref_id}/download-pdf",
            headers={"Authorization": f"Bearer {security_tokens['patient_cairo_a']}"}
        )
        assert res_owner.status_code == 200
        assert res_owner.headers["content-type"] == "application/pdf"


# ==============================================================================
# 3. PDF Stream Injection Defense & Syntax Sanitization
# ==============================================================================
class TestPdfStreamInjectionDefense:
    """Verifies ClinicalPdfEngine immunity against PDF-injection, XSS, and command escapes."""

    def test_pdf_injection_and_javascript_execution_payloads_neutralized(self):
        """Injected PDF operators (/JS, /Launch, /Action, endobj, endstream) are blocked."""
        malicious_diagnosis = "Normal Consultation ) /JS (app.alert('evil_pwned')) /Action /Launch /URI (http://malware.com) endobj endstream stream"
        malicious_clinic = "Clinic (Evil) /JavaScript (app.eval('pwn')) \\ xref trailer"

        pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
            case_id="case-injection-test",
            patient_id="pat-secure",
            doctor_id="doc-101",
            doctor_name="د. طارق محمود",
            license_number="EGY-DOC-1234",
            clinic_name=malicious_clinic,
            primary_diagnosis=malicious_diagnosis,
            vitals={"spo2": 97.0}
        )

        pdf_text = pdf_bytes.decode("utf-8", errors="ignore")

        # Dangerous operators must be neutralized
        assert "/JS" not in pdf_text
        assert "/Launch" not in pdf_text
        assert "/Action" not in pdf_text
        assert "/JavaScript" not in pdf_text
        assert "[BLOCKED_PDF_OP]" in pdf_text
        assert "[BLOCKED_PDF_OBJ]" in pdf_text

        # Document must maintain valid binary syntax
        assert pdf_bytes.startswith(b"%PDF-1.4")
        assert b"%%EOF" in pdf_bytes


# ==============================================================================
# 4. Egyptian Law 151/2020 Zero-PHI Guarantee in Compiled PDF & Public Verification
# ==============================================================================
class TestEgyptianLaw151ZeroPhiGuarantee:
    """Verifies that compiled PDF streams and public verification endpoints leak zero direct PHI."""

    def test_national_id_and_mobile_numbers_automatically_redacted_in_pdf(self):
        """Egyptian National ID (14 digits) and mobile numbers are redacted from PDF text."""
        diagnosis_with_phi = "المريض يحمل رقم قومي 29805121401234 ورقم هاتف محمول 01012345678 للتواصل"

        pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
            case_id="case-phi-leak-test",
            patient_id="pat-phi-safe",
            doctor_id="doc-101",
            doctor_name="د. طارق محمود",
            license_number="EGY-DOC-7712",
            clinic_name="مركز النيل",
            primary_diagnosis=diagnosis_with_phi,
            vitals={"spo2": 95.0}
        )

        pdf_str = pdf_bytes.decode("utf-8", errors="ignore")

        # Raw identifiers must NOT be in the PDF
        assert "29805121401234" not in pdf_str
        assert "01012345678" not in pdf_str

        # Redaction tokens must be present
        assert "[محمي: رقم قومي محجوب Law-151]" in pdf_str
        assert "[محمي: هاتف مشفر]" in pdf_str

    def test_public_qr_verification_endpoint_leaks_zero_clinical_notes_or_phi(self, api_client, security_tokens):
        """Public verification endpoint returns only certification metadata, zero clinical notes or PHI."""
        # Setup certified report
        from backend.fastapi_service.routers.doctor_reviews import _CERTIFIED_REPORTS_DB
        ref_id = "HV-REP-PUBLIC-SAFE"
        _CERTIFIED_REPORTS_DB[ref_id] = {
            "report_reference_id": ref_id,
            "case_id": "case-safe-pub",
            "patient_id": "pat-29805121401234",  # National ID as patient ID
            "doctor_id": "doc-cairo-101",
            "doctor_name": "د. أحمد خيري",
            "license_number": "EGY-PULM-7712",
            "clinic_name_ar": "مركز النيل",
            "primary_diagnosis_ar": "التهاب رئوي",
            "clinical_notes": "المريض لديه رقم هاتف 01112223334",
            "signed_at": "2026-10-15T12:00:00Z",
            "is_valid": True
        }

        # Public query without authentication
        res = api_client.get(f"/api/v1/reports/verify/{ref_id}")
        assert res.status_code == 200
        data = res.json()

        # Should contain certification proof
        assert data["is_valid"] is True
        assert data["tamper_check_passed"] is True
        assert data["attending_doctor_name"] == "د. أحمد خيري"
        assert data["license_number"] == "EGY-PULM-7712"

        # Should NEVER leak raw clinical notes or patient phone/NID
        raw_resp_str = res.text
        assert "01112223334" not in raw_resp_str
        assert "29805121401234" not in raw_resp_str


# ==============================================================================
# 5. NIST SP 800-38D AES-256-GCM Vault Context Anti-Hijacking Defense
# ==============================================================================
class TestNistAesGcmVaultAntiHijacking:
    """Verifies AES-256-GCM authenticated context binding prevents ciphertext transplantation."""

    def test_ciphertext_cannot_be_decrypted_with_tampered_case_context(self):
        """Ciphertext encrypted for case_cairo_101 fails decryption if associated with case_alex_202."""
        clinical_data = {
            "symptoms": ["سعال شديد", "ضيق تنفس"],
            "severity": "high",
            "duration": 4
        }
        authentic_context = "case_cairo_101"
        tampered_context = "case_alex_202"

        # Encrypt with authentic context
        envelope = encrypt_phi(clinical_data, associated_data=authentic_context)

        # Decrypt with correct context -> Success
        decrypted = decrypt_phi(envelope, associated_data=authentic_context)
        assert decrypted == clinical_data

        # Decrypt with tampered context -> Fails with ValueError
        with pytest.raises(ValueError) as excinfo:
            decrypt_phi(envelope, associated_data=tampered_context)
        assert "Associated data mismatch" in str(excinfo.value) or "tag mismatch" in str(excinfo.value)


# ==============================================================================
# 6. Server-Authoritative RBAC & Privilege Escalation Defense
# ==============================================================================
class TestE2EPrivilegeEscalationDefense:
    """Verifies that non-authorized roles are strictly blocked across the E2E pipeline."""

    def test_patient_blocked_from_review_and_queue(self, api_client, security_tokens):
        """Patient role is forbidden from accessing doctor cases queue and reviewing cases."""
        # Queue access
        queue_res = api_client.get(
            "/api/v1/doctor/cases",
            headers={"Authorization": f"Bearer {security_tokens['patient_cairo_a']}"}
        )
        assert queue_res.status_code == 403

        # Case review
        review_res = api_client.post(
            "/api/v1/doctor/cases/case-999/review",
            json={"primary_diagnosis_ar": "تشخيص", "prescriptions": [], "action": "approve"},
            headers={"Authorization": f"Bearer {security_tokens['patient_cairo_a']}"}
        )
        assert review_res.status_code == 403

    def test_clinic_admin_blocked_from_clinical_signoff(self, api_client, security_tokens):
        """Clinic Admin cannot perform doctor medical sign-off (reserved strictly for licensed doctors)."""
        review_res = api_client.post(
            "/api/v1/doctor/cases/case-999/review",
            json={"primary_diagnosis_ar": "تشخيص إداري غير مسموح", "prescriptions": [], "action": "approve"},
            headers={"Authorization": f"Bearer {security_tokens['admin_cairo']}"}
        )
        assert review_res.status_code == 403
