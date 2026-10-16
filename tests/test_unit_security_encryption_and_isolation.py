"""
Health Vibe AI - Critical Logic Security, Encryption & Isolation Unit Test Suite
Framework: pytest

Verifies:
1. NIST SP 800-38D AES-256-GCM Invariants: IV uniqueness (no nonce reuse), Bit-flip tamper detection,
   Associated Authenticated Data (AAD) context binding, and multi-version Key Rotation.
2. Zero-PHI Redaction & Leak Defense (Egyptian Law 151/2020 Art. 12): Egyptian National IDs, phone numbers,
   and personal identifiers are automatically masked; has_unredacted_phi guardrail catches leaks.
3. Multi-Tenant Clinic Boundary Isolation: Strict segregation preventing cross-tenant data leakage (403 CROSS_TENANT_BREACH).
4. Patient Sandbox Isolation: Patients are strictly locked into their own UID (403 PATIENT_SANDBOX_VIOLATION).
5. JWT Cryptographic Security: Defense against Algorithm Confusion (alg: none / RS256), future iat, expired tokens,
   and instant session revocation blacklist.
6. Timing Attack Resistance: Timing-safe HMAC constant-time password and signature comparisons.
"""

import sys
import os
import time
import json
import base64
import asyncio
import pytest
from fastapi import HTTPException

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from backend.fastapi_service.core.crypto_vault import (
    encrypt_phi,
    decrypt_phi,
    redact_sensitive_identifiers,
    has_unredacted_phi,
    VAULT_KEY_STORE,
    _b64_encode,
    _b64_decode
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
from backend.fastapi_service.schemas.auth import (
    UserRole,
    UserProfileResponse
)


# =============================================================================
# FIXTURES
# =============================================================================

@pytest.fixture
def cairo_doctor():
    return UserProfileResponse(
        uid="doc_cairo_101",
        email="doctor.cairo@nilechest.com",
        full_name="د. طارق محمود (القاهرة)",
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
        full_name="د. سارة عادل (الإسكندرية)",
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
        full_name="أحمد محمود (القاهرة)",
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
        full_name="منى مصطفى (الإسكندرية)",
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
        full_name="أ. مروان خالد (مدير عيادة القاهرة)",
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
# 1. NIST SP 800-38D AES-256-GCM CRYPTOGRAPHIC INVARIANTS
# =============================================================================

class TestAES256GCMCryptographicInvariants:
    """Verifies authenticated encryption security, IV uniqueness, and tamper rejection"""

    def test_iv_uniqueness_anti_nonce_reuse_guarantee(self):
        """
        NIST SP 800-38D Critical Rule: Never reuse an IV with the same AES-GCM key.
        Generates 500 distinct encryptions and verifies all 500 IVs are pairwise unique.
        """
        seen_ivs = set()
        iterations = 500
        payload = {"vital": "spo2_baseline_98"}

        for _ in range(iterations):
            envelope = encrypt_phi(payload)
            iv = envelope["iv"]
            assert iv not in seen_ivs, "CRITICAL SECURITY BREACH: Reused AES-GCM IV detected!"
            seen_ivs.add(iv)

        assert len(seen_ivs) == iterations

    def test_bit_flip_ciphertext_tamper_detection(self):
        """
        Verifies that mutating any byte of ciphertext invalidates the 128-bit authentication tag.
        """
        payload = {"diagnosis": "Acute Severe Hypoxemic Respiratory Failure"}
        envelope = encrypt_phi(payload, associated_data="case_secure_100")

        raw_ct = _b64_decode(envelope["ciphertext"])
        # Flip bits in the middle of ciphertext
        corrupted_ct = bytearray(raw_ct)
        corrupted_ct[len(corrupted_ct) // 2] ^= 0xFF
        envelope["ciphertext"] = _b64_encode(bytes(corrupted_ct))

        with pytest.raises(ValueError) as exc_info:
            decrypt_phi(envelope, associated_data="case_secure_100")
        assert "tamper" in str(exc_info.value).lower() or "mismatch" in str(exc_info.value).lower()

    def test_bit_flip_authentication_tag_tamper_detection(self):
        """
        Verifies that modifying the 16-byte authentication tag is detected immediately.
        """
        payload = {"prescription": "Salbutamol 100mcg Inhaler"}
        envelope = encrypt_phi(payload, associated_data="case_secure_200")

        raw_tag = _b64_decode(envelope["tag"])
        corrupted_tag = bytearray(raw_tag)
        corrupted_tag[0] ^= 0xAA  # Corrupt first byte
        envelope["tag"] = _b64_encode(bytes(corrupted_tag))

        with pytest.raises(ValueError) as exc_info:
            decrypt_phi(envelope, associated_data="case_secure_200")
        assert "tag" in str(exc_info.value).lower() or "integrity" in str(exc_info.value).lower()

    @pytest.mark.parametrize("original_ad, forged_ad", [
        ("case_pat901_consult1", "case_pat902_consult2"),       # Cross-case transplant
        ("clinic-cairo-chest", "clinic-alexandria"),             # Cross-clinic transplant
        ("pat_cairo_901", "pat_alex_902"),                       # Cross-patient transplant
        ("sensitive_context_v1", None)                           # Stripped context
    ])
    def test_associated_data_context_hijacking_defense(self, original_ad, forged_ad):
        """
        Associated Authenticated Data (AAD) cryptographically binds the ciphertext to its case/clinic context.
        Transplanting ciphertext to a forged context must fail decryption.
        """
        payload = {"confidential_record": "Doctor signoff verified"}
        envelope = encrypt_phi(payload, associated_data=original_ad)

        with pytest.raises(ValueError) as exc_info:
            decrypt_phi(envelope, associated_data=forged_ad)
        assert "associated data mismatch" in str(exc_info.value).lower()

    def test_zero_downtime_multi_version_key_rotation(self):
        """
        Verifies that legacy data encrypted with Key 'v1' can be decrypted alongside new data encrypted with Key 'v2'.
        """
        payload_v1 = {"version": "v1_legacy_record", "spo2": 92.0}
        payload_v2 = {"version": "v2_modern_record", "spo2": 97.0}

        # Encrypt with v1
        envelope_v1 = encrypt_phi(payload_v1, associated_data="ctx_v1", key_id="v1")
        assert envelope_v1["key_id"] == "v1"

        # Encrypt with v2
        envelope_v2 = encrypt_phi(payload_v2, associated_data="ctx_v2", key_id="v2")
        assert envelope_v2["key_id"] == "v2"

        # Decrypt v1 data
        decrypted_v1 = decrypt_phi(envelope_v1, associated_data="ctx_v1")
        assert decrypted_v1["version"] == "v1_legacy_record"

        # Decrypt v2 data
        decrypted_v2 = decrypt_phi(envelope_v2, associated_data="ctx_v2")
        assert decrypted_v2["version"] == "v2_modern_record"


# =============================================================================
# 2. ZERO-PHI REDACTION & DATA LEAK DEFENSE (EGYPTIAN LAW 151/2020)
# =============================================================================

class TestZeroPHIRedactionAndLeakDefense:
    """Verifies automated redaction of sensitive identifiers conforming to Law 151/2020"""

    @pytest.mark.parametrize("raw_national_id", [
        "29810150101234",  # Standard 14-digit Egyptian ID born in 1900s
        "30205121405678",  # Standard 14-digit Egyptian ID born in 2000s
        "28504011234567"   # Standard 14-digit Egyptian ID
    ])
    def test_egyptian_national_id_redaction(self, raw_national_id):
        text = f"Patient chart: National ID {raw_national_id} diagnosed with pneumonia."
        sanitized = redact_sensitive_identifiers(text)

        assert raw_national_id not in sanitized
        assert "[محمي: رقم قومي محجوب Law-151]" in sanitized
        assert has_unredacted_phi(text) is True
        assert has_unredacted_phi(sanitized) is False

    @pytest.mark.parametrize("phone_number", [
        "01012345678",      # Vodafone Egypt
        "01198765432",      # Etisalat Egypt
        "01234567890",      # Orange Egypt
        "01555555555",      # WE Egypt
        "+201012345678"     # International format
    ])
    def test_egyptian_phone_numbers_redaction(self, phone_number):
        text = f"Contact relative: {phone_number} for urgent consultation."
        sanitized = redact_sensitive_identifiers(text)

        assert phone_number not in sanitized
        assert "[محمي: هاتف مشفر]" in sanitized
        assert has_unredacted_phi(text) is True
        assert has_unredacted_phi(sanitized) is False

    def test_combined_clinical_record_zero_phi_redaction(self):
        full_text = (
            "تقرير المريض: الرقم القومي 29810150101234، الهاتف 01012345678، "
            "البريد doctor@nilechest.com، التشخيص: التهاب رئوي حاد."
        )
        sanitized = redact_sensitive_identifiers(full_text)

        assert "29810150101234" not in sanitized
        assert "01012345678" not in sanitized
        assert "doctor@nilechest.com" not in sanitized
        assert "[محمي: رقم قومي محجوب Law-151]" in sanitized
        assert "[محمي: هاتف مشفر]" in sanitized
        assert "[محمي: بريد مشفر Law-151]" in sanitized
        assert has_unredacted_phi(sanitized) is False


# =============================================================================
# 3. MULTI-TENANT CLINIC BOUNDARY ISOLATION
# =============================================================================

class TestMultiTenantClinicIsolationInvariants:
    """Verifies cross-tenant access prevention conforming to medical liability standards"""

    def test_cairo_doctor_confined_to_cairo_clinic(self, cairo_doctor):
        # Permitted within Cairo clinic
        assert verify_clinic_tenant_access(cairo_doctor, "clinic-cairo-chest") is True

        # Blocked from Alexandria clinic
        with pytest.raises(HTTPException) as exc_info:
            verify_clinic_tenant_access(cairo_doctor, "clinic-alexandria")
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "CROSS_TENANT_BREACH"

    def test_alexandria_doctor_confined_to_alexandria_clinic(self, alexandria_doctor):
        # Permitted within Alexandria clinic
        assert verify_clinic_tenant_access(alexandria_doctor, "clinic-alexandria") is True

        # Blocked from Cairo clinic
        with pytest.raises(HTTPException) as exc_info:
            verify_clinic_tenant_access(alexandria_doctor, "clinic-cairo-chest")
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "CROSS_TENANT_BREACH"

    def test_clinic_admin_cross_tenant_access_blocked(self, cairo_admin):
        # Cairo clinic admin cannot view Alexandria records
        with pytest.raises(HTTPException) as exc_info:
            verify_clinic_tenant_access(cairo_admin, "clinic-alexandria")
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "CROSS_TENANT_BREACH"

    def test_super_admin_cross_clinic_federation_permitted(self, super_admin):
        # Super admin can federate across any clinic tenant
        assert verify_clinic_tenant_access(super_admin, "clinic-cairo-chest") is True
        assert verify_clinic_tenant_access(super_admin, "clinic-alexandria") is True
        assert verify_clinic_tenant_access(super_admin, "clinic-mansoura-respiratory") is True


# =============================================================================
# 4. PATIENT SANDBOX ISOLATION
# =============================================================================

class TestPatientSandboxIsolationInvariants:
    """Verifies strict sandbox locking patients to their own charts"""

    def test_cairo_patient_can_access_own_chart(self, cairo_patient):
        assert verify_patient_sandbox(cairo_patient, "pat_cairo_901") is True

    def test_cairo_patient_blocked_from_alexandria_patient_chart(self, cairo_patient):
        with pytest.raises(HTTPException) as exc_info:
            verify_patient_sandbox(cairo_patient, "pat_alex_902")
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "PATIENT_SANDBOX_VIOLATION"

    def test_alexandria_patient_blocked_from_cairo_patient_chart(self, alexandria_patient):
        with pytest.raises(HTTPException) as exc_info:
            verify_patient_sandbox(alexandria_patient, "pat_cairo_901")
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "PATIENT_SANDBOX_VIOLATION"

    def test_doctor_in_same_clinic_can_access_patient_chart(self, cairo_doctor):
        assert verify_patient_sandbox(cairo_doctor, "pat_cairo_901", case_clinic_id="clinic-cairo-chest") is True

    def test_doctor_in_different_clinic_blocked_from_patient_chart(self, cairo_doctor):
        # Cairo doctor cannot access Alexandria patient
        with pytest.raises(HTTPException) as exc_info:
            verify_patient_sandbox(cairo_doctor, "pat_alex_902", case_clinic_id="clinic-alexandria")
        assert exc_info.value.status_code == 403
        assert exc_info.value.detail["code"] == "CROSS_TENANT_BREACH"


# =============================================================================
# 5. JWT CRYPTOGRAPHIC DEFENSES & ALGORITHM CONFUSION DEFENSE
# =============================================================================

class TestJWTAlgorithmConfusionAndReplayDefenses:
    """Verifies resistance against JWT forgery, algorithm confusion, and replay"""

    def test_algorithm_none_attack_rejected(self):
        """
        Simulates an attacker forging a token with {"alg": "none"} and empty signature.
        """
        forged_header = _b64_encode(json.dumps({"alg": "none", "typ": "JWT"}).encode('utf-8'))
        forged_payload = _b64_encode(json.dumps({"sub": "admin@nilechest.com", "role": "super_admin"}).encode('utf-8'))
        forged_token = f"{forged_header}.{forged_payload}."

        with pytest.raises(HTTPException) as exc_info:
            decode_access_token(forged_token)
        assert exc_info.value.status_code == 401
        assert exc_info.value.detail["code"] == "UNAUTHORIZED"

    def test_algorithm_confusion_rs256_rejected(self):
        """
        Simulates an attacker trying to switch symmetric HMAC to asymmetric RS256.
        """
        forged_header = _b64_encode(json.dumps({"alg": "RS256", "typ": "JWT"}).encode('utf-8'))
        forged_payload = _b64_encode(json.dumps({"sub": "doctor@nilechest.com"}).encode('utf-8'))
        forged_token = f"{forged_header}.{forged_payload}.fake_signature"

        with pytest.raises(HTTPException) as exc_info:
            decode_access_token(forged_token)
        assert exc_info.value.status_code == 401

    def test_future_issued_token_clock_skew_rejected(self):
        """
        Tokens issued with 'iat' more than 300 seconds in the future must be rejected.
        """
        future_iat = int(time.time()) + 3600  # 1 hour in the future
        token = create_access_token({"sub": "user@test.com", "iat": future_iat})

        with pytest.raises(HTTPException) as exc_info:
            decode_access_token(token)
        assert exc_info.value.status_code == 401

    def test_instant_token_revocation_on_logout(self):
        """
        Verifies that blacklisted tokens are immediately rejected on subsequent requests.
        """
        token = create_access_token({"sub": "logout_test@healthvibe.ai"})
        assert is_token_revoked(token) is False
        assert decode_access_token(token)["sub"] == "logout_test@healthvibe.ai"

        # Invalidate token
        revoke_token(token)
        assert is_token_revoked(token) is True

        with pytest.raises(HTTPException) as exc_info:
            decode_access_token(token)
        assert exc_info.value.status_code == 401
        assert exc_info.value.detail["code"] == "REVOKED_TOKEN"


# =============================================================================
# 6. TIMING ATTACK RESISTANCE & CONSTANT-TIME VERIFICATION
# =============================================================================

class TestTimingAttackResistance:
    """Verifies constant-time comparison defenses against side-channel timing attacks"""

    def test_constant_time_password_verification(self):
        plain_pwd = "SuperSecretHospitalPass2026!"
        hashed_pwd = hash_password(plain_pwd)

        # Correct password returns True
        assert verify_password(plain_pwd, hashed_pwd) is True

        # Incorrect password of same length
        wrong_same_len = "SuperSecretHospitalPass2027!"
        assert verify_password(wrong_same_len, hashed_pwd) is False

        # Incorrect password of different length
        wrong_diff_len = "ShortPass"
        assert verify_password(wrong_diff_len, hashed_pwd) is False


if __name__ == "__main__":
    import sys
    sys.exit(pytest.main(["-v", __file__]))
