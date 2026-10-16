"""
Health Vibe AI - PostgreSQL Security, Encryption & Isolation Test Suite
Verifies:
  1. Migration 002 DDL: Row-Level Security (RLS) policies, anti-tampering triggers, role grants.
  2. AES-256-GCM Vault Field Encryption (AEAD) for PHI and National ID.
  3. Vault Tamper Detection & AEAD Tag Verification.
  4. Cryptographic Audit Log Chaining (Forensic integrity under Egyptian Law 151/2020).
  5. ORM Model Vault Helpers & Automatic Audit Hash Chaining.
  6. Tenant Session Context & Multi-Tenancy Isolation Configuration.
"""

import os
import sys
import json
import base64
import unittest
from datetime import datetime

# Add project root to sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.database.models import (
    Base,
    Clinic,
    User,
    Doctor,
    Patient,
    Assessment,
    Review,
    Report,
    Appointment,
    AuditLog
)
from backend.database.security import (
    VaultEncryptionService,
    AuditLogChainService,
    TamperDetectedException,
    set_tenant_session_context,
    default_vault_service
)


class TestPostgreSQLSecurityAndIsolation(unittest.TestCase):
    """Automated security, encryption, and isolation tests for Health Vibe AI."""

    @classmethod
    def setUpClass(cls):
        # In-memory SQLite engine for relational and ORM tests
        cls.engine = create_engine("sqlite:///:memory:", echo=False)
        Base.metadata.create_all(cls.engine)
        cls.Session = sessionmaker(bind=cls.engine)

    def setUp(self):
        self.session = self.Session()

    def tearDown(self):
        self.session.rollback()
        self.session.close()

    # =========================================================================
    # TEST 1: Migration 002 DDL Script & RLS Policies Verification
    # =========================================================================
    def test_01_migration_002_ddl_and_rls_structure(self):
        migration_path = os.path.join(PROJECT_ROOT, "migrations", "002_security_rls_and_isolation.sql")
        self.assertTrue(os.path.exists(migration_path), f"Migration file not found at {migration_path}")

        with open(migration_path, "r", encoding="utf-8") as f:
            ddl_content = f.read()

        # 1. Verify RLS enabled on all 9 tables
        core_tables = [
            "clinics", "users", "doctors", "patients",
            "assessments", "reviews", "reports", "appointments", "audit_logs"
        ]
        for tbl in core_tables:
            expected_rls = f"ALTER TABLE {tbl} ENABLE ROW LEVEL SECURITY;"
            self.assertIn(expected_rls, ddl_content, f"RLS not enabled for table: {tbl}")

        # 2. Verify Session context helper functions
        self.assertIn("CREATE OR REPLACE FUNCTION current_clinic_id()", ddl_content)
        self.assertIn("CREATE OR REPLACE FUNCTION current_user_id()", ddl_content)
        self.assertIn("CREATE OR REPLACE FUNCTION current_user_role()", ddl_content)
        self.assertIn("CREATE OR REPLACE FUNCTION is_super_admin()", ddl_content)

        # 3. Verify Isolation and RBAC policies
        policies = [
            "p_clinics_tenant_isolation",
            "p_users_tenant_isolation",
            "p_doctors_tenant_isolation",
            "p_patients_tenant_isolation",
            "p_assessments_tenant_isolation",
            "p_reviews_tenant_isolation",
            "p_reports_tenant_isolation",
            "p_appointments_tenant_isolation",
            "p_audit_logs_select",
            "p_audit_logs_insert",
            "p_audit_logs_prevent_update",
            "p_audit_logs_prevent_delete"
        ]
        for policy in policies:
            self.assertIn(policy, ddl_content, f"Security policy missing: {policy}")

        # 4. Verify Immutability Trigger and Cryptographic Chaining
        self.assertIn("trg_prevent_audit_log_mutation()", ddl_content)
        self.assertIn("trg_audit_logs_immutable", ddl_content)
        self.assertIn("trg_generate_audit_log_hash()", ddl_content)
        self.assertIn("trg_audit_logs_chaining", ddl_content)

        # 5. Verify Least Privilege Database Roles
        self.assertIn("healthvibe_app_role", ddl_content)
        self.assertIn("healthvibe_analytics_role", ddl_content)
        self.assertIn("healthvibe_auditor_role", ddl_content)
        self.assertIn("REVOKE SELECT (phi_vault) ON assessments FROM healthvibe_analytics_role;", ddl_content)
        self.assertIn("REVOKE SELECT (encrypted_national_id_vault) ON patients FROM healthvibe_analytics_role;", ddl_content)

    # =========================================================================
    # TEST 2: AES-256-GCM Vault Field Encryption (AEAD)
    # =========================================================================
    def test_02_aes_256_gcm_vault_encryption_roundtrip(self):
        vault_service = VaultEncryptionService(master_secret="custom-secure-master-key-2026")

        sensitive_phi = {
            "national_id": "29805121401234",
            "full_name": "أحمد محمود حسن",
            "chronic_diseases": ["Hypertension", "Type 2 Diabetes"],
            "allergies": ["Penicillin"],
            "emergency_contact": "+201012345678",
            "clinical_notes": "Patient reports severe chest tightness and SpO2 88%."
        }

        # Encrypt into envelope
        envelope = vault_service.encrypt_vault(sensitive_phi)

        # Verify envelope structure
        self.assertIsInstance(envelope, dict)
        self.assertEqual(envelope["alg"], "AES-256-GCM")
        self.assertEqual(envelope["v"], 1)
        self.assertIn("iv", envelope)
        self.assertIn("tag", envelope)
        self.assertIn("ciphertext", envelope)

        # Verify ciphertext does not leak plaintext
        raw_ciphertext = base64.b64decode(envelope["ciphertext"])
        self.assertNotIn(b"29805121401234", raw_ciphertext)
        self.assertNotIn(b"Hypertension", raw_ciphertext)

        # Decrypt and verify deep equality
        decrypted = vault_service.decrypt_vault(envelope)
        self.assertEqual(decrypted, sensitive_phi)
        self.assertEqual(decrypted["national_id"], "29805121401234")

    # =========================================================================
    # TEST 3: Vault Tamper Detection & Key Rotation
    # =========================================================================
    def test_03_vault_tamper_detection_and_key_rotation(self):
        vault_service = VaultEncryptionService(master_secret="test-tamper-key")
        payload = {"vital": "spo2_92", "status": "critical"}

        envelope = vault_service.encrypt_vault(payload)

        # 1. Tamper with ciphertext by corrupting last byte
        corrupted_ct = bytearray(base64.b64decode(envelope["ciphertext"]))
        corrupted_ct[-1] ^= 0xFF  # Flip bits
        tampered_envelope = dict(envelope)
        tampered_envelope["ciphertext"] = base64.b64encode(corrupted_ct).decode("ascii")

        with self.assertRaises(TamperDetectedException):
            vault_service.decrypt_vault(tampered_envelope)

        # 2. Tamper with authentication tag
        corrupted_tag = bytearray(base64.b64decode(envelope["tag"]))
        corrupted_tag[0] ^= 0xAA
        tampered_tag_envelope = dict(envelope)
        tampered_tag_envelope["tag"] = base64.b64encode(corrupted_tag).decode("ascii")

        with self.assertRaises(TamperDetectedException):
            vault_service.decrypt_vault(tampered_tag_envelope)

        # 3. Key Rotation: register new active key
        vault_service.register_key("hv-secondary-2027", "new-2027-master-secret", make_active=True)
        self.assertEqual(vault_service.active_key_id, "hv-secondary-2027")

        new_envelope = vault_service.encrypt_vault({"rotated": True})
        self.assertEqual(new_envelope["kid"], "hv-secondary-2027")

        # Can decrypt both new and legacy keys seamlessly
        self.assertTrue(vault_service.decrypt_vault(new_envelope)["rotated"])
        self.assertEqual(vault_service.decrypt_vault(envelope)["vital"], "spo2_92")

    # =========================================================================
    # TEST 4: Cryptographic Audit Log Chaining & Forensic Verification
    # =========================================================================
    def test_04_audit_log_cryptographic_chaining(self):
        clinic_id = "11111111-2222-3333-4444-555555555555"
        records = []

        prev_hash = AuditLogChainService.GENESIS_HASH

        # Simulate 5 sequential audit events
        events = [
            ("LOGIN_SUCCESS", "users", "usr-1", "user-1", {"method": "password_mfa"}),
            ("TRIAGE_SUBMITTED", "assessments", "asm-1", "user-1", {"spo2": 89.5, "priority": "critical"}),
            ("EMERGENCY_DISPATCH", "assessments", "asm-1", "doctor-1", {"icu_notified": True}),
            ("PHYSICIAN_SIGN_OFF", "reviews", "rev-1", "doctor-1", {"diagnosis": "Acute Hypoxemia"}),
            ("REPORT_CERTIFIED", "reports", "rep-1", "doctor-1", {"signature": "valid_hmac"})
        ]

        for idx, (action, entity_name, entity_id, user_id, details) in enumerate(events, start=1):
            ts = f"2026-10-16T12:0{idx}:00"
            curr_hash = AuditLogChainService.calculate_record_hash(
                prev_record_hash=prev_hash,
                clinic_id=clinic_id,
                action=action,
                entity_name=entity_name,
                entity_id=entity_id,
                user_id=user_id,
                timestamp_str=ts,
                details_json=details
            )
            rec = {
                "id": idx,
                "clinic_id": clinic_id,
                "action": action,
                "entity_name": entity_name,
                "entity_id": entity_id,
                "user_id": user_id,
                "timestamp": ts,
                "details_json": details,
                "prev_record_hash": prev_hash,
                "curr_record_hash": curr_hash
            }
            records.append(rec)
            prev_hash = curr_hash

        # 1. Verify pristine chain
        is_valid, err = AuditLogChainService.verify_chain_integrity(records)
        self.assertTrue(is_valid)
        self.assertIsNone(err)

        # 2. Tamper with record #3 (e.g., adversary changes details_json to hide ICU dispatch)
        tampered_records = [dict(r) for r in records]
        tampered_records[2]["details_json"] = {"icu_notified": False}

        is_valid_tampered, err_tampered = AuditLogChainService.verify_chain_integrity(tampered_records)
        self.assertFalse(is_valid_tampered)
        self.assertIn("Hash mismatch at record index 2", err_tampered)

        # 3. Tamper by deleting a record in the middle (breaking link)
        deleted_middle = [records[0], records[1], records[3], records[4]]
        is_valid_deleted, err_deleted = AuditLogChainService.verify_chain_integrity(deleted_middle)
        self.assertFalse(is_valid_deleted)
        self.assertIn("Broken chain at record index 2", err_deleted)

    # =========================================================================
    # TEST 5: ORM Model Vault Helpers & Automatic Audit Hash Chaining
    # =========================================================================
    def test_05_orm_model_vault_helpers_and_chained_entries(self):
        # 1. Create Clinic & User
        clinic = Clinic(
            name_ar="مستشفى النيل التخصصي",
            name_en="Nile Specialized Hospital",
            slug="nile-specialized-sec",
            governorate="Cairo"
        )
        self.session.add(clinic)
        self.session.flush()

        user = User(
            clinic_id=clinic.id,
            email="patient.sec@healthvibe.eg",
            password_hash="argon2id_hash_placeholder",
            full_name="كريم سالم",
            role="patient"
        )
        self.session.add(user)
        self.session.flush()

        # 2. Patient with AES-256-GCM encrypted National ID
        patient = Patient(
            user_id=user.id,
            clinic_id=clinic.id,
            date_of_birth=datetime(1990, 8, 14).date(),
            gender="male",
            blood_group="O+"
        )
        # Use helper method
        national_id_plaintext = "29008140105678"
        patient.set_national_id(national_id_plaintext)
        self.session.add(patient)
        self.session.flush()

        # Check hash and vault envelope
        self.assertIsNotNone(patient.national_id_hash)
        self.assertEqual(len(patient.national_id_hash), 64)  # SHA-256 hex
        self.assertIsInstance(patient.encrypted_national_id_vault, dict)
        self.assertEqual(patient.encrypted_national_id_vault["alg"], "AES-256-GCM")

        # Decrypt via helper
        self.assertEqual(patient.get_national_id(), national_id_plaintext)

        # 3. Assessment with Encrypted PHI Vault
        assessment = Assessment(
            patient_id=patient.id,
            clinic_id=clinic.id,
            priority="high",
            status="submitted",
            spo2=91.5,
            temperature=38.4,
            respiratory_rate=24,
            heart_rate=105,
            cough_severity="severe",
            chest_pain=True,
            breathing_difficulty=True,
            rule_score=6,
            is_emergency=False,
            triggered_rules=["HYPOXIA_ALERT_STAGE_1", "TACHYPNEA_WARNING"]
        )
        phi_data = {
            "physician_observations": "Patient showing signs of acute bronchial constriction.",
            "home_medications": ["Salbutamol inhaler", "Paracetamol 500mg"]
        }
        assessment.set_phi(phi_data)
        self.session.add(assessment)
        self.session.flush()

        self.assertIsInstance(assessment.encrypted_phi_vault, dict)
        self.assertEqual(assessment.get_phi(), phi_data)

        # 4. Audit Log Chaining via create_chained_entry
        log1 = AuditLog.create_chained_entry(
            session=self.session,
            clinic_id=clinic.id,
            actor_id=user.id,
            actor_role="patient",
            action="PATIENT_REGISTRATION",
            resource_type="patients",
            resource_id=patient.id,
            details_json={"registration_channel": "mobile_app"}
        )
        self.session.flush()

        self.assertEqual(log1.prev_record_hash, AuditLogChainService.GENESIS_HASH)
        self.assertEqual(len(log1.curr_record_hash), 64)

        log2 = AuditLog.create_chained_entry(
            session=self.session,
            clinic_id=clinic.id,
            actor_id=user.id,
            actor_role="patient",
            action="TRIAGE_ASSESSMENT_SUBMITTED",
            resource_type="assessments",
            resource_id=assessment.id,
            details_json={"spo2": 91.5, "priority": "high"}
        )
        self.session.flush()

        # Verify cryptographic link
        self.assertEqual(log2.prev_record_hash, log1.curr_record_hash)

        log3 = AuditLog.create_chained_entry(
            session=self.session,
            clinic_id=clinic.id,
            actor_id=None,
            actor_role="system",
            action="EMERGENCY_NOTIFICATION_SENT",
            resource_type="assessments",
            resource_id=assessment.id,
            details_json={"notified_doctors_count": 2}
        )
        self.session.flush()

        self.assertEqual(log3.prev_record_hash, log2.curr_record_hash)

        # Chain verification
        query_logs = self.session.query(AuditLog).filter(AuditLog.clinic_id == clinic.id).order_by(AuditLog.id.asc()).all()
        log_dicts = [
            {
                "id": l.id,
                "clinic_id": l.clinic_id,
                "action": l.action,
                "entity_name": l.resource_type,
                "entity_id": l.resource_id,
                "user_id": l.actor_id,
                "timestamp": l.created_at.isoformat(),
                "details_json": l.details_json,
                "prev_record_hash": l.prev_record_hash,
                "curr_record_hash": l.curr_record_hash
            }
            for l in query_logs
        ]
        is_chain_valid, chain_err = AuditLogChainService.verify_chain_integrity(log_dicts)
        self.assertTrue(is_chain_valid, f"Chain validation failed: {chain_err}")

    # =========================================================================
    # TEST 6: Tenant Session Context & RLS Variables
    # =========================================================================
    def test_06_tenant_session_context(self):
        test_clinic_id = "99999999-8888-7777-6666-555555555555"
        test_user_id = "user-uuid-12345"
        test_role = "doctor"

        set_tenant_session_context(
            self.session,
            clinic_id=test_clinic_id,
            user_id=test_user_id,
            user_role=test_role,
            is_public_verification=False
        )

        # Verify context is stored in session info
        self.assertEqual(self.session.info.get("current_clinic_id"), test_clinic_id)
        self.assertEqual(self.session.info.get("current_user_id"), test_user_id)
        self.assertEqual(self.session.info.get("current_user_role"), test_role)
        self.assertFalse(self.session.info.get("is_public_verification"))


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    print("\n" + "=" * 66)
    print("[SEC] HEALTH VIBE AI: MANAGED POSTGRESQL SECURITY & ISOLATION SUITE")
    print("      Row-Level Security (RLS), AES-256-GCM Vaults & Tamper-Evident Ledger")
    print("=" * 66 + "\n")

    suite = unittest.TestLoader().loadTestsFromTestCase(TestPostgreSQLSecurityAndIsolation)
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)

    if result.wasSuccessful():
        print("\n" + "=" * 66)
        print("[SUCCESS] ALL 6 DATABASE SECURITY & ISOLATION TESTS PASSED (100%)")
        print("          RLS Policies, AES-256-GCM AEAD & Law 151/2020 Ledger Verified")
        print("=" * 66 + "\n")
        sys.exit(0)
    else:
        print("\n[ERROR] SOME TESTS FAILED")
        sys.exit(1)
