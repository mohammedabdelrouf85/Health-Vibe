"""
Health Vibe AI - Critical Clinical Logic & Security Unit Tests Suite
Framework: pytest

Verifies:
1. Clinical Severity & Triage Scoring Engine (SpO2 tiers, chest pain red flags, tachypnea, fever, priority stratification).
2. Input Validation & Physiological Boundary Guardrails (Pydantic models for SpO2, temp, heart rate, BP, note lengths).
3. Server-Authoritative Role-Based Access Control (RBAC) & require_roles dependencies.
4. Patient Sandbox Isolation (Self-access vs Cross-patient access, 403 PATIENT_SANDBOX_VIOLATION).
5. Multi-Tenant Clinic Boundary Isolation (Same-clinic vs Cross-clinic access, 403 CROSS_TENANT_BREACH).
6. Cryptographic JWT Token Minting, Verification, Tampering & Revocation Blacklist.
7. Field-Level AES-256-GCM Cryptographic PHI Vault (Confidentiality, Integrity & AAD Binding).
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

from backend.fastapi_service.core.triage_engine import TriageEngine, TriageEvaluationResult
from backend.fastapi_service.schemas.assessments import (
    VitalSignsInput,
    SymptomsInput,
    AssessmentSubmissionRequest,
    PriorityLevel,
    CaseStatus,
    TriggeredRule
)
from backend.fastapi_service.schemas.auth import (
    UserRole,
    UserProfileResponse,
    UserLoginRequest
)
from backend.fastapi_service.core.security import (
    create_access_token,
    decode_access_token,
    revoke_token,
    is_token_revoked,
    hash_password,
    verify_password,
    require_roles,
    verify_clinic_tenant_access,
    verify_patient_sandbox
)
from backend.fastapi_service.core.crypto_vault import (
    encrypt_phi,
    decrypt_phi
)


# =============================================================================
# FIXTURES
# =============================================================================

@pytest.fixture
def sample_doctor_user():
    return UserProfileResponse(
        uid="doc_tarek_101",
        email="doctor.tarek@nilechest.com",
        full_name="د. طارق محمود",
        role=UserRole.DOCTOR,
        clinic_id="clinic-nile-chest",
        is_verified_doctor=True,
        email_verified=True
    )

@pytest.fixture
def sample_patient_user():
    return UserProfileResponse(
        uid="pat_ahmed_202",
        email="patient.ahmed@example.com",
        full_name="أحمد محمود سالم",
        role=UserRole.PATIENT,
        clinic_id="clinic-nile-chest",
        is_verified_doctor=False,
        email_verified=True
    )

@pytest.fixture
def sample_other_patient_user():
    return UserProfileResponse(
        uid="pat_mona_303",
        email="mona@example.com",
        full_name="منى مصطفى",
        role=UserRole.PATIENT,
        clinic_id="clinic-alexandria",
        is_verified_doctor=False,
        email_verified=True
    )

@pytest.fixture
def sample_admin_user():
    return UserProfileResponse(
        uid="admin_nile_001",
        email="admin@nilechest.com",
        full_name="أ. مروان خالد",
        role=UserRole.CLINIC_ADMIN,
        clinic_id="clinic-nile-chest",
        is_verified_doctor=False,
        email_verified=True
    )

@pytest.fixture
def sample_super_admin():
    return UserProfileResponse(
        uid="super_007",
        email="super@healthvibe.ai",
        full_name="مدير النظام العام",
        role=UserRole.SUPER_ADMIN,
        clinic_id=None,
        is_verified_doctor=False,
        email_verified=True
    )


# =============================================================================
# UNIT TEST SUITE 1: Clinical Severity & Triage Scoring Engine
# =============================================================================

class TestClinicalSeverityAndTriageEngine:
    """Verifies deterministic physiological scoring, red flags, and priority stratification"""

    @pytest.mark.parametrize("spo2, expected_rule, expected_score, expected_emergency", [
        (78.0, "R-O2-CRITICAL", 50, True),
        (85.0, "R-O2-CRITICAL", 50, True),
        (87.9, "R-O2-CRITICAL", 50, True),
        (88.0, "R-O2-LOW", 30, False),
        (90.5, "R-O2-LOW", 30, False),
        (91.9, "R-O2-LOW", 30, False),
        (92.0, "R-O2-BORDERLINE", 15, False),
        (93.5, "R-O2-BORDERLINE", 15, False),
        (94.9, "R-O2-BORDERLINE", 15, False),
        (95.0, None, 0, False),
        (98.5, None, 0, False),
        (100.0, None, 0, False)
    ])
    def test_spo2_hypoxemia_stratification_tiers(self, spo2, expected_rule, expected_score, expected_emergency):
        vitals = VitalSignsInput(spo2=spo2)
        score, rules, is_emergency, instructions = TriageEngine.evaluate_vitals(vitals)

        assert score == expected_score
        assert is_emergency == expected_emergency
        if expected_rule:
            assert any(r.rule_id == expected_rule for r in rules)
            if expected_emergency:
                assert "123" in instructions  # Egyptian Emergency Ambulance
        else:
            assert len(rules) == 0

    def test_chest_pain_triggers_immediate_cardiac_emergency(self):
        vitals = VitalSignsInput(spo2=98.0)
        symptoms = SymptomsInput(chest_pain=True)
        res = TriageEngine.calculate_triage_score(vitals, symptoms)

        assert res.priority == PriorityLevel.CRITICAL
        assert res.is_emergency is True
        assert res.score == 35  # Chest pain points
        assert any(r.rule_id == "R-CHEST-PAIN" for r in res.triggered_rules)
        assert "المتلازمة الإكليلية" in res.emergency_instructions_ar

    @pytest.mark.parametrize("rr, expected_rule, expected_points", [
        (26, "R-TACHYPNEA", 20),
        (35, "R-TACHYPNEA", 20),
        (9, "R-BRADYPNEA", 25),
        (16, None, 0)
    ])
    def test_respiratory_rate_tachypnea_and_bradypnea(self, rr, expected_rule, expected_points):
        vitals = VitalSignsInput(spo2=96.0, respiratory_rate=rr)
        score, rules, is_emergency, _ = TriageEngine.evaluate_vitals(vitals)

        if expected_rule:
            assert any(r.rule_id == expected_rule for r in rules)
            assert score == expected_points
        else:
            assert score == 0

    @pytest.mark.parametrize("hr, expected_rule, expected_points", [
        (140, "R-HR-TACHY-SEVERE", 25),
        (115, "R-HR-TACHY-MODERATE", 10),
        (45, "R-HR-BRADY", 20),
        (72, None, 0)
    ])
    def test_heart_rate_extremes(self, hr, expected_rule, expected_points):
        vitals = VitalSignsInput(spo2=96.0, heart_rate=hr)
        score, rules, _, _ = TriageEngine.evaluate_vitals(vitals)

        if expected_rule:
            assert any(r.rule_id == expected_rule for r in rules)
            assert score == expected_points
        else:
            assert score == 0

    @pytest.mark.parametrize("temp, expected_rule, expected_points", [
        (40.0, "R-FEVER-HIGH", 20),
        (35.0, "R-HYPOTHERMIA", 25),
        (37.0, None, 0)
    ])
    def test_temperature_hyperpyrexia_and_hypothermia(self, temp, expected_rule, expected_points):
        vitals = VitalSignsInput(spo2=96.0, temperature=temp)
        score, rules, is_emergency, _ = TriageEngine.evaluate_vitals(vitals)

        if expected_rule:
            assert any(r.rule_id == expected_rule for r in rules)
            assert score == expected_points
            if expected_rule == "R-HYPOTHERMIA":
                assert is_emergency is True
        else:
            assert score == 0

    def test_multi_symptom_compounding_severity(self):
        # SpO2 93% (15) + Tachypnea 26 (20) + Dyspnea (20) = 55 points -> CRITICAL
        vitals = VitalSignsInput(spo2=93.0, respiratory_rate=26)
        symptoms = SymptomsInput(breathing_difficulty=True, cough_severity="severe")
        res = TriageEngine.calculate_triage_score(vitals, symptoms)

        assert res.score == 15 + 20 + 20 + 10  # 65 points
        assert res.priority == PriorityLevel.CRITICAL
        assert len(res.triggered_rules) == 4

    @pytest.mark.parametrize("current, previous, expected_delta, expected_trend_substr", [
        (96.0, 93.0, 3.0, "تحسن ملحوظ"),
        (92.0, 95.0, -3.0, "تراجع سريري"),
        (94.0, 94.5, -0.5, "استقرار نسبي"),
        (97.0, None, None, "التقييم الأول")
    ])
    def test_longitudinal_spo2_trend_analysis(self, current, previous, expected_delta, expected_trend_substr):
        delta, trend = TriageEngine.calculate_spo2_trend(current, previous)
        assert delta == expected_delta
        assert expected_trend_substr in trend


# =============================================================================
# UNIT TEST SUITE 2: Input Validation & Boundary Guardrails
# =============================================================================

class TestPydanticInputValidationAndBoundaries:
    """Verifies strict boundary validation on physiological data models"""

    @pytest.mark.parametrize("valid_spo2", [50.0, 65.5, 90.0, 98.2, 100.0])
    def test_valid_spo2_boundaries(self, valid_spo2):
        vitals = VitalSignsInput(spo2=valid_spo2)
        assert vitals.spo2 == valid_spo2

    @pytest.mark.parametrize("invalid_spo2", [49.9, 0.0, -10.0, 100.1, 150.0])
    def test_invalid_spo2_out_of_bounds_rejected(self, invalid_spo2):
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=invalid_spo2)

    @pytest.mark.parametrize("valid_temp", [34.0, 36.6, 37.2, 39.5, 43.0])
    def test_valid_temperature_boundaries(self, valid_temp):
        vitals = VitalSignsInput(spo2=95.0, temperature=valid_temp)
        assert vitals.temperature == valid_temp

    @pytest.mark.parametrize("invalid_temp", [33.9, 20.0, 43.1, 55.0])
    def test_invalid_temperature_rejected(self, invalid_temp):
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, temperature=invalid_temp)

    @pytest.mark.parametrize("valid_rr", [8, 16, 24, 45, 60])
    def test_valid_respiratory_rate(self, valid_rr):
        vitals = VitalSignsInput(spo2=95.0, respiratory_rate=valid_rr)
        assert vitals.respiratory_rate == valid_rr

    @pytest.mark.parametrize("invalid_rr", [7, 0, -1, 61, 100])
    def test_invalid_respiratory_rate_rejected(self, invalid_rr):
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, respiratory_rate=invalid_rr)

    @pytest.mark.parametrize("valid_hr", [30, 70, 120, 200, 220])
    def test_valid_heart_rate(self, valid_hr):
        vitals = VitalSignsInput(spo2=95.0, heart_rate=valid_hr)
        assert vitals.heart_rate == valid_hr

    @pytest.mark.parametrize("invalid_hr", [29, 0, -5, 221, 300])
    def test_invalid_heart_rate_rejected(self, invalid_hr):
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, heart_rate=invalid_hr)

    def test_blood_pressure_boundaries(self):
        # Valid BP
        v = VitalSignsInput(spo2=95.0, blood_pressure_systolic=120, blood_pressure_diastolic=80)
        assert v.blood_pressure_systolic == 120
        assert v.blood_pressure_diastolic == 80

        # Systolic out of bounds
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, blood_pressure_systolic=59)
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, blood_pressure_systolic=261)

        # Diastolic out of bounds
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, blood_pressure_diastolic=39)
        with pytest.raises(ValidationError):
            VitalSignsInput(spo2=95.0, blood_pressure_diastolic=161)

    def test_symptoms_duration_days_boundaries(self):
        # Valid: 1 to 90 days
        assert SymptomsInput(duration_days=1).duration_days == 1
        assert SymptomsInput(duration_days=90).duration_days == 90

        # Out of bounds
        with pytest.raises(ValidationError):
            SymptomsInput(duration_days=0)
        with pytest.raises(ValidationError):
            SymptomsInput(duration_days=91)

    def test_patient_notes_max_length_enforcement(self):
        valid_notes = "A" * 1000
        req = AssessmentSubmissionRequest(
            vitals=VitalSignsInput(spo2=95.0),
            patient_notes=valid_notes
        )
        assert len(req.patient_notes) == 1000

        # 1001 characters must fail
        with pytest.raises(ValidationError):
            AssessmentSubmissionRequest(
                vitals=VitalSignsInput(spo2=95.0),
                patient_notes="A" * 1001
            )


# =============================================================================
# UNIT TEST SUITE 3: Server-Authoritative RBAC & Permissions
# =============================================================================

class TestServerAuthoritativeRBACAndPermissions:
    """Verifies role dependencies and forbidden access rejections"""

    def test_doctor_role_allowed_for_doctor_actions(self, sample_doctor_user):
        checker = require_roles(UserRole.DOCTOR)
        user = asyncio.run(checker(current_user=sample_doctor_user))
        assert user.role == UserRole.DOCTOR
        assert user.uid == "doc_tarek_101"

    def test_patient_rejected_from_doctor_actions(self, sample_patient_user):
        checker = require_roles(UserRole.DOCTOR)
        with pytest.raises(HTTPException) as exc_info:
            asyncio.run(checker(current_user=sample_patient_user))
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "FORBIDDEN_ROLE"

    def test_multi_role_allowlist(self, sample_admin_user, sample_super_admin, sample_patient_user):
        checker = require_roles(UserRole.CLINIC_ADMIN, UserRole.SUPER_ADMIN)
        
        # Clinic admin allowed
        admin = asyncio.run(checker(current_user=sample_admin_user))
        assert admin.role == UserRole.CLINIC_ADMIN

        # Super admin allowed
        super_user = asyncio.run(checker(current_user=sample_super_admin))
        assert super_user.role == UserRole.SUPER_ADMIN

        # Patient forbidden
        with pytest.raises(HTTPException) as exc_info:
            asyncio.run(checker(current_user=sample_patient_user))
        assert exc_info.value.status_code == 403


# =============================================================================
# UNIT TEST SUITE 4: Patient Sandbox Isolation
# =============================================================================

class TestPatientSandboxIsolation:
    """Verifies strict isolation preventing Patient A from accessing Patient B"""

    def test_patient_can_access_own_sandbox(self, sample_patient_user):
        # pat_ahmed_202 accessing pat_ahmed_202 -> OK
        allowed = verify_patient_sandbox(sample_patient_user, "pat_ahmed_202")
        assert allowed is True

    def test_patient_blocked_from_other_patient_sandbox(self, sample_patient_user):
        # pat_ahmed_202 attempting to access pat_mona_303 -> 403 Forbidden
        with pytest.raises(HTTPException) as exc_info:
            verify_patient_sandbox(sample_patient_user, "pat_mona_303")
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "PATIENT_SANDBOX_VIOLATION"

    def test_doctor_in_same_clinic_can_access_patient(self, sample_doctor_user):
        # Doctor in clinic-nile-chest accessing patient in clinic-nile-chest -> OK
        allowed = verify_patient_sandbox(sample_doctor_user, "pat_ahmed_202", case_clinic_id="clinic-nile-chest")
        assert allowed is True

    def test_doctor_in_different_clinic_blocked_from_patient(self, sample_doctor_user):
        # Doctor in clinic-nile-chest accessing patient in clinic-alexandria -> 403 Cross Tenant
        with pytest.raises(HTTPException) as exc_info:
            verify_patient_sandbox(sample_doctor_user, "pat_mona_303", case_clinic_id="clinic-alexandria")
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "CROSS_TENANT_BREACH"

    def test_super_admin_bypasses_patient_sandbox(self, sample_super_admin):
        # Super admin can inspect any patient chart
        allowed = verify_patient_sandbox(sample_super_admin, "pat_mona_303")
        assert allowed is True


# =============================================================================
# UNIT TEST SUITE 5: Multi-Tenant Clinic Isolation
# =============================================================================

class TestMultiTenantClinicIsolation:
    """Verifies cross-clinic boundary isolation for medical liability compliance"""

    def test_same_clinic_access_permitted(self, sample_doctor_user):
        # Doctor clinic-nile-chest accessing clinic-nile-chest -> OK
        allowed = verify_clinic_tenant_access(sample_doctor_user, "clinic-nile-chest")
        assert allowed is True

    def test_cross_clinic_access_strictly_forbidden(self, sample_doctor_user):
        # Doctor clinic-nile-chest attempting to access clinic-alexandria -> 403
        with pytest.raises(HTTPException) as exc_info:
            verify_clinic_tenant_access(sample_doctor_user, "clinic-alexandria")
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "CROSS_TENANT_BREACH"

    def test_admin_cross_clinic_access_forbidden(self, sample_admin_user):
        # Admin clinic-nile-chest attempting to access clinic-mansoura -> 403
        with pytest.raises(HTTPException) as exc_info:
            verify_clinic_tenant_access(sample_admin_user, "clinic-mansoura")
        assert exc_info.value.status_code == 403

    def test_super_admin_can_access_any_clinic_tenant(self, sample_super_admin):
        assert verify_clinic_tenant_access(sample_super_admin, "clinic-alexandria") is True
        assert verify_clinic_tenant_access(sample_super_admin, "clinic-aswan") is True

    def test_none_target_clinic_bypasses(self, sample_doctor_user):
        assert verify_clinic_tenant_access(sample_doctor_user, None) is True


# =============================================================================
# UNIT TEST SUITE 6: Cryptographic JWT Token Engine
# =============================================================================

class TestCryptographicJWTTokenEngine:
    """Verifies HS256 HMAC minting, signature verification, expiry, and revocation"""

    def test_token_minting_and_decoding_roundtrip(self):
        payload = {"sub": "user@example.com", "role": "doctor", "clinic_id": "c1"}
        token = create_access_token(payload, expires_delta_seconds=3600)
        assert isinstance(token, str)
        assert len(token.split('.')) == 3

        decoded = decode_access_token(token)
        assert decoded["sub"] == "user@example.com"
        assert decoded["role"] == "doctor"
        assert decoded["clinic_id"] == "c1"
        assert "exp" in decoded

    def test_tampered_signature_rejected(self):
        token = create_access_token({"sub": "user@example.com"})
        parts = token.split('.')
        tampered_token = f"{parts[0]}.{parts[1]}.tampered_signature_12345"

        with pytest.raises(HTTPException) as exc_info:
            decode_access_token(tampered_token)
        assert exc_info.value.status_code == 401
        assert exc_info.value.detail["code"] == "UNAUTHORIZED"

    def test_tampered_payload_rejected(self):
        token = create_access_token({"sub": "user@example.com", "role": "patient"})
        parts = token.split('.')
        # Substitute payload base64 with forged doctor claim
        forged_payload_b64 = "eyJzdWIiOiAidXNlckBleGFtcGxlLmNvbSIsICJyb2xlIjogImRvY3RvciJ9"
        tampered_token = f"{parts[0]}.{forged_payload_b64}.{parts[2]}"

        with pytest.raises(HTTPException) as exc_info:
            decode_access_token(tampered_token)
        assert exc_info.value.status_code == 401

    def test_expired_token_rejected(self):
        # Create token that expired 10 seconds ago
        token = create_access_token({"sub": "user@example.com"}, expires_delta_seconds=-10)

        with pytest.raises(HTTPException) as exc_info:
            decode_access_token(token)
        assert exc_info.value.status_code == 401

    def test_revoked_token_blacklisting(self):
        token = create_access_token({"sub": "logout_user@example.com"})
        # Before revocation -> OK
        assert decode_access_token(token)["sub"] == "logout_user@example.com"

        # Revoke on logout
        revoke_token(token)
        assert is_token_revoked(token) is True

        # Subsequent use rejected with 401 REVOKED_TOKEN
        with pytest.raises(HTTPException) as exc_info:
            decode_access_token(token)
        assert exc_info.value.status_code == 401
        assert exc_info.value.detail["code"] == "REVOKED_TOKEN"

    def test_password_hashing_and_constant_time_comparison(self):
        pwd = "SecretPass2026!#"
        hashed = hash_password(pwd)
        assert hashed != pwd
        assert len(hashed) == 64  # SHA-256 hex string

        assert verify_password(pwd, hashed) is True
        assert verify_password("WrongPassword!", hashed) is False


# =============================================================================
# UNIT TEST SUITE 7: Field-Level AES-256-GCM Cryptographic PHI Vault
# =============================================================================

class TestFieldLevelCryptoVaultAES256GCM:
    """Verifies AES-256-GCM encryption, decryption, authentication tag, and AAD binding"""

    def test_encrypt_and_decrypt_phi_roundtrip(self):
        clinical_data = {
            "national_id": "29810150101234",
            "diagnosis": "Bilateral Interstitial Pneumonia",
            "contact_phone": "+201012345678",
            "spo2": 89.5
        }
        case_id = "case_pt901_consult821"

        vault = encrypt_phi(clinical_data, associated_data=case_id)

        assert vault["status"] == "ENCRYPTED"
        assert "ciphertext" in vault
        assert "iv" in vault
        assert "tag" in vault
        assert vault["associated_data"] == case_id

        # Ciphertext must not contain plaintext identifiers
        assert "29810150101234" not in vault["ciphertext"]
        assert "Pneumonia" not in vault["ciphertext"]

        # Authenticated Decryption
        decrypted = decrypt_phi(vault, associated_data=case_id)
        assert decrypted == clinical_data
        assert decrypted["national_id"] == "29810150101234"
        assert decrypted["spo2"] == 89.5

    def test_tampered_ciphertext_fails_integrity(self):
        clinical_data = {"notes": "Sensitive patient consultation"}
        case_id = "case_tamper_001"
        vault = encrypt_phi(clinical_data, associated_data=case_id)

        # Corrupt ciphertext
        raw_ct = vault["ciphertext"]
        tampered_ct = raw_ct[:-4] + "AAAA"
        vault["ciphertext"] = tampered_ct

        with pytest.raises(Exception):
            decrypt_phi(vault, associated_data=case_id)

    def test_tampered_authentication_tag_fails_decryption(self):
        clinical_data = {"notes": "Critical triage log"}
        case_id = "case_tamper_tag"
        vault = encrypt_phi(clinical_data, associated_data=case_id)

        # Corrupt authentication tag
        vault["tag"] = "tampered_tag_0000="

        with pytest.raises(Exception):
            decrypt_phi(vault, associated_data=case_id)

    def test_associated_data_mismatch_fails_decryption(self):
        clinical_data = {"notes": "Bound to case_123"}
        vault = encrypt_phi(clinical_data, associated_data="case_123")

        # Attempting to decrypt with different case_id (replay or context hijack)
        with pytest.raises(ValueError) as exc_info:
            decrypt_phi(vault, associated_data="case_FORGED_999")
        assert "Associated data mismatch" in str(exc_info.value)


if __name__ == "__main__":
    import sys
    sys.exit(pytest.main(["-v", __file__]))

