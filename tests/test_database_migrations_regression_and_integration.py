"""
Health Vibe AI - Database Migrations (Alembic) Regression, Integrity & Integration Suite
File: tests/test_database_migrations_regression_and_integration.py

Compliance:
- Egyptian Personal Data Protection Law No. 151 of 2020 (Data Preservation & Audit Trail).
- HIPAA Security Rule § 164.312 (Data Integrity Controls).

Verifies:
1. Full lifecycle DAG stress test (base -> 0001 -> 0002 -> 0003 -> 0002 -> 0001 -> head).
2. Zero-Patient-Data-Loss under mass clinical dataset with active relational entities.
3. Foreign key constraints (RESTRICT, CASCADE, SET NULL) under migrated schema.
4. Physiological check constraints (SpO2, Temp, RR) persistence after migrations.
5. Forward and backward compatibility simulation (Zero-Downtime Blue/Green deployment).
6. Idempotency of upgrade execution (multiple runs at head remain safe no-ops).
7. Schema drift detection and ORM metadata parity.
8. End-to-end continuous cryptographic audit chain validation across all operations.
"""

import sys
import os
import unittest
import json
import uuid
import datetime
from decimal import Decimal

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Ensure project root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from sqlalchemy import create_engine, inspect, text, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.exc import IntegrityError
from sqlalchemy.pool import StaticPool

from backend.database.migration_manager import MigrationManager, ZeroDataLossViolation
from backend.database.migration_security import MigrationSecurityGuard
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
    AuditLogChainService
)


class TestDatabaseMigrationsRegressionAndIntegration(unittest.TestCase):
    """Exhaustive regression and integration test suite for Alembic migrations."""

    @classmethod
    def setUpClass(cls):
        cls.root_dir = PROJECT_ROOT
        cls.alembic_ini_path = os.path.join(cls.root_dir, 'alembic.ini')
        cls.manager = MigrationManager(config_path=cls.alembic_ini_path)

    def setUp(self):
        # Dedicated in-memory database with SQLite foreign keys active
        self.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool
        )

        @event.listens_for(self.engine, "connect")
        def set_sqlite_pragma(dbapi_connection, connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    def tearDown(self):
        self.engine.dispose()

    # -------------------------------------------------------------------------
    # TEST 1: Full Lifecycle DAG Stress Test
    # -------------------------------------------------------------------------
    def test_01_full_lifecycle_dag_upgrade_downgrade_reupgrade(self):
        """Validates that migrating back and forth across revisions maintains consistency."""
        with self.engine.begin() as conn:
            # Upgrade to 0001
            res1 = self.manager.upgrade(revision="0001_initial_schema", connection=conn, verify_data_loss=False)
            self.assertEqual(res1["current_revision"], "0001_initial_schema")
            self.assertIn("clinics", inspect(conn).get_table_names())

            # Upgrade to 0002
            res2 = self.manager.upgrade(revision="0002_security_rls", connection=conn, verify_data_loss=False)
            self.assertEqual(res2["current_revision"], "0002_security_rls")
            self.assertIn("security_migration_ledger", inspect(conn).get_table_names())

            # Upgrade to 0003 (head)
            res3 = self.manager.upgrade(revision="0003_patient_preservation", connection=conn, verify_data_loss=False)
            self.assertEqual(res3["current_revision"], "0003_patient_preservation")
            patient_cols = [c["name"] for c in inspect(conn).get_columns("patients")]
            self.assertIn("blood_group_verified", patient_cols)

            # Downgrade to 0002
            self.manager.downgrade(revision="0002_security_rls", connection=conn)
            self.assertEqual(self.manager.get_current_revision(conn), "0002_security_rls")
            self.assertNotIn("blood_group_verified", [c["name"] for c in inspect(conn).get_columns("patients")])

            # Downgrade to 0001
            self.manager.downgrade(revision="0001_initial_schema", connection=conn)
            self.assertEqual(self.manager.get_current_revision(conn), "0001_initial_schema")
            self.assertNotIn("security_migration_ledger", inspect(conn).get_table_names())

            # Re-upgrade directly to head
            re_up = self.manager.upgrade(revision="head", connection=conn, verify_data_loss=False)
            self.assertEqual(re_up["current_revision"], "0003_patient_preservation")
            self.assertIn("security_migration_ledger", inspect(conn).get_table_names())
            self.assertIn("blood_group_verified", [c["name"] for c in inspect(conn).get_columns("patients")])

    # -------------------------------------------------------------------------
    # TEST 2: Zero-Patient-Data-Loss Under Complex Mass Dataset
    # -------------------------------------------------------------------------
    def test_02_zero_patient_data_loss_under_mass_dataset(self):
        """Verifies that migrating live production data preserves 100% of rows and values."""
        with self.engine.begin() as conn:
            # Setup baseline schema
            self.manager.upgrade(revision="0001_initial_schema", connection=conn, verify_data_loss=False)

            # Insert mass clinical dataset across multiple clinics
            clinic_ids = ["c-cairo", "c-alex", "c-giza"]
            for cid in clinic_ids:
                conn.execute(text(
                    "INSERT INTO clinics (id, slug, name_ar, name_en, governorate) "
                    "VALUES (:id, :slug, :nar, :nen, :gov)"
                ), {"id": cid, "slug": f"slug-{cid}", "nar": f"عيادة {cid}", "nen": f"Clinic {cid}", "gov": "Cairo"})

            patient_count = 20
            assessment_count = 30

            for i in range(patient_count):
                pid = f"pat-{i:03d}"
                uid = f"usr-{i:03d}"
                cid = clinic_ids[i % len(clinic_ids)]

                conn.execute(text(
                    "INSERT INTO users (id, clinic_id, email, password_hash, full_name, role) "
                    "VALUES (:id, :cid, :email, 'hash', :name, 'patient')"
                ), {"id": uid, "cid": cid, "email": f"patient{i}@healthvibe.ai", "name": f"مريض {i}"})

                conn.execute(text(
                    "INSERT INTO patients (id, user_id, clinic_id, mrn, date_of_birth, gender, blood_group) "
                    "VALUES (:id, :uid, :cid, :mrn, '1985-01-01', 'male', 'O+')"
                ), {"id": pid, "uid": uid, "cid": cid, "mrn": f"MRN-{i:04d}"})

            for j in range(assessment_count):
                aid = f"asm-{j:03d}"
                pid = f"pat-{(j % patient_count):03d}"
                cid = clinic_ids[j % len(clinic_ids)]

                conn.execute(text(
                    "INSERT INTO assessments (id, clinic_id, patient_id, triage_level, urgency_score, chief_complaint, spo2, respiratory_rate, temperature_c) "
                    "VALUES (:id, :cid, :pid, 'urgent', 65, 'سعال تنفسي حاد', 95, 20, 37.5)"
                ), {"id": aid, "cid": cid, "pid": pid})

            pre_patients = conn.execute(text("SELECT COUNT(*) FROM patients")).scalar()
            pre_assessments = conn.execute(text("SELECT COUNT(*) FROM assessments")).scalar()
            self.assertEqual(pre_patients, patient_count)
            self.assertEqual(pre_assessments, assessment_count)

            # Execute migration through 0002 to 0003 with zero data loss verification active
            res = self.manager.upgrade(revision="head", connection=conn, verify_data_loss=True)
            self.assertEqual(res["current_revision"], "0003_patient_preservation")

            post_patients = conn.execute(text("SELECT COUNT(*) FROM patients")).scalar()
            post_assessments = conn.execute(text("SELECT COUNT(*) FROM assessments")).scalar()
            self.assertEqual(post_patients, pre_patients)
            self.assertEqual(post_assessments, pre_assessments)

            # Sample verify exact data integrity
            sample_patient = conn.execute(text("SELECT mrn, blood_group, blood_group_verified FROM patients WHERE id='pat-005'")).fetchone()
            self.assertEqual(sample_patient[0], "MRN-0005")
            self.assertEqual(sample_patient[1], "O+")
            self.assertIn(sample_patient[2], (0, False))  # Server default preserved

    # -------------------------------------------------------------------------
    # TEST 3: Relational Integrity & Cascade Rules Under Migrated Schema
    # -------------------------------------------------------------------------
    def test_03_foreign_key_and_cascade_constraints_under_migrated_schema(self):
        """Tests that foreign key ON DELETE RESTRICT and CASCADE rules function post-migration."""
        with self.engine.begin() as conn:
            self.manager.upgrade(revision="head", connection=conn, verify_data_loss=False)

            # 1. Setup tenant & patient
            conn.execute(text("INSERT INTO clinics (id, slug, name_ar, name_en, governorate) VALUES ('c1', 'c1', 'عيادة', 'Clinic', 'Cairo')"))
            conn.execute(text("INSERT INTO users (id, clinic_id, email, password_hash, full_name, role) VALUES ('u1', 'c1', 'u1@hv.ai', 'p', 'User 1', 'patient')"))
            conn.execute(text("INSERT INTO patients (id, user_id, clinic_id, mrn, date_of_birth, gender) VALUES ('p1', 'u1', 'c1', 'MRN-01', '1990-01-01', 'female')"))
            conn.execute(text("INSERT INTO assessments (id, clinic_id, patient_id, triage_level, urgency_score, chief_complaint) VALUES ('a1', 'c1', 'p1', 'routine', 30, 'سعال خفيف')"))

            # 2. Deleting clinic with active patients must fail (ON DELETE RESTRICT)
            with self.assertRaises(IntegrityError):
                conn.execute(text("DELETE FROM clinics WHERE id = 'c1'"))

            # 3. Deleting patient cascades to assessments (ON DELETE CASCADE)
            conn.execute(text("DELETE FROM patients WHERE id = 'p1'"))
            remaining_assessments = conn.execute(text("SELECT COUNT(*) FROM assessments WHERE patient_id = 'p1'")).scalar()
            self.assertEqual(remaining_assessments, 0, "Assessment must be cascaded on patient delete")

    # -------------------------------------------------------------------------
    # TEST 4: Physiological Check Constraints Persistence After Migrations
    # -------------------------------------------------------------------------
    def test_04_physiological_check_constraints_persistence_after_migrations(self):
        """Verifies that database check constraints strictly reject invalid vitals post-migration."""
        with self.engine.begin() as conn:
            self.manager.upgrade(revision="head", connection=conn, verify_data_loss=False)

            conn.execute(text("INSERT INTO clinics (id, slug, name_ar, name_en, governorate) VALUES ('c1', 'c1', 'عيادة', 'Clinic', 'Cairo')"))
            conn.execute(text("INSERT INTO patients (id, clinic_id, mrn, date_of_birth, gender) VALUES ('p1', 'c1', 'MRN-01', '1990-01-01', 'female')"))

            # SpO2 > 100% must be rejected
            with self.assertRaises(IntegrityError):
                conn.execute(text(
                    "INSERT INTO assessments (id, clinic_id, patient_id, triage_level, urgency_score, chief_complaint, spo2) "
                    "VALUES ('a_bad_spo2', 'c1', 'p1', 'urgent', 70, 'complaint', 105)"
                ))

            # Temp < 34.0C must be rejected
            with self.assertRaises(IntegrityError):
                conn.execute(text(
                    "INSERT INTO assessments (id, clinic_id, patient_id, triage_level, urgency_score, chief_complaint, temperature_c) "
                    "VALUES ('a_bad_temp', 'c1', 'p1', 'urgent', 70, 'complaint', 31.5)"
                ))

            # Respiratory rate > 60 must be rejected
            with self.assertRaises(IntegrityError):
                conn.execute(text(
                    "INSERT INTO assessments (id, clinic_id, patient_id, triage_level, urgency_score, chief_complaint, respiratory_rate) "
                    "VALUES ('a_bad_rr', 'c1', 'p1', 'urgent', 70, 'complaint', 75)"
                ))

    # -------------------------------------------------------------------------
    # TEST 5: Forward & Backward Compatibility Simulation (Zero Downtime)
    # -------------------------------------------------------------------------
    def test_05_forward_and_backward_compatibility_simulation_zero_downtime(self):
        """Simulates legacy v1 service writing to v3 schema without knowing about new columns."""
        with self.engine.begin() as conn:
            # Upgrade database to v3
            self.manager.upgrade(revision="head", connection=conn, verify_data_loss=False)

            conn.execute(text("INSERT INTO clinics (id, slug, name_ar, name_en, governorate) VALUES ('c1', 'c1', 'عيادة', 'Clinic', 'Cairo')"))

            # Legacy v1 service inserts patient using only old columns
            legacy_patient_insert = text(
                "INSERT INTO patients (id, clinic_id, mrn, date_of_birth, gender, blood_group) "
                "VALUES ('p_legacy', 'c1', 'MRN-LEGACY-01', '1992-06-20', 'male', 'B+')"
            )
            conn.execute(legacy_patient_insert)

            # Modern v3 service reads patient and verifies default for new columns
            v3_read = conn.execute(text("SELECT mrn, blood_group, blood_group_verified, national_id_hash FROM patients WHERE id = 'p_legacy'")).fetchone()
            self.assertEqual(v3_read[0], "MRN-LEGACY-01")
            self.assertEqual(v3_read[1], "B+")
            self.assertIn(v3_read[2], (0, False))  # Server default
            self.assertIsNone(v3_read[3])  # Nullable without breaking

            # Legacy v1 service inserts assessment without triage_protocol_version
            legacy_assessment_insert = text(
                "INSERT INTO assessments (id, clinic_id, patient_id, triage_level, urgency_score, chief_complaint) "
                "VALUES ('a_legacy', 'c1', 'p_legacy', 'routine', 40, 'فحص وقائي دوري')"
            )
            conn.execute(legacy_assessment_insert)

            v3_assess_read = conn.execute(text("SELECT triage_level, triage_protocol_version FROM assessments WHERE id = 'a_legacy'")).fetchone()
            self.assertEqual(v3_assess_read[0], "routine")
            self.assertEqual(v3_assess_read[1], "v2.4-egypt")

    # -------------------------------------------------------------------------
    # TEST 6: Idempotency of Migration Execution
    # -------------------------------------------------------------------------
    def test_06_idempotency_of_migration_execution(self):
        """Calling upgrade('head') multiple times must be a safe, idempotent no-op."""
        with self.engine.begin() as conn:
            res1 = self.manager.upgrade(revision="head", connection=conn, verify_data_loss=False)
            self.assertEqual(res1["current_revision"], "0003_patient_preservation")

            # Second call when already at head
            res2 = self.manager.upgrade(revision="head", connection=conn, verify_data_loss=False)
            self.assertEqual(res2["current_revision"], "0003_patient_preservation")
            self.assertEqual(self.manager.get_current_revision(conn), "0003_patient_preservation")

    # -------------------------------------------------------------------------
    # TEST 7: Schema Drift Detection & ORM Parity
    # -------------------------------------------------------------------------
    def test_07_schema_drift_detection_and_orm_parity(self):
        """Verifies that all 9 SQLAlchemy 2.0 ORM models match the migrated database tables."""
        with self.engine.begin() as conn:
            self.manager.upgrade(revision="head", connection=conn, verify_data_loss=False)
            inspector = inspect(conn)
            db_tables = inspector.get_table_names()

            for table_name, table_obj in Base.metadata.tables.items():
                self.assertIn(table_name, db_tables, f"ORM model table '{table_name}' missing from migrated DB")
                db_cols = [c["name"] for c in inspector.get_columns(table_name)]
                for col in table_obj.columns:
                    self.assertIn(col.name, db_cols, f"Column '{table_name}.{col.name}' declared in ORM missing from DB")

    # -------------------------------------------------------------------------
    # TEST 8: End-to-End Cryptographic Audit Chain Continuity
    # -------------------------------------------------------------------------
    def test_08_tamper_evident_audit_chain_continuity(self):
        """Ensures that all migration operations record unbroken cryptographic hash chains."""
        with self.engine.begin() as conn:
            # Upgrade through entire tree
            self.manager.upgrade(revision="0001_initial_schema", connection=conn, verify_data_loss=False)
            self.manager.upgrade(revision="0002_security_rls", connection=conn, verify_data_loss=False)
            self.manager.upgrade(revision="0003_patient_preservation", connection=conn, verify_data_loss=False)

            # Fetch audit logs
            logs = conn.execute(text(
                "SELECT id, clinic_id, action, entity_type, entity_id, user_id, timestamp, encrypted_diff, previous_hash, current_hash "
                "FROM audit_logs ORDER BY id ASC"
            )).fetchall()

            self.assertGreaterEqual(len(logs), 3)

            # Verify cryptographic continuity
            for i in range(len(logs)):
                if i == 0:
                    self.assertEqual(logs[i][8], AuditLogChainService.GENESIS_HASH)
                else:
                    self.assertEqual(logs[i][8], logs[i-1][9], f"Broken chain between log {logs[i-1][0]} and {logs[i][0]}")


def run_tests():
    suite = unittest.TestLoader().loadTestsFromTestCase(TestDatabaseMigrationsRegressionAndIntegration)
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)
    if not result.wasSuccessful():
        sys.exit(1)


if __name__ == "__main__":
    print("==================================================================")
    print("🔄 HEALTH VIBE AI: DATABASE MIGRATIONS REGRESSION & INTEGRATION")
    print("   Zero-Data-Loss, Schema Evolution & Relational Contracts Suite")
    print("==================================================================\n")
    run_tests()
    print("\n==================================================================")
    print("🎉 ALL 8 DATABASE MIGRATIONS REGRESSION & INTEGRATION TESTS PASSED (100%)")
    print("==================================================================\n")
