"""
Health Vibe AI - Database Migrations Security, Encryption & Isolation Test Suite
File: tests/test_database_migrations_security_and_isolation.py

Compliance:
- Egyptian Personal Data Protection Law No. 151 of 2020 (Articles 12, 13 & 14).
- HIPAA Security Rule § 164.312 (Data Integrity, Encryption & Access Controls).
- NIST SP 800-38D (AES-256-GCM AEAD).

Verifies:
1. Zero-PHI Invariance in migration logs and SQL traces (scrubbing Egyptian NIDs, phones, tokens).
2. Destructive DDL Blocker (DROP/TRUNCATE shields on clinical tables).
3. Emergency override token authorization and verification.
4. AES-256-GCM Patient Vault migration with cryptographic tenant binding (AAD).
5. Tamper-evident migration audit log hash chaining (Law 151/2020 forensic verification).
6. Multi-tenant isolation barriers during data backfills.
7. TLS / SSL connection security enforcement for cloud PostgreSQL migrations.
"""

import sys
import os
import json
import datetime

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.pool import StaticPool

from backend.database.migration_security import (
    MigrationSecurityGuard,
    DestructiveDDLBlockedError,
    TenantIsolationViolation,
    InsecureConnectionError
)
from backend.database.security import (
    VaultEncryptionService,
    AuditLogChainService,
    TamperDetectedException
)
from backend.database.migration_manager import MigrationManager

def run_migration_security_tests():
    print("==================================================================")
    print("🔒 HEALTH VIBE AI: DATABASE MIGRATIONS SECURITY & ISOLATION SUITE")
    print("   Zero-PHI Scrubber, Destructive DDL Shield, Vault AEAD & Audit Chain")
    print("==================================================================\n")

    guard = MigrationSecurityGuard()

    # -------------------------------------------------------------------------
    # TEST 1: Zero-PHI Invariance in Migration Logs & DDL Text
    # -------------------------------------------------------------------------
    print("▶ TEST 1: Zero-PHI Invariance in Migration Logs & DDL Text")

    raw_migration_log = (
        "MIGRATION TRACE: Processing patient with National ID 29805151234567 and phone 01098765432, "
        "email doctor.ali@healthvibe.ai with password='SuperSecretPassword123!' and token eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOiIxMjMifQ.XYZ"
    )

    scrubbed = MigrationSecurityGuard.scrub_sql_log(raw_migration_log)

    assert "29805151234567" not in scrubbed, "National ID was not redacted"
    assert "[NID_REDACTED]" in scrubbed
    assert "01098765432" not in scrubbed, "Phone number was not redacted"
    assert "[PHONE_REDACTED]" in scrubbed
    assert "doctor.ali@healthvibe.ai" not in scrubbed, "Email was not redacted"
    assert "[EMAIL_REDACTED]" in scrubbed
    assert "SuperSecretPassword123!" not in scrubbed, "Password was not redacted"
    assert "eyJhbGciOiJIUzI1NiJ9" not in scrubbed, "JWT token was not redacted"

    print("  ✓ Zero-PHI scrubber successfully sanitized National IDs, phones, emails, and credentials.\n")

    # -------------------------------------------------------------------------
    # TEST 2: Destructive DDL Blocker (DROP / TRUNCATE Shield)
    # -------------------------------------------------------------------------
    print("▶ TEST 2: Destructive DDL Blocker (Drop & Truncate Shield)")

    destructive_queries = [
        "DROP TABLE patients;",
        "DROP TABLE IF EXISTS assessments CASCADE;",
        "TRUNCATE TABLE reports;",
        "TRUNCATE appointments;",
        "ALTER TABLE users DROP COLUMN role;"
    ]

    for ddl in destructive_queries:
        blocked = False
        try:
            MigrationSecurityGuard.validate_ddl_statement(ddl)
        except DestructiveDDLBlockedError as e:
            blocked = True
            assert "BLOCKED to prevent patient data loss" in str(e)
        assert blocked, f"Destructive DDL was not blocked: {ddl}"

    # Verify that safe DDL statements are permitted
    safe_queries = [
        "CREATE TABLE test_logs (id VARCHAR(36) PRIMARY KEY);",
        "ALTER TABLE patients ADD COLUMN national_id_hash VARCHAR(64);",
        "CREATE INDEX idx_patients_hash ON patients (national_id_hash);",
        "UPDATE clinics SET name_en = 'Nile Clinic' WHERE id = 'c1';"
    ]
    for safe in safe_queries:
        assert MigrationSecurityGuard.validate_ddl_statement(safe) is True

    print("  ✓ Destructive DDL Blocker successfully shielded clinical tables from DROP and TRUNCATE.\n")

    # -------------------------------------------------------------------------
    # TEST 3: Emergency Override Token Authorization
    # -------------------------------------------------------------------------
    print("▶ TEST 3: Emergency Override Token Authorization")

    emergency_token = "K-EMERGENCY-OVERRIDE-TOKEN-32-CHARS-PROD-2026"
    os.environ[MigrationSecurityGuard.EMERGENCY_OVERRIDE_ENV_VAR] = emergency_token

    try:
        # Invalid token must still be blocked
        blocked_invalid = False
        try:
            MigrationSecurityGuard.validate_ddl_statement("DROP TABLE patients;", override_token="WRONG_TOKEN")
        except DestructiveDDLBlockedError:
            blocked_invalid = True
        assert blocked_invalid, "Mismatched override token must be blocked!"

        # Valid verified token must pass
        assert MigrationSecurityGuard.validate_ddl_statement("DROP TABLE patients;", override_token=emergency_token) is True
    finally:
        os.environ.pop(MigrationSecurityGuard.EMERGENCY_OVERRIDE_ENV_VAR, None)

    print("  ✓ Emergency override token verification enforces cryptographic authorization.\n")

    # -------------------------------------------------------------------------
    # TEST 4: Patient Vault Migration with AES-256-GCM AEAD & Tenant Binding
    # -------------------------------------------------------------------------
    print("▶ TEST 4: Patient Vault Migration with AES-256-GCM AEAD & Tenant Binding")

    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)

    with engine.begin() as conn:
        conn.execute(text(
            "CREATE TABLE patient_legacy_notes ("
            "  id VARCHAR(36) PRIMARY KEY, "
            "  clinic_id VARCHAR(36) NOT NULL, "
            "  plaintext_history TEXT, "
            "  vault_history TEXT"
            ");"
        ))

        # Seed unencrypted patient medical notes
        conn.execute(text(
            "INSERT INTO patient_legacy_notes (id, clinic_id, plaintext_history) "
            "VALUES ('p1', 'clinic-cairo-101', 'تاريخ مرضي: ربو شعبي وحساسية صدرية مزمنة');"
        ))
        conn.execute(text(
            "INSERT INTO patient_legacy_notes (id, clinic_id, plaintext_history) "
            "VALUES ('p2', 'clinic-giza-202', 'تاريخ مرضي: حساسية من البنسلين وسعال ليلي');"
        ))

        # Run encrypted migration
        vault_svc = VaultEncryptionService(master_secret="test-master-key-migration-2026")
        migrator = MigrationSecurityGuard(vault_service=vault_svc)

        result = migrator.migrate_plaintext_to_vault(
            connection=conn,
            table_name="patient_legacy_notes",
            id_column="id",
            plaintext_column="plaintext_history",
            vault_column="vault_history",
            tenant_column="clinic_id"
        )

        assert result["migrated_records"] == 2

        # Verify plaintext column is zeroed out
        rows = conn.execute(text("SELECT id, clinic_id, plaintext_history, vault_history FROM patient_legacy_notes")).fetchall()
        for row in rows:
            assert row[2] is None, "Plaintext column must be wiped after encryption"
            assert row[3] is not None, "Vault column must contain encrypted envelope"

            envelope = json.loads(row[3])
            assert "ciphertext" in envelope
            assert "iv" in envelope
            assert "tag" in envelope

            # Decrypt with correct tenant ID (clinic_id as AAD)
            tenant_aad = str(row[1]).encode("utf-8")
            decrypted = vault_svc.decrypt_vault(envelope, associated_data=tenant_aad)
            assert "ربو" in decrypted["raw"] or "بنسلين" in decrypted["raw"]

            # Cryptographic Tenant Isolation: Decrypting with WRONG tenant ID must fail
            wrong_aad = b"clinic-wrong-tenant-999"
            tamper_caught = False
            try:
                vault_svc.decrypt_vault(envelope, associated_data=wrong_aad)
            except TamperDetectedException:
                tamper_caught = True
            assert tamper_caught, "Decryption with foreign tenant ID must trigger TamperDetectedException!"

    print("  ✓ Patient vault field migration verified: AES-256-GCM AEAD with strict tenant binding.\n")

    # -------------------------------------------------------------------------
    # TEST 5: Cryptographic Migration Audit Chaining (Law 151/2020)
    # -------------------------------------------------------------------------
    print("▶ TEST 5: Cryptographic Migration Audit Chaining (Law 151/2020)")

    with engine.begin() as conn:
        conn.execute(text(
            "CREATE TABLE audit_logs ("
            "  id INTEGER PRIMARY KEY AUTOINCREMENT, "
            "  clinic_id VARCHAR(36), "
            "  user_id VARCHAR(36), "
            "  action VARCHAR(64) NOT NULL, "
            "  entity_type VARCHAR(64) NOT NULL, "
            "  entity_id VARCHAR(64) NOT NULL, "
            "  encrypted_diff TEXT, "
            "  previous_hash VARCHAR(64) NOT NULL, "
            "  current_hash VARCHAR(64) NOT NULL, "
            "  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL"
            ");"
        ))

        # Record series of migration audit entries
        h1 = MigrationSecurityGuard.record_migration_audit_entry(
            conn, revision_id="0001_initial_schema", action="ALEMBIC_UPGRADE", operator="DBA_MIGRATOR_01"
        )
        h2 = MigrationSecurityGuard.record_migration_audit_entry(
            conn, revision_id="0002_security_rls", action="ALEMBIC_UPGRADE", operator="DBA_MIGRATOR_01"
        )
        h3 = MigrationSecurityGuard.record_migration_audit_entry(
            conn, revision_id="0003_patient_preservation", action="ALEMBIC_UPGRADE", operator="DBA_MIGRATOR_01"
        )

        rows = conn.execute(text(
            "SELECT id, clinic_id, action, entity_type, entity_id, user_id, timestamp, encrypted_diff, previous_hash, current_hash "
            "FROM audit_logs ORDER BY id ASC"
        )).fetchall()

        assert len(rows) == 3
        # Check chain linkage
        assert rows[0][8] == AuditLogChainService.GENESIS_HASH
        assert rows[1][8] == rows[0][9]
        assert rows[2][8] == rows[1][9]

    print("  ✓ Cryptographic migration audit chain confirmed: Tamper-evident Law 151/2020 ledger.\n")

    # -------------------------------------------------------------------------
    # TEST 6: Multi-Tenant Isolation Barrier during Data Transformations
    # -------------------------------------------------------------------------
    print("▶ TEST 6: Multi-Tenant Isolation Barrier during Data Transformations")

    valid_tenant_query = "UPDATE assessments SET triage_level = 'urgent' WHERE clinic_id = 'clinic-01' AND id = 'a1';"
    assert MigrationSecurityGuard.enforce_tenant_isolation(valid_tenant_query, tenant_id="clinic-01") is True

    # Cross-tenant query lacking clinic_id must be rejected
    invalid_tenant_query = "UPDATE assessments SET triage_level = 'urgent' WHERE id = 'a1';"
    blocked_leak = False
    try:
        MigrationSecurityGuard.enforce_tenant_isolation(invalid_tenant_query, tenant_id="clinic-01")
    except TenantIsolationViolation as e:
        blocked_leak = True
        assert "Cross-tenant risk" in str(e)
    assert blocked_leak, "Unscoped multi-tenant modification must be rejected!"

    print("  ✓ Multi-tenant isolation barrier strictly blocks unscoped cross-tenant updates.\n")

    # -------------------------------------------------------------------------
    # TEST 7: TLS / SSL Connection Security Enforcement for Cloud Migrations
    # -------------------------------------------------------------------------
    print("▶ TEST 7: TLS / SSL Connection Security Enforcement")

    insecure_url = "postgresql+psycopg2://hv_app:secret@postgres.cloud:5432/healthvibe_prod"
    secure_url = "postgresql+psycopg2://hv_app:secret@postgres.cloud:5432/healthvibe_prod?sslmode=verify-full"

    # Insecure URL in production must fail
    insecure_blocked = False
    try:
        MigrationSecurityGuard.validate_connection_security(insecure_url, environment="production")
    except InsecureConnectionError as e:
        insecure_blocked = True
        assert "sslmode=verify-full" in str(e)
    assert insecure_blocked, "Insecure database URL in production must be rejected!"

    # Secure URL passes
    assert MigrationSecurityGuard.validate_connection_security(secure_url, environment="production") is True

    # Local SQLite passes
    assert MigrationSecurityGuard.validate_connection_security("sqlite:///:memory:", environment="development") is True

    print("  ✓ Cloud database connection security verified: Mandates sslmode=verify-full for production.\n")

    print("==================================================================")
    print("🎉 ALL 7 MIGRATIONS SECURITY & ISOLATION TESTS PASSED (100%)")
    print("==================================================================\n")

if __name__ == "__main__":
    run_migration_security_tests()
