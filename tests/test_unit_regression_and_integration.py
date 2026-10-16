"""
Health Vibe AI - Critical Clinical Logic Regression Prevention & Contract Test Suite
Framework: pytest

Verifies the 7 Core Regression Invariants:
1. CONTRACT 1: Deterministic Zero-False-Negative Triage Invariant (SpO2 < 88% or Chest Pain ALWAYS Critical).
2. CONTRACT 2: Physiological Boundary Integrity Contract (Zero out-of-range clinical values bypass Pydantic).
3. CONTRACT 3: Server-Authoritative RBAC Invariant (Zero-Privilege Escalation for Patients or Unverified Roles).
4. CONTRACT 4: Multi-Tenant Clinic Isolation Contract (Strict Cross-Tenant segregation, 403 CROSS_TENANT_BREACH).
5. CONTRACT 5: Patient Sandbox Isolation Contract (Zero Cross-Patient Data Leakage, 403 PATIENT_SANDBOX_VIOLATION).
6. CONTRACT 6: Cryptographic PHI Vault & AAD Context Binding Contract (Tamper resistance & Zero-PHI in logs).
7. CONTRACT 7: Longitudinal SpO2 Trajectory & Delta Contract (Deterministic delta and trajectory classification).
"""

import sys
import os
import time
import asyncio
import pytest
from pydantic import ValidationError
from fastapi import HTTPException

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from backend.fastapi_service.core.triage_engine import TriageEngine
from backend.fastapi_service.schemas.assessments import (
    VitalSignsInput,
    SymptomsInput,
    AssessmentSubmissionRequest,
    PriorityLevel
)
from backend.fastapi_service.schemas.auth import (
    UserRole,
    UserProfileResponse
)
from backend.fastapi_service.core.security import (
    create_access_token,
    decode_access_token,
    require_roles,
    verify_clinic_tenant_access,
    verify_patient_sandbox
)
from backend.fastapi_service.core.crypto_vault import (
    encrypt_phi,
    decrypt_phi,
    redact_sensitive_identifiers,
    has_unredacted_phi
)


# =============================================================================
# FIXTURES
# =============================================================================

@pytest.fixture
def cairo_doctor():
    return UserProfileResponse(
        uid="doc_cairo_101",
        email="doctor.cairo@nilechest.com",
        full_name="د. طارق محمود",
        role=UserRole.DOCTOR,
        clinic_id="clinic-cairo-chest",
        is_verified_doctor=True,
        email_verified=True
    )

@pytest.fixture
def alexandria_doctor():
    return UserProfileResponse(
        uid="doc_alex_202",
        email="doctor.alex@pulmo.com",
        full_name="د. سارة عادل",
        role=UserRole.DOCTOR,
        clinic_id="clinic-alexandria",
        is_verified_doctor=True,
        email_verified=True
    )

@pytest.fixture
def cairo_patient():
    return UserProfileResponse(
        uid="pat_cairo_901",
        email="ahmed.cairo@example.com",
        full_name="أحمد محمود سالم",
        role=UserRole.PATIENT,
        clinic_id="clinic-cairo-chest",
        is_verified_doctor=False,
        email_verified=True
    )

@pytest.fixture
def alexandria_patient():
    return UserProfileResponse(
        uid="pat_alex_902",
        email="mona.alex@example.com",
        full_name="منى مصطفى",
        role=UserRole.PATIENT,
        clinic_id="clinic-alexandria",
        is_verified_doctor=False,
        email_verified=True
    )

@pytest.fixture
def cairo_admin():
    return UserProfileResponse(
        uid="admin_cairo_001",
        email="admin.cairo@nilechest.com",
        full_name="أ. مروان خالد",
        role=UserRole.CLINIC_ADMIN,
        clinic_id="clinic-cairo-chest",
        is_verified_doctor=False,
        email_verified=True
    )

@pytest.fixture
def super_admin():
    return UserProfileResponse(
        uid="super_999",
        email="root@healthvibe.ai",
        full_name="المشرف العام للرعاية السريرية",
        role=UserRole.SUPER_ADMIN,
        clinic_id=None,
        is_verified_doctor=False,
        email_verified=True
    )


# =============================================================================
# REGRESSION CONTRACT 1: Deterministic Zero-False-Negative Triage Invariant
# =============================================================================

class TestRegressionContract1ZeroFalseNegativeTriage:
    """
    CRITICAL INVARIANT:
    No patient presenting with severe hypoxemia (SpO2 < 88.0%) OR acute chest pain
    can EVER be stratified into HIGH, MEDIUM, or LOW priority.
    Must strictly evaluate to CRITICAL with emergency ambulance (123) instructions.
    """

    @pytest.mark.parametrize("critical_spo2", [50.0, 60.0, 72.5, 80.0, 85.0, 87.0, 87.9])
    def test_hypoxemia_below_88_never_downgraded(self, critical_spo2):
        # Even with mild/absent symptoms, SpO2 < 88% MUST be CRITICAL
        vitals = VitalSignsInput(spo2=critical_spo2)
        symptoms = SymptomsInput(cough_severity="mild", chest_pain=False, breathing_difficulty=False)

        res = TriageEngine.calculate_triage_score(vitals, symptoms)

        assert res.priority == PriorityLevel.CRITICAL, f"Regression! SpO2 {critical_spo2}% was downgraded to {res.priority}"
        assert res.is_emergency is True
        assert res.score >= 50
        assert any(r.rule_id == "R-O2-CRITICAL" for r in res.triggered_rules)
        assert "123" in res.emergency_instructions_ar  # Egyptian Emergency Ambulance

    @pytest.mark.parametrize("normal_spo2", [95.0, 97.0, 99.0, 100.0])
    def test_chest_pain_with_normal_spo2_always_critical(self, normal_spo2):
        # Even with perfect 100% SpO2, acute chest pain MUST trigger CRITICAL for coronary rule-out
        vitals = VitalSignsInput(spo2=normal_spo2)
        symptoms = SymptomsInput(chest_pain=True)

        res = TriageEngine.calculate_triage_score(vitals, symptoms)

        assert res.priority == PriorityLevel.CRITICAL
        assert res.is_emergency is True
        assert any(r.rule_id == "R-CHEST-PAIN" for r in res.triggered_rules)
        assert "المتلازمة الإكليلية" in res.emergency_instructions_ar

    @pytest.mark.parametrize("bradypnea_rr", [8, 9])
    def test_bradypnea_severe_respiratory_depression_is_emergency(self, bradypnea_rr):
        # Respiratory depression < 10 breaths/min is an immediate emergency
        vitals = VitalSignsInput(spo2=96.0, respiratory_rate=bradypnea_rr)
        symptoms = SymptomsInput()

        res = TriageEngine.calculate_triage_score(vitals, symptoms)

        assert res.priority == PriorityLevel.CRITICAL
        assert res.is_emergency is True
        assert any(r.rule_id == "R-BRADYPNEA" for r in res.triggered_rules)

    def test_deterministic_priority_banding_invariants(self):
        # Score >= 50 -> CRITICAL
        res_crit = TriageEngine.calculate_triage_score(VitalSignsInput(spo2=86.0), SymptomsInput())
        assert res_crit.priority == PriorityLevel.CRITICAL

        # 30 <= Score < 50 -> HIGH (SpO2 90% = 30 pts)
        res_high = TriageEngine.calculate_triage_score(VitalSignsInput(spo2=90.0), SymptomsInput())
        assert res_high.priority == PriorityLevel.HIGH
        assert res_high.score == 30

        # 15 <= Score < 30 -> MEDIUM (SpO2 93% = 15 pts)
        res_med = TriageEngine.calculate_triage_score(VitalSignsInput(spo2=93.0), SymptomsInput())
        assert res_med.priority == PriorityLevel.MEDIUM
        assert res_med.score == 15

        # Score < 15 -> LOW (SpO2 98% = 0 pts)
        res_low = TriageEngine.calculate_triage_score(VitalSignsInput(spo2=98.0), SymptomsInput())
        assert res_low.priority == PriorityLevel.LOW
        assert res_low.score == 0


# =============================================================================
# REGRESSION CONTRACT 2: Physiological Boundary Integrity Contract
# =============================================================================

class TestRegressionContract2PhysiologicalBoundaries:
    """
    CRITICAL INVARIANT:
    Zero out-of-range clinical values can bypass Pydantic input models.
    Prevents corrupt or malicious data from reaching triage and clinical models.
    """

    @pytest.mark.parametrize("invalid_spo2", [49.99, -5.0, 100.01, 120.0, 999.0])
    def test_spo2_bounds_50_to_100_strictly_enforced(self, invalid_spo2):
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=invalid_spo2)

    @pytest.mark.parametrize("invalid_temp", [33.99, 10.0, 43.01, 50.0])
    def test_temperature_bounds_34_to_43_strictly_enforced(self, invalid_temp):
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, temperature=invalid_temp)

    @pytest.mark.parametrize("invalid_rr", [7, 0, -1, 61, 120])
    def test_respiratory_rate_bounds_8_to_60_strictly_enforced(self, invalid_rr):
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, respiratory_rate=invalid_rr)

    @pytest.mark.parametrize("invalid_hr", [29, 0, -10, 221, 350])
    def test_heart_rate_bounds_30_to_220_strictly_enforced(self, invalid_hr):
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, heart_rate=invalid_hr)

    @pytest.mark.parametrize("sys_val, dia_val", [
        (59, 80),   # Systolic below 60
        (261, 80),  # Systolic above 260
        (120, 39),  # Diastolic below 40
        (120, 161)  # Diastolic above 160
    ])
    def test_blood_pressure_physiological_ranges(self, sys_val, dia_val):
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, blood_pressure_systolic=sys_val, blood_pressure_diastolic=dia_val)

    def test_patient_notes_length_guardrail_prevents_dos(self):
        # 1000 chars is max allowed
        valid_notes = "A" * 1000
        req = AssessmentSubmissionRequest(vitals=VitalSignsInput(spo2=95.0), patient_notes=valid_notes)
        assert len(req.patient_notes) == 1000

        # 1001 chars must fail validation
        with pytest.raises(ValidationError):
            AssessmentSubmissionRequest(vitals=VitalSignsInput(spo2=95.0), patient_notes="A" * 1001)

    def test_type_coercion_rejection_for_non_numeric(self):
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2="severe_hypoxemia")  # Non-float string


# =============================================================================
# REGRESSION CONTRACT 3: Server-Authoritative RBAC Invariant
# =============================================================================

class TestRegressionContract3ServerAuthoritativeRBAC:
    """
    CRITICAL INVARIANT:
    Role checks are server-authoritative and non-bypassable.
    Patients and unprivileged roles can NEVER perform physician actions.
    """

    def test_patient_strictly_forbidden_from_doctor_workspace(self, cairo_patient):
        doctor_guard = require_roles(UserRole.DOCTOR)
        with pytest.raises(HTTPException) as exc_info:
            asyncio.run(doctor_guard(current_user=cairo_patient))

        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "FORBIDDEN_ROLE"

    def test_clinic_admin_forbidden_from_clinical_signoff(self, cairo_admin):
        # Admins cannot perform physician diagnosis review
        doctor_guard = require_roles(UserRole.DOCTOR)
        with pytest.raises(HTTPException) as exc_info:
            asyncio.run(doctor_guard(current_user=cairo_admin))

        assert exc_info.value.status_code == 403

    def test_doctor_permitted_in_doctor_workspace(self, cairo_doctor):
        doctor_guard = require_roles(UserRole.DOCTOR)
        user = asyncio.run(doctor_guard(current_user=cairo_doctor))
        assert user.role == UserRole.DOCTOR

    def test_super_admin_elevation_control(self, super_admin):
        admin_guard = require_roles(UserRole.SUPER_ADMIN)
        user = asyncio.run(admin_guard(current_user=super_admin))
        assert user.role == UserRole.SUPER_ADMIN


# =============================================================================
# REGRESSION CONTRACT 4: Multi-Tenant Clinic Isolation Contract
# =============================================================================

class TestRegressionContract4MultiTenantClinicIsolation:
    """
    CRITICAL INVARIANT:
    Physicians and administrators are strictly confined to their clinic boundary.
    Cross-clinic data leakage is impossible (Egyptian Law 151/2020).
    """

    def test_cairo_doctor_cannot_read_alexandria_clinic_data(self, cairo_doctor):
        # Cairo doctor accessing Alexandria clinic -> Strictly 403
        with pytest.raises(HTTPException) as exc_info:
            verify_clinic_tenant_access(cairo_doctor, "clinic-alexandria")

        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "CROSS_TENANT_BREACH"

    def test_alexandria_doctor_cannot_read_cairo_clinic_data(self, alexandria_doctor):
        # Alexandria doctor accessing Cairo clinic -> Strictly 403
        with pytest.raises(HTTPException) as exc_info:
            verify_clinic_tenant_access(alexandria_doctor, "clinic-cairo-chest")

        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "CROSS_TENANT_BREACH"

    def test_cairo_admin_cannot_access_alexandria_clinic(self, cairo_admin):
        with pytest.raises(HTTPException) as exc_info:
            verify_clinic_tenant_access(cairo_admin, "clinic-alexandria")
        assert exc_info.value.status_code == 403

    def test_super_admin_has_federated_cross_clinic_oversight(self, super_admin):
        assert verify_clinic_tenant_access(super_admin, "clinic-cairo-chest") is True
        assert verify_clinic_tenant_access(super_admin, "clinic-alexandria") is True
        assert verify_clinic_tenant_access(super_admin, "clinic-aswan-pulmonary") is True


# =============================================================================
# REGRESSION CONTRACT 5: Patient Sandbox Isolation Contract
# =============================================================================

class TestRegressionContract5PatientSandboxIsolation:
    """
    CRITICAL INVARIANT:
    Patient A can NEVER access Patient B's medical records under any circumstances.
    """

    def test_patient_self_access_allowed(self, cairo_patient):
        assert verify_patient_sandbox(cairo_patient, "pat_cairo_901") is True

    def test_cross_patient_leak_strictly_blocked(self, cairo_patient):
        with pytest.raises(HTTPException) as exc_info:
            verify_patient_sandbox(cairo_patient, "pat_alex_902")

        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "PATIENT_SANDBOX_VIOLATION"

    def test_doctor_in_same_clinic_shares_patient_access(self, cairo_doctor):
        # Cairo doctor accessing Cairo patient -> Allowed
        assert verify_patient_sandbox(cairo_doctor, "pat_cairo_901", case_clinic_id="clinic-cairo-chest") is True

    def test_doctor_in_different_clinic_blocked_from_patient(self, cairo_doctor):
        # Cairo doctor accessing Alexandria patient -> Blocked with 403 CROSS_TENANT_BREACH
        with pytest.raises(HTTPException) as exc_info:
            verify_patient_sandbox(cairo_doctor, "pat_alex_902", case_clinic_id="clinic-alexandria")

        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "CROSS_TENANT_BREACH"


# =============================================================================
# REGRESSION CONTRACT 6: Cryptographic PHI Vault & AAD Integrity Contract
# =============================================================================

class TestRegressionContract6CryptographicVaultAndZeroPHI:
    """
    CRITICAL INVARIANT:
    Clinical PHI is ALWAYS encrypted with AES-256-GCM.
    Zero plaintext national IDs or phone numbers can leak into logs.
    """

    def test_clinical_phi_always_encrypted_with_aes_256_gcm(self):
        payload = {
            "patient_national_id": "29810150101234",
            "contact_phone": "01012345678",
            "diagnosis": "Severe Hypoxemic Pneumonia"
        }
        envelope = encrypt_phi(payload, associated_data="case_inv_999")

        assert envelope["status"] == "ENCRYPTED"
        assert envelope["algorithm"] == "AES-256-GCM"
        assert "29810150101234" not in envelope["ciphertext"]
        assert "01012345678" not in envelope["ciphertext"]
        assert "Pneumonia" not in envelope["ciphertext"]

        # Successful roundtrip authenticated decryption
        decrypted = decrypt_phi(envelope, associated_data="case_inv_999")
        assert decrypted == payload

    def test_transplanted_ciphertext_fails_decryption(self):
        payload = {"record": "Patient A diagnosis"}
        envelope = encrypt_phi(payload, associated_data="case_patient_A")

        # Attempting to transplant to case_patient_B
        with pytest.raises(ValueError) as exc_info:
            decrypt_phi(envelope, associated_data="case_patient_B")
        assert "associated data mismatch" in str(exc_info.value).lower()

    def test_zero_phi_redaction_guarantee(self):
        log_sample = (
            "Auditing visit for ID: 29810150101234, Tel: 01012345678, "
            "Email: doc.tarek@nilechest.com with positive chest X-Ray."
        )
        redacted = redact_sensitive_identifiers(log_sample)

        assert "29810150101234" not in redacted
        assert "01012345678" not in redacted
        assert "doc.tarek@nilechest.com" not in redacted
        assert has_unredacted_phi(log_sample) is True
        assert has_unredacted_phi(redacted) is False


# =============================================================================
# REGRESSION CONTRACT 7: Longitudinal SpO2 Trajectory & Delta Contract
# =============================================================================

class TestRegressionContract7LongitudinalSpO2Trajectory:
    """
    CRITICAL INVARIANT:
    Sequential assessments calculate exact delta and trajectory without drift.
    """

    @pytest.mark.parametrize("curr, prev, exp_delta, exp_trend", [
        (96.0, 93.0, 3.0, "تحسن ملحوظ في تشبع الأكسجين"),
        (92.0, 95.0, -3.0, "تراجع سريري يستلزم التدخل العاجل"),
        (94.0, 94.5, -0.5, "استقرار نسبي في نسبة الأكسجين"),
        (98.0, 98.0, 0.0, "استقرار نسبي في نسبة الأكسجين"),
        (95.0, None, None, "التقييم الأول المسجل للمريض")
    ])
    def test_longitudinal_trajectory_classification(self, curr, prev, exp_delta, exp_trend):
        delta, trend = TriageEngine.calculate_spo2_trend(curr, prev)
        assert delta == exp_delta
        assert trend == exp_trend


if __name__ == "__main__":
    import sys
    sys.exit(pytest.main(["-v", __file__]))
