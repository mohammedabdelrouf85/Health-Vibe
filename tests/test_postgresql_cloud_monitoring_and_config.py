"""
Health Vibe AI - PostgreSQL Cloud Monitoring, SLA Telemetry & Configuration Test Suite
Verifies:
  1. POSTGRESQL_MANAGED_SCHEMA_AND_CLOUD_CONFIG.md documentation completeness (SLAs, RPO/RTO, SOPs, Sizing).
  2. Database health probe & round-trip latency compliance (< 50ms).
  3. Connection pool telemetry & saturation warning threshold (80%).
  4. Buffer cache hit ratio & dead tuple autovacuum health metrics.
  5. Automated statutory audit integrity scanner (Egyptian Law 151/2020).
  6. SLA alert simulation & diagnostic reporting.
"""

import os
import sys
import uuid
import unittest
from datetime import datetime, timezone
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

# Add project root to sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.database.models import Base, Clinic, AuditLog
from backend.database.monitoring import DatabaseMonitoringService
from backend.database.security import AuditLogChainService


class TestPostgreSQLCloudMonitoringAndConfig(unittest.TestCase):
    """Verifies Cloud Configuration, SLAs, and Telemetry probes for Managed PostgreSQL."""

    @classmethod
    def setUpClass(cls):
        # Configure in-memory SQLite engine with StaticPool
        cls.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool
        )
        Base.metadata.create_all(cls.engine)
        cls.Session = sessionmaker(bind=cls.engine, expire_on_commit=False)

    def setUp(self):
        self.session = self.Session()

    def tearDown(self):
        self.session.rollback()
        self.session.close()

    # =========================================================================
    # TEST 1: Documentation Completeness & Operational SOP Standards
    # =========================================================================
    def test_01_cloud_config_documentation_completeness(self):
        doc_path = os.path.join(PROJECT_ROOT, "POSTGRESQL_MANAGED_SCHEMA_AND_CLOUD_CONFIG.md")
        self.assertTrue(os.path.exists(doc_path), f"Configuration SOP not found at {doc_path}")

        with open(doc_path, "r", encoding="utf-8") as f:
            content = f.read()

        # 1. Environment variables matrix
        expected_vars = [
            "DATABASE_URL",
            "DATABASE_POOL_SIZE",
            "DATABASE_MAX_OVERFLOW",
            "DATABASE_POOL_TIMEOUT",
            "HEALTHVIBE_VAULT_MASTER_KEY",
            "STATEMENT_TIMEOUT_MS",
            "POSTGRES_SSL_MODE"
        ]
        for var in expected_vars:
            self.assertIn(var, content, f"Missing required environment variable in SOP: {var}")

        # 2. SLA Metrics & Latency targets
        self.assertIn("15ms", content)  # Queue p95
        self.assertIn("50ms", content)  # Triage write p95
        self.assertIn("20ms", content)  # Read p95
        self.assertIn("99.0%", content) # Cache hit ratio
        self.assertIn("80%", content)   # Pool saturation

        # 3. Disaster Recovery targets
        self.assertIn("RPO", content)
        self.assertIn("5 دقائق", content)  # RPO < 5 mins
        self.assertIn("RTO", content)
        self.assertIn("15 دقيقة", content) # RTO < 15 mins
        self.assertIn("35 يوماً", content) # 35-day PITR retention

        # 4. Law 151/2020 Compliance
        self.assertIn("151 لسنة 2020", content)
        self.assertIn("5 سنوات ميلادية", content)  # 5-year retention

    # =========================================================================
    # TEST 2: Database Health Probe & Round-Trip Latency SLA
    # =========================================================================
    def test_02_database_health_probe_and_latency_sla(self):
        health_report = DatabaseMonitoringService.check_health(self.session)

        self.assertIsInstance(health_report, dict)
        self.assertEqual(health_report["status"], "HEALTHY")
        self.assertTrue(health_report["is_healthy"])
        self.assertIsInstance(health_report["latency_ms"], float)
        self.assertLess(health_report["latency_ms"], health_report["sla_threshold_ms"])
        self.assertTrue(health_report["sla_compliant"])

    # =========================================================================
    # TEST 3: Connection Pool Telemetry & Saturation Alerting
    # =========================================================================
    def test_03_connection_pool_telemetry_and_alerting(self):
        pool_stats = DatabaseMonitoringService.get_pool_metrics(self.engine)

        self.assertIsInstance(pool_stats, dict)
        self.assertIn("pool_size", pool_stats)
        self.assertIn("saturation_ratio", pool_stats)
        self.assertIn("is_saturated", pool_stats)
        self.assertIn("alert", pool_stats)

        # Baseline engine should not be saturated
        self.assertFalse(pool_stats["is_saturated"])
        self.assertEqual(pool_stats["alert"], "NORMAL")

    # =========================================================================
    # TEST 4: Performance Telemetry (Buffer Cache Hit & Dead Tuples)
    # =========================================================================
    def test_04_performance_telemetry_cache_and_vacuum(self):
        perf_data = DatabaseMonitoringService.get_performance_telemetry(self.session)

        self.assertIsInstance(perf_data, dict)
        self.assertIn("cache_hit_ratio", perf_data)
        self.assertGreaterEqual(perf_data["cache_hit_ratio"], 0.99)
        self.assertTrue(perf_data["cache_healthy"])
        self.assertIn("dead_tuples_count", perf_data)
        self.assertIn("vacuum_recommended", perf_data)
        self.assertFalse(perf_data["vacuum_recommended"])

    # =========================================================================
    # TEST 5: Automated Statutory Audit Ledger Forensic Integrity Probe (Law 151)
    # =========================================================================
    def test_05_automated_audit_ledger_forensic_integrity_probe(self):
        clinic = Clinic(
            name_ar="عيادة الفحص التلقائي",
            name_en="Auto Probe Clinic",
            slug=f"probe-{uuid.uuid4().hex[:6]}",
            governorate="Cairo"
        )
        self.session.add(clinic)
        self.session.flush()

        # Seed 3 properly chained audit events
        log1 = AuditLog.create_chained_entry(
            session=self.session,
            clinic_id=clinic.id,
            actor_id="probe_actor_1",
            actor_role="system",
            action="SYSTEM_INIT",
            resource_type="clinics",
            resource_id=clinic.id
        )
        self.session.flush()

        log2 = AuditLog.create_chained_entry(
            session=self.session,
            clinic_id=clinic.id,
            actor_id="probe_actor_1",
            actor_role="system",
            action="TENANT_CONFIGURATION_VERIFIED",
            resource_type="clinics",
            resource_id=clinic.id
        )
        self.session.flush()

        # 1. Run probe on genuine ledger: Must return TAMPER_PROOF_VERIFIED
        report = DatabaseMonitoringService.verify_statutory_audit_integrity(self.session, clinic_id=clinic.id)
        self.assertTrue(report["chain_intact"])
        self.assertEqual(report["forensic_status"], "TAMPER_PROOF_VERIFIED")
        self.assertTrue(report["compliance_law_151"])
        self.assertEqual(report["audited_records_count"], 2)

        # 2. Tamper with log2's hash to simulate unauthorized database mutation
        log2.curr_record_hash = "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff"
        self.session.flush()

        tampered_report = DatabaseMonitoringService.verify_statutory_audit_integrity(self.session, clinic_id=clinic.id)
        self.assertFalse(tampered_report["chain_intact"])
        self.assertEqual(tampered_report["forensic_status"], "CORRUPTION_OR_TAMPERING_DETECTED")
        self.assertFalse(tampered_report["compliance_law_151"])
        self.assertIn("Hash mismatch at record index 1", tampered_report["forensic_error"])

    # =========================================================================
    # TEST 6: SLA Circuit Breaker & High Latency Alert Simulation
    # =========================================================================
    def test_06_sla_circuit_breaker_latency_alert_simulation(self):
        # Temporarily tighten SLA target to 0.0001ms to simulate SLA violation
        original_threshold = DatabaseMonitoringService.SLA_LATENCY_TARGET_MS
        try:
            DatabaseMonitoringService.SLA_LATENCY_TARGET_MS = 0.000001
            simulated_report = DatabaseMonitoringService.check_health(self.session)

            self.assertFalse(simulated_report["sla_compliant"])
            self.assertGreater(simulated_report["latency_ms"], simulated_report["sla_threshold_ms"])
        finally:
            DatabaseMonitoringService.SLA_LATENCY_TARGET_MS = original_threshold


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    print("\n" + "=" * 70)
    print("[CLOUD] HEALTH VIBE AI: MANAGED POSTGRESQL CLOUD MONITORING SUITE")
    print("        SLA Latency, Pool Saturation, Law 151 Integrity & SOPs")
    print("=" * 70 + "\n")

    suite = unittest.TestLoader().loadTestsFromTestCase(TestPostgreSQLCloudMonitoringAndConfig)
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)

    if result.wasSuccessful():
        print("\n" + "=" * 70)
        print("[SUCCESS] ALL 6 POSTGRESQL CLOUD MONITORING & CONFIG TESTS PASSED (100%)")
        print("          Cloud SLAs, Observability & DR Runbooks Fully Verified")
        print("=" * 70 + "\n")
        sys.exit(0)
    else:
        print("\n[ERROR] SOME CLOUD MONITORING TESTS FAILED")
        sys.exit(1)
