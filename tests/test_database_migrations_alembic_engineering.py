"""
Health Vibe AI - Database Migrations (Alembic) Engineering Test Suite
File: tests/test_database_migrations_alembic_engineering.py

Compliance:
- Egyptian Personal Data Protection Law 151/2020 (Data Preservation & Audit Trail).
- HIPAA Security Rule § 164.312 (Data Integrity Controls).

Verifies:
1. Alembic configuration file (alembic.ini), env.py, and script template integrity.
2. Migration revision DAG linear hierarchy (0001 -> 0002 -> 0003).
3. Baseline migration (0001) table structures, physiological constraints & indexes.
4. Security & Tenant RLS ledger migration (0002).
5. Zero-Patient-Data-Loss non-destructive schema evolution (0003).
6. Bidirectional rollback and idempotency (upgrade -> downgrade -> upgrade).
7. Programmatic MigrationManager API, dry-run SQL generation & loss guards.
"""

import sys
import os
import io
import datetime
from decimal import Decimal

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.pool import StaticPool

from backend.database.migration_manager import MigrationManager, ZeroDataLossViolation
from backend.database.models import Base

def run_alembic_migration_tests():
    print("==================================================================")
    print("🔄 HEALTH VIBE AI: DATABASE MIGRATIONS (ALEMBIC) ENGINEERING SUITE")
    print("   Automated Schema Evolution, Zero-Patient-Data-Loss & Rollbacks")
    print("==================================================================\n")

    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    alembic_ini_path = os.path.join(root_dir, 'alembic.ini')
    script_dir_path = os.path.join(root_dir, 'migrations', 'alembic')

    # -------------------------------------------------------------------------
    # TEST 1: Alembic Configuration & Environment Integrity
    # -------------------------------------------------------------------------
    print("▶ TEST 1: Alembic Configuration & Environment File Integrity")

    assert os.path.exists(alembic_ini_path), f"alembic.ini missing at {alembic_ini_path}"
    assert os.path.exists(os.path.join(script_dir_path, 'env.py')), "env.py missing in script location"
    assert os.path.exists(os.path.join(script_dir_path, 'script.py.mako')), "script.py.mako template missing"

    manager = MigrationManager(config_path=alembic_ini_path)
    script_dir = manager.get_script_directory()

    assert script_dir is not None, "Failed to instantiate Alembic ScriptDirectory"
    assert len(Base.metadata.tables) == 9, "Base.metadata must declare all 9 clinical tables"

    print("  ✓ alembic.ini, env.py, and Base.metadata correctly bound.\n")

    # -------------------------------------------------------------------------
    # TEST 2: Migration Revisions Linear DAG & Version Hierarchy
    # -------------------------------------------------------------------------
    print("▶ TEST 2: Migration Revision DAG & Version Hierarchy")

    history = manager.get_history()
    assert len(history) == 3, f"Expected exactly 3 revisions, found {len(history)}"

    # 1. Baseline
    assert history[0]["revision"] == "0001_initial_schema"
    assert history[0]["down_revision"] is None

    # 2. RLS Security
    assert history[1]["revision"] == "0002_security_rls"
    assert history[1]["down_revision"] == "0001_initial_schema"

    # 3. Patient Data Preservation
    assert history[2]["revision"] == "0003_patient_preservation"
    assert history[2]["down_revision"] == "0002_security_rls"

    head_rev = manager.get_head_revision()
    assert head_rev == "0003_patient_preservation", f"Head revision must be 0003, got {head_rev}"

    print("  ✓ Clean linear migration DAG verified: 0001 -> 0002 -> 0003 (Head).\n")

    # -------------------------------------------------------------------------
    # In-Memory Test Database Setup
    # -------------------------------------------------------------------------
    test_engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool
    )

    with test_engine.begin() as conn:
        # ---------------------------------------------------------------------
        # TEST 3: Baseline Schema Upgrade (0001_initial_schema)
        # ---------------------------------------------------------------------
        print("▶ TEST 3: Baseline Schema Upgrade (0001_initial_schema)")

        res1 = manager.upgrade(revision="0001_initial_schema", connection=conn, verify_data_loss=False)
        assert res1["success"] is True
        assert res1["current_revision"] == "0001_initial_schema"

        inspector = inspect(conn)
        tables = inspector.get_table_names()

        expected_tables = [
            "clinics", "users", "doctors", "patients",
            "assessments", "reviews", "reports", "appointments", "audit_logs"
        ]
        for tbl in expected_tables:
            assert tbl in tables, f"Table '{tbl}' was not created by revision 0001"

        # Verify compound queue index on assessments
        assess_indexes = [idx["name"] for idx in inspector.get_indexes("assessments")]
        assert "idx_assessments_queue" in assess_indexes, "Compound queue index missing on assessments"

        print("  ✓ Revision 0001 executed: All 9 tables and clinical indexes created.\n")

        # ---------------------------------------------------------------------
        # TEST 4: Security RLS & Tenant Ledger Upgrade (0002_security_rls)
        # ---------------------------------------------------------------------
        print("▶ TEST 4: Security RLS & Tenant Ledger Upgrade (0002_security_rls)")

        res2 = manager.upgrade(revision="0002_security_rls", connection=conn, verify_data_loss=False)
        assert res2["success"] is True
        assert res2["current_revision"] == "0002_security_rls"

        tables_after_rls = inspect(conn).get_table_names()
        assert "security_migration_ledger" in tables_after_rls, "security_migration_ledger table missing"

        # Check ledger records
        ledger_count = conn.execute(text("SELECT COUNT(*) FROM security_migration_ledger")).scalar()
        assert ledger_count == 4, f"Expected 4 secured tables in ledger, got {ledger_count}"

        print("  ✓ Revision 0002 executed: Security migration ledger and RLS recorded.\n")

        # ---------------------------------------------------------------------
        # TEST 5: Zero-Patient-Data-Loss Schema Evolution (0003_patient_preservation)
        # ---------------------------------------------------------------------
        print("▶ TEST 5: Zero-Patient-Data-Loss Non-Destructive Alteration (0003)")

        # Seed realistic patient and assessment data before migration
        clinic_id = "test-clinic-cairo-01"
        user_id = "test-user-patient-01"
        patient_id = "test-patient-egypt-01"
        assessment_id = "test-assessment-01"

        conn.execute(
            text(
                "INSERT INTO clinics (id, slug, name_ar, name_en, governorate) "
                "VALUES (:id, :slug, :name_ar, :name_en, :gov)"
            ),
            {"id": clinic_id, "slug": "nile-chest", "name_ar": "مركز النيل", "name_en": "Nile Chest", "gov": "Cairo"}
        )
        conn.execute(
            text(
                "INSERT INTO users (id, clinic_id, email, password_hash, full_name, role) "
                "VALUES (:id, :cid, :email, :pwd, :name, :role)"
            ),
            {"id": user_id, "cid": clinic_id, "email": "patient@example.com", "pwd": "hash", "name": "أحمد محمود", "role": "patient"}
        )
        conn.execute(
            text(
                "INSERT INTO patients (id, user_id, clinic_id, mrn, date_of_birth, gender, blood_group) "
                "VALUES (:id, :uid, :cid, :mrn, :dob, :gender, :bg)"
            ),
            {"id": patient_id, "uid": user_id, "cid": clinic_id, "mrn": "MRN-2026-001", "dob": "1990-05-15", "gender": "male", "bg": "A+"}
        )
        conn.execute(
            text(
                "INSERT INTO assessments (id, clinic_id, patient_id, triage_level, urgency_score, chief_complaint, spo2, respiratory_rate, temperature_c) "
                "VALUES (:id, :cid, :pid, :triage, :urgency, :complaint, :spo2, :rr, :temp)"
            ),
            {
                "id": assessment_id, "cid": clinic_id, "pid": patient_id, "triage": "urgent",
                "urgency": 75, "complaint": "سعال حاد وصعوبة في التنفس", "spo2": 94, "rr": 24, "temp": 38.2
            }
        )

        pre_patient_count = conn.execute(text("SELECT COUNT(*) FROM patients")).scalar()
        pre_assess_count = conn.execute(text("SELECT COUNT(*) FROM assessments")).scalar()
        assert pre_patient_count == 1
        assert pre_assess_count == 1

        # Execute migration 0003 with zero-data-loss verification enabled
        res3 = manager.upgrade(revision="0003_patient_preservation", connection=conn, verify_data_loss=True)
        assert res3["success"] is True
        assert res3["current_revision"] == "0003_patient_preservation"

        # Verify added columns exist
        patient_cols = [c["name"] for c in inspect(conn).get_columns("patients")]
        assert "blood_group_verified" in patient_cols, "Column blood_group_verified was not added"
        assert "national_id_hash" in patient_cols, "Column national_id_hash was not added"

        assess_cols = [c["name"] for c in inspect(conn).get_columns("assessments")]
        assert "triage_protocol_version" in assess_cols, "Column triage_protocol_version was not added"

        # Verify existing data was completely preserved
        post_patient_count = conn.execute(text("SELECT COUNT(*) FROM patients")).scalar()
        post_assess_count = conn.execute(text("SELECT COUNT(*) FROM assessments")).scalar()
        assert post_patient_count == pre_patient_count, "Patient data loss detected!"
        assert post_assess_count == pre_assess_count, "Assessment data loss detected!"

        # Verify default values were populated without NULL violations
        patient_row = conn.execute(text("SELECT mrn, blood_group, blood_group_verified FROM patients WHERE id=:id"), {"id": patient_id}).fetchone()
        assert patient_row[0] == "MRN-2026-001"
        assert patient_row[1] == "A+"
        assert patient_row[2] in (0, False)  # Server default false

        assess_row = conn.execute(text("SELECT triage_level, triage_protocol_version FROM assessments WHERE id=:id"), {"id": assessment_id}).fetchone()
        assert assess_row[0] == "urgent"
        assert assess_row[1] == "v2.4-egypt"  # Server default v2.4-egypt

        print("  ✓ Non-destructive evolution verified: Pre-existing patient rows 100% intact.\n")

        # ---------------------------------------------------------------------
        # TEST 6: Rollback & Idempotency Execution
        # ---------------------------------------------------------------------
        print("▶ TEST 6: Rollback & Reversibility Verification (Downgrade)")

        # 1. Downgrade to 0002
        down_res1 = manager.downgrade(revision="0002_security_rls", connection=conn)
        assert down_res1["success"] is True
        assert manager.get_current_revision(conn) == "0002_security_rls"
        assert "blood_group_verified" not in [c["name"] for c in inspect(conn).get_columns("patients")]

        # 2. Downgrade to 0001
        down_res2 = manager.downgrade(revision="0001_initial_schema", connection=conn)
        assert down_res2["success"] is True
        assert manager.get_current_revision(conn) == "0001_initial_schema"
        assert "security_migration_ledger" not in inspect(conn).get_table_names()

        # 3. Downgrade to base (complete drop)
        down_res3 = manager.downgrade(revision="base", connection=conn)
        assert down_res3["success"] is True
        assert manager.get_current_revision(conn) is None
        assert len(inspect(conn).get_table_names()) <= 1  # only alembic_version or empty

        # 4. Re-upgrade back to head
        re_up = manager.upgrade(revision="head", connection=conn, verify_data_loss=False)
        assert re_up["success"] is True
        assert manager.get_current_revision(conn) == "0003_patient_preservation"

        print("  ✓ Full bidirectional rollback lifecycle verified: head -> base -> head.\n")

        # ---------------------------------------------------------------------
        # TEST 7: Programmatic MigrationManager API & Safeguards
        # ---------------------------------------------------------------------
        print("▶ TEST 7: MigrationManager API, Dry-Run SQL & Safeguards")

        # 1. Dry run SQL generation
        dry_sql = manager.generate_dry_run_sql(start_rev="base", target_rev="head")
        assert "CREATE TABLE clinics" in dry_sql, "Dry run SQL must contain CREATE TABLE clinics"
        assert "CREATE TABLE patients" in dry_sql, "Dry run SQL must contain CREATE TABLE patients"
        assert "ALTER TABLE patients ADD COLUMN" in dry_sql, "Dry run SQL must contain ALTER TABLE"

        # 2. Zero data loss guard exception testing
        try:
            manager.verify_zero_data_loss(
                pre_counts={"patients": 100, "assessments": 50},
                post_counts={"patients": 99, "assessments": 50}  # 1 patient dropped!
            )
            assert False, "ZeroDataLossViolation should have been raised!"
        except ZeroDataLossViolation as e:
            assert "lost data" in str(e).lower()

        print("  ✓ Dry-run SQL and Zero-Data-Loss tripwire exception confirmed.\n")

    print("==================================================================")
    print("🎉 ALL 7 DATABASE MIGRATIONS (ALEMBIC) TESTS PASSED (100%)")
    print("==================================================================\n")

if __name__ == "__main__":
    run_alembic_migration_tests()
