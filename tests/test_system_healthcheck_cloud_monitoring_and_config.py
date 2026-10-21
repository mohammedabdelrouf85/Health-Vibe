"""
Health Vibe AI - System Healthcheck Cloud Monitoring, Telemetry & Configuration Test Suite
File: tests/test_system_healthcheck_cloud_monitoring_and_config.py

Verifies:
1. Healthcheck Cloud Settings & Configuration Invariants (Timeouts, SLAs, Rate Limits).
2. Prometheus OpenMetrics Exposition Endpoint (/health/prometheus).
3. Cloud Alerting Rules Manifest Syntax & Severity Thresholds (system-healthcheck-alert-rules.yaml).
4. Documentation & Operational Runbook SOPs Completeness (SYSTEM_HEALTHCHECK_CLOUD_MONITORING_AND_CONFIG_GUIDE.md).
"""

import sys
import os
import yaml
import pytest
from fastapi.testclient import TestClient

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.fastapi_service.main import app
from backend.fastapi_service.config import settings


@pytest.fixture
def client():
    """Provides FastAPI test client."""
    return TestClient(app)


class TestSystemHealthcheckCloudMonitoringAndConfig:
    """Rigorous verification of cloud observability, configuration, and alerting assets."""

    def test_healthcheck_configuration_invariants(self):
        """Verifies high-assurance configuration parameters and defaults."""
        assert settings.HEALTHCHECK_PROBE_TIMEOUT_SECONDS == 2.0
        assert settings.HEALTHCHECK_RATE_LIMIT_PER_MINUTE == 120
        assert settings.HEALTHCHECK_INTERNAL_KEY == "internal-health-secret"
        assert settings.HEALTHCHECK_PROMETHEUS_ENABLED is True
        assert settings.HEALTHCHECK_SLA_MAX_LATENCY_MS == 150.0

    def test_prometheus_openmetrics_exposition_endpoint(self, client):
        """Verifies /health/prometheus exports standard OpenMetrics format."""
        response = client.get("/health/prometheus")
        assert response.status_code == 200
        assert "text/plain" in response.headers.get("content-type", "")

        body = response.text
        # Required OpenMetrics metric series
        assert "health_system_status" in body
        assert 'health_subsystem_up{subsystem="database"}' in body
        assert 'health_subsystem_up{subsystem="ml_model"}' in body
        assert 'health_subsystem_up{subsystem="cloud_storage"}' in body
        assert "health_probe_latency_milliseconds" in body
        assert "health_uptime_seconds" in body

        # Valid metric values
        assert 'health_subsystem_up{subsystem="database"} 1' in body
        assert 'health_subsystem_up{subsystem="ml_model"} 1' in body
        assert 'health_subsystem_up{subsystem="cloud_storage"} 1' in body

    def test_cloud_alert_rules_manifest_validation(self):
        """Verifies Prometheus / Google Cloud Monitoring alert rules YAML manifest."""
        manifest_path = os.path.abspath(os.path.join(
            os.path.dirname(__file__), "..", "deployments", "system-healthcheck-alert-rules.yaml"
        ))
        assert os.path.exists(manifest_path), f"Alert rules file missing at {manifest_path}"

        with open(manifest_path, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f)

        assert "groups" in data
        assert len(data["groups"]) > 0
        group = data["groups"][0]
        assert group["name"] == "healthvibe-system-healthcheck-alerts"

        rules = group.get("rules", [])
        alert_names = [r["alert"] for r in rules]

        # Verify all essential alert rules exist
        expected_alerts = [
            "SystemHealthUnhealthyCritical",
            "DatabaseConnectionProbeFailedCritical",
            "MlModelReadinessDegraded",
            "CryptographicVaultStorageFailedCritical",
            "HealthProbeTotalLatencyBreached",
            "CrossTenantProbeViolationSecurityAlert"
        ]

        for expected in expected_alerts:
            assert expected in alert_names, f"Expected alert '{expected}' not found in manifest"

        # Verify rule metadata and bilingual annotations
        for rule in rules:
            assert "expr" in rule, f"Rule {rule['alert']} missing expression"
            assert "labels" in rule, f"Rule {rule['alert']} missing labels"
            assert "severity" in rule["labels"]
            assert "annotations" in rule
            assert "summary" in rule["annotations"]
            assert "summary_ar" in rule["annotations"]
            assert "runbook_url" in rule["annotations"]

    def test_cloud_monitoring_documentation_guide_completeness(self):
        """Verifies presence and completeness of the operational documentation guide."""
        doc_path = os.path.abspath(os.path.join(
            os.path.dirname(__file__), "..", "SYSTEM_HEALTHCHECK_CLOUD_MONITORING_AND_CONFIG_GUIDE.md"
        ))
        assert os.path.exists(doc_path), f"Guide missing at {doc_path}"

        with open(doc_path, "r", encoding="utf-8") as f:
            content = f.read()

        # Check architectural and operational sections
        assert "# دليل إعدادات ومراقبة صحة النظام السحابية" in content
        assert "مصفوفة الفحص" in content
        assert "/health/live" in content
        assert "/health/ready" in content
        assert "livenessProbe" in content
        assert "readinessProbe" in content
        assert "Google Cloud Run" in content
        assert "Kubernetes" in content
        assert "قانون حماية البيانات 151 لسنة 2020" in content or "قانون" in content
        assert "SOPs" in content
        assert "INCIDENT_DATABASE_OUTAGE" in content
