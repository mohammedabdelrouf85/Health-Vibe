"""
Health Vibe AI - Database Migrations Cloud Telemetry, Monitoring & Operations Test Suite
File: tests/test_database_migrations_cloud_telemetry_and_monitoring.py

Compliance:
- Egyptian Personal Data Protection Law No. 151 of 2020 (Audit Integrity & Telemetry Forensics).
- HIPAA Security Rule § 164.312 (Data Integrity Controls, Transmission Security & Activity Review).

Verifies:
1. MigrationConfig: Environment overrides, lock/statement timeouts, and parameter defaults.
2. Zero-PHI / Zero-Secret Masking: Complete redaction of database credentials in logs & URLs.
3. Strict SSL Enforcement: Validation of TLS in transit for production/staging environments.
4. Telemetry Aggregation: Tracking execution times, status counts, and clinical row counts.
5. Zero-Patient-Data-Loss Violation Metrics: Resolution counters for dropped patient records.
6. Destructive DDL Shield Metrics: Tracking intercepted DROP/TRUNCATE attempts.
7. Cloud Health Liveness/Readiness Probe: Health status payload for Kubernetes/ECS/Cloud Run.
8. Prometheus Metrics Exposition: Standard Prometheus text format (version 0.0.4).
9. FastAPI Integration: Endpoints GET /metrics, GET /cloud-health, and GET /config.
10. Alerting Rules Validation: Syntax and coverage of deployments/database-migrations-alert-rules.yaml.
"""

import sys
import os
import unittest
import json
import yaml
from unittest.mock import patch, MagicMock

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Ensure project root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.fastapi_service.main import app
from backend.fastapi_service.schemas.auth import UserProfileResponse, UserRole
from backend.fastapi_service.core.security import get_current_user
from backend.database.session import get_db
from backend.database.migration_config import MigrationConfig, get_migration_config
from backend.database.migration_telemetry import (
    MigrationTelemetryService,
    get_migration_telemetry,
    MigrationExecutionRecord
)


class TestDatabaseMigrationsCloudTelemetryAndMonitoring(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Configure in-memory SQLite database with StaticPool for router testing
        cls.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool
        )
        cls.TestingSessionLocal = sessionmaker(
            autocommit=False, autoflush=False, bind=cls.engine
        )

        def override_get_db():
            db = cls.TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        cls.mock_admin_user = UserProfileResponse(
            uid="usr_admin_telemetry_001",
            clinic_id="clinic_cairo_001",
            full_name="د. أحمد مشرف السحابة",
            email="sre-admin@healthvibe.eg",
            role=UserRole.SUPER_ADMIN,
            is_active=True
        )

        def override_get_current_user():
            return cls.mock_admin_user

        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_current_user] = override_get_current_user
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()

    def setUp(self):
        # Reset telemetry metrics prior to each test
        self.telemetry = get_migration_telemetry()
        self.telemetry.reset()

    # =========================================================================
    # 1. Configuration & Parameterization Tests
    # =========================================================================
    def test_migration_config_defaults_and_env_overrides(self):
        """Test default values and environment variable overrides for MigrationConfig."""
        default_cfg = MigrationConfig()
        self.assertEqual(default_cfg.lock_timeout_seconds, 10)
        self.assertEqual(default_cfg.statement_timeout_seconds, 30)
        self.assertTrue(default_cfg.zero_data_loss_enforced)
        self.assertTrue(default_cfg.telemetry_enabled)

        # Test environment overrides
        env_vars = {
            "MIGRATION_ENV": "production",
            "MIGRATION_LOCK_TIMEOUT_SECONDS": "15",
            "MIGRATION_STATEMENT_TIMEOUT_SECONDS": "45",
            "MIGRATION_ZERO_DATA_LOSS_ENFORCED": "true",
            "MIGRATION_ALERT_WEBHOOK_URL": "https://alerts.healthvibe.internal/webhook",
        }
        with patch.dict(os.environ, env_vars):
            custom_cfg = MigrationConfig()
            self.assertEqual(custom_cfg.environment, "production")
            self.assertTrue(custom_cfg.is_production())
            self.assertTrue(custom_cfg.is_staging_or_production())
            self.assertEqual(custom_cfg.lock_timeout_seconds, 15)
            self.assertEqual(custom_cfg.statement_timeout_seconds, 45)
            self.assertEqual(custom_cfg.alert_webhook_url, "https://alerts.healthvibe.internal/webhook")

            cfg_dict = custom_cfg.to_dict()
            self.assertTrue(cfg_dict["alert_webhook_configured"])
            self.assertEqual(cfg_dict["lock_timeout_seconds"], 15)

    def test_migration_config_masked_db_url_no_secret_leakage(self):
        """Verify that database URLs are properly masked to prevent credential leaks."""
        sensitive_urls = [
            (
                "postgresql://admin_user:UltraSuperSecretP@ssword!@db-prod.internal:5432/healthvibe_prod",
                "postgresql://admin_user:****@db-prod.internal:5432/healthvibe_prod"
            ),
            (
                "mysql://db_admin:P@ss12345@cluster.cloud.google.com:3306/healthvibe",
                "mysql://db_admin:****@cluster.cloud.google.com:3306/healthvibe"
            ),
            (
                "sqlite:///:memory:",
                "sqlite:///:memory:"
            )
        ]
        for raw_url, expected_masked in sensitive_urls:
            cfg = MigrationConfig(database_url=raw_url)
            masked = cfg.get_masked_db_url()
            self.assertEqual(masked, expected_masked)
            self.assertNotIn("UltraSuperSecretP@ssword!", masked)
            self.assertNotIn("P@ss12345", masked)

    def test_migration_config_ssl_validation_production(self):
        """Verify strict SSL/TLS enforcement in production/staging environments."""
        # Development environment allows non-SSL
        dev_cfg = MigrationConfig(
            environment="development",
            database_url="postgresql://user:pass@localhost:5432/healthvibe_dev"
        )
        is_valid, err = dev_cfg.validate_ssl_requirements()
        self.assertTrue(is_valid)
        self.assertIsNone(err)

        # Production without SSL must fail
        prod_insecure = MigrationConfig(
            environment="production",
            database_url="postgresql://user:pass@db.healthvibe.internal:5432/healthvibe_prod"
        )
        is_valid, err = prod_insecure.validate_ssl_requirements()
        self.assertFalse(is_valid)
        self.assertIn("Security Violation", err)
        self.assertIn("sslmode=require", err)

        # Production with sslmode=require passes
        prod_secure_require = MigrationConfig(
            environment="production",
            database_url="postgresql://user:pass@db.healthvibe.internal:5432/healthvibe_prod?sslmode=require"
        )
        is_valid, err = prod_secure_require.validate_ssl_requirements()
        self.assertTrue(is_valid)
        self.assertIsNone(err)

        # Production with sslmode=verify-full passes
        prod_secure_full = MigrationConfig(
            environment="production",
            database_url="postgresql://user:pass@db.healthvibe.internal:5432/healthvibe_prod?sslmode=verify-full"
        )
        is_valid, err = prod_secure_full.validate_ssl_requirements()
        self.assertTrue(is_valid)
        self.assertIsNone(err)

    # =========================================================================
    # 2. Telemetry Aggregation & Metrics Generation Tests
    # =========================================================================
    def test_telemetry_singleton_and_reset(self):
        """Verify singleton pattern and reset capability of MigrationTelemetryService."""
        telemetry_1 = get_migration_telemetry()
        telemetry_2 = get_migration_telemetry()
        self.assertIs(telemetry_1, telemetry_2)

        telemetry_1.record_destructive_ddl_attempt("DROP TABLE")
        snap = telemetry_1.get_telemetry_snapshot()
        self.assertEqual(snap["destructive_ddl_attempts_count"], 1)

        telemetry_1.reset()
        clean_snap = telemetry_1.get_telemetry_snapshot()
        self.assertEqual(clean_snap["destructive_ddl_attempts_count"], 0)

    def test_telemetry_prometheus_exposition_format(self):
        """Verify generation of standard Prometheus metrics exposition format (v0.0.4)."""
        self.telemetry.record_migration_completion(
            revision="0001_initial_managed_schema",
            duration_seconds=1.452,
            success=True,
            row_counts={"patients": 150, "clinics": 4, "users": 25}
        )
        self.telemetry.record_migration_completion(
            revision="0002_security_rls",
            duration_seconds=0.825,
            success=True,
            row_counts={"patients": 150, "clinics": 4, "users": 25}
        )
        self.telemetry.set_current_revision_info("0002_security_rls", is_head=True)

        prom_text = self.telemetry.generate_prometheus_metrics()

        # Check standard Prometheus headers
        self.assertIn("# HELP alembic_migration_execution_total", prom_text)
        self.assertIn("# TYPE alembic_migration_execution_total counter", prom_text)
        self.assertIn('alembic_migration_execution_total{environment="development",status="success"} 2', prom_text)
        self.assertIn('alembic_migration_execution_total{environment="development",status="failure"} 0', prom_text)

        # Check gauges
        self.assertIn("# HELP alembic_audit_chain_intact", prom_text)
        self.assertIn('alembic_audit_chain_intact{environment="development"} 1', prom_text)
        self.assertIn('alembic_clinical_records_count{environment="development",table="patients"} 150', prom_text)
        self.assertIn('alembic_migration_last_duration_seconds{environment="development",revision="0002_security_rls"} 0.825', prom_text)

    def test_telemetry_data_loss_violation_and_ddl_tracking(self):
        """Verify tracking of Zero-Patient-Data-Loss violations and destructive DDL incidents."""
        self.telemetry.record_data_loss_violation("patients", pre_count=100, post_count=98)
        self.telemetry.record_data_loss_violation("patients", pre_count=98, post_count=97)
        self.telemetry.record_destructive_ddl_attempt("DROP TABLE")
        self.telemetry.record_destructive_ddl_attempt("TRUNCATE")
        self.telemetry.record_lock_timeout_incident()

        snap = self.telemetry.get_telemetry_snapshot()
        self.assertEqual(snap["zero_data_loss_violations_count"], 2)
        self.assertEqual(snap["zero_data_loss_violations_by_table"]["patients"], 2)
        self.assertEqual(snap["destructive_ddl_attempts_count"], 2)
        self.assertEqual(snap["destructive_ddl_attempts_by_op"]["DROP TABLE"], 1)
        self.assertEqual(snap["destructive_ddl_attempts_by_op"]["TRUNCATE"], 1)
        self.assertEqual(snap["lock_timeout_incidents"], 1)

        # Verify representation in Prometheus metrics text
        prom_text = self.telemetry.generate_prometheus_metrics()
        self.assertIn('alembic_migration_zero_data_loss_violations_total{environment="development",table="patients"} 2', prom_text)
        self.assertIn('alembic_destructive_ddl_attempts_total{environment="development",operation="DROP TABLE"} 1', prom_text)
        self.assertIn('alembic_migration_lock_timeouts_total{environment="development"} 1', prom_text)

    def test_telemetry_cloud_health_liveness_readiness_probe(self):
        """Verify Kubernetes and cloud liveness/readiness probe health evaluations."""
        # Initially healthy
        health = self.telemetry.get_cloud_health_summary()
        self.assertEqual(health["status"], "UP")
        self.assertEqual(health["checks"]["audit_ledger_integrity"], "PASS")
        self.assertEqual(health["checks"]["patient_data_preservation"], "PASS")
        self.assertEqual(health["checks"]["schema_synchronization"], "PASS")

        # Simulate audit chain break -> status becomes DEGRADED
        self.telemetry.record_audit_chain_status(False)
        degraded_health = self.telemetry.get_cloud_health_summary()
        self.assertEqual(degraded_health["status"], "DEGRADED")
        self.assertEqual(degraded_health["checks"]["audit_ledger_integrity"], "FAIL")

        # Restore audit chain and simulate schema drift
        self.telemetry.record_audit_chain_status(True)
        self.telemetry.record_schema_drift("assessments", True)
        drift_health = self.telemetry.get_cloud_health_summary()
        self.assertEqual(drift_health["status"], "DEGRADED")
        self.assertEqual(drift_health["checks"]["schema_synchronization"], "FAIL")

    # =========================================================================
    # 3. FastAPI REST Endpoints Tests
    # =========================================================================
    def test_fastapi_endpoint_metrics_prometheus(self):
        """Test GET /api/v1/migrations/metrics?format=prometheus returns standard exposition text."""
        self.telemetry.record_migration_completion("0001_initial_managed_schema", 0.5, True)
        response = self.client.get("/api/v1/migrations/metrics?format=prometheus")
        self.assertEqual(response.status_code, 200)
        self.assertIn("text/plain", response.headers["content-type"])
        self.assertIn("alembic_migration_execution_total", response.text)

    def test_fastapi_endpoint_metrics_json(self):
        """Test GET /api/v1/migrations/metrics?format=json returns structured telemetry snapshot."""
        self.telemetry.record_migration_completion("0001_initial_managed_schema", 0.5, True)
        response = self.client.get("/api/v1/migrations/metrics?format=json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("application/json", response.headers["content-type"])
        data = response.json()
        self.assertEqual(data["successful_executions"], 1)
        self.assertIn("environment", data)
        self.assertIn("uptime_seconds", data)

    def test_fastapi_endpoint_cloud_health(self):
        """Test GET /api/v1/migrations/cloud-health returns cloud health payload."""
        response = self.client.get("/api/v1/migrations/cloud-health")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("status", data)
        self.assertEqual(data["checks"]["database_connectivity"], "CONNECTED")
        self.assertIn(data["status"], ["UP", "DEGRADED"])

    def test_fastapi_endpoint_config_introspection(self):
        """Test GET /api/v1/migrations/config returns masked configuration settings."""
        response = self.client.get("/api/v1/migrations/config")
        self.assertEqual(response.status_code, 200)
        cfg = response.json()
        self.assertIn("environment", cfg)
        self.assertIn("masked_database_url", cfg)
        self.assertTrue(cfg["zero_data_loss_enforced"])
        self.assertIsInstance(cfg["lock_timeout_seconds"], int)

    # =========================================================================
    # 4. Prometheus Alerting Rules YAML Syntax & Coverage Tests
    # =========================================================================
    def test_prometheus_alerting_rules_syntax_and_coverage(self):
        """Verify deployments/database-migrations-alert-rules.yaml syntax and rules."""
        rules_path = os.path.join(PROJECT_ROOT, "deployments", "database-migrations-alert-rules.yaml")
        self.assertTrue(os.path.exists(rules_path), f"Alert rules file missing at: {rules_path}")

        with open(rules_path, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f)

        self.assertIn("groups", data)
        group = data["groups"][0]
        self.assertEqual(group["name"], "healthvibe_database_migrations_alerts")
        rules = group["rules"]

        expected_alerts = [
            "AlembicMigrationDataLossViolation",
            "AlembicAuditChainBroken",
            "AlembicDestructiveDDLBlocked",
            "AlembicMigrationExecutionFailed",
            "AlembicMigrationLockTimeoutExceeded",
            "AlembicSchemaDriftDetected",
            "AlembicMigrationDurationSpike",
            "AlembicDatabaseUnsyncedPendingMigrations"
        ]

        found_alerts = [r["alert"] for r in rules]
        for expected in expected_alerts:
            self.assertIn(expected, found_alerts, f"Expected alert '{expected}' missing from alert rules YAML.")

        # Validate that critical alerts have P1_CRITICAL severity and runbooks
        p1_alerts = [
            "AlembicMigrationDataLossViolation",
            "AlembicAuditChainBroken",
            "AlembicDestructiveDDLBlocked",
            "AlembicMigrationExecutionFailed"
        ]
        for rule in rules:
            if rule["alert"] in p1_alerts:
                self.assertEqual(rule["labels"]["severity"], "P1_CRITICAL")
                self.assertIn("runbook_url", rule["annotations"])


if __name__ == "__main__":
    unittest.main()
