"""
Health Vibe AI - Database Migration Configuration & Environment Management
File: backend/database/migration_config.py

Complies with:
- Egyptian Personal Data Protection Law 151/2020 Article 12 & 14 (Integrity & Security Controls).
- HIPAA Security Rule § 164.312 (Data Integrity & In-Transit Encryption).

Features:
- Parameterized configuration from OS environment variables.
- Strict SSL enforcement for staging and production database endpoints.
- Secure URI credential masking (Zero-PHI / Zero-Secret leakage in logs and telemetry).
- Lock and statement timeout governance to prevent clinical API stalls.
"""

import os
import re
from typing import Dict, Any, Optional, Tuple
from urllib.parse import urlparse, urlunparse
from dataclasses import dataclass, field


@dataclass
class MigrationConfig:
    """
    Centralized configuration settings for Alembic migrations,
    governing telemetry, data-loss enforcement, safety locks, and cloud probes.
    """
    environment: str = field(
        default_factory=lambda: os.getenv("MIGRATION_ENV", os.getenv("ENVIRONMENT", "development")).lower()
    )
    database_url: str = field(
        default_factory=lambda: os.getenv("DATABASE_URL", "postgresql://healthvibe_app:secret@localhost:5432/healthvibe_db")
    )
    zero_data_loss_enforced: bool = field(
        default_factory=lambda: os.getenv("MIGRATION_ZERO_DATA_LOSS_ENFORCED", "true").lower() in ("true", "1", "yes")
    )
    lock_timeout_seconds: int = field(
        default_factory=lambda: int(os.getenv("MIGRATION_LOCK_TIMEOUT_SECONDS", "10"))
    )
    statement_timeout_seconds: int = field(
        default_factory=lambda: int(os.getenv("MIGRATION_STATEMENT_TIMEOUT_SECONDS", "30"))
    )
    telemetry_enabled: bool = field(
        default_factory=lambda: os.getenv("MIGRATION_TELEMETRY_ENABLED", "true").lower() in ("true", "1", "yes")
    )
    audit_logs_enabled: bool = field(
        default_factory=lambda: os.getenv("MIGRATION_AUDIT_LOGS_ENABLED", "true").lower() in ("true", "1", "yes")
    )
    ssl_require_production: bool = field(
        default_factory=lambda: os.getenv("MIGRATION_SSL_REQUIRE_PRODUCTION", "true").lower() in ("true", "1", "yes")
    )
    alert_webhook_url: Optional[str] = field(
        default_factory=lambda: os.getenv("MIGRATION_ALERT_WEBHOOK_URL")
    )
    prometheus_metrics_enabled: bool = field(
        default_factory=lambda: os.getenv("MIGRATION_PROMETHEUS_METRICS_ENABLED", "true").lower() in ("true", "1", "yes")
    )
    emergency_override_enabled: bool = field(
        default_factory=lambda: os.getenv("MIGRATION_EMERGENCY_OVERRIDE_ENABLED", "false").lower() in ("true", "1", "yes")
    )

    def is_production(self) -> bool:
        """Determines if the current runtime environment is production."""
        return self.environment in ("production", "prod")

    def is_staging_or_production(self) -> bool:
        """Determines if the environment requires production-grade security gates."""
        return self.environment in ("production", "prod", "staging", "stage")

    def get_masked_db_url(self) -> str:
        """
        Returns a scrubbed database URL with the password replaced by asterisks.
        Guarantees that credentials are never exposed in cloud logs, telemetry, or API responses.
        """
        if not self.database_url:
            return ""
        
        # Handle SQLite or local file URLs
        if self.database_url.startswith("sqlite:"):
            return self.database_url

        try:
            parsed = urlparse(self.database_url)
            if parsed.password:
                masked_netloc = parsed.netloc.replace(f":{parsed.password}@", ":****@")
            else:
                masked_netloc = parsed.netloc
            return urlunparse((
                parsed.scheme,
                masked_netloc,
                parsed.path,
                parsed.params,
                parsed.query,
                parsed.fragment
            ))
        except Exception:
            # Fallback regex masking
            return re.sub(r':([^@/]+)@', ':****@', self.database_url)

    def validate_ssl_requirements(self) -> Tuple[bool, Optional[str]]:
        """
        Verifies that production or staging database connections enforce SSL encryption in transit.
        Returns: (is_valid, error_message)
        """
        if not self.is_staging_or_production() or not self.ssl_require_production:
            return True, None

        # SQLite in-memory or file does not use network SSL
        if self.database_url.startswith("sqlite"):
            return True, None

        parsed = urlparse(self.database_url)
        query = parsed.query.lower()

        # Check for sslmode in postgresql / mysql URLs
        if "sslmode=require" in query or "sslmode=verify-full" in query or "sslmode=verify-ca" in query:
            return True, None
        
        if "ssl=true" in query:
            return True, None

        return False, (
            f"Security Violation: Environment '{self.environment}' requires encrypted database transport "
            "(sslmode=require or sslmode=verify-full) in accordance with HIPAA § 164.312 and Egyptian Law 151/2020."
        )

    def to_dict(self) -> Dict[str, Any]:
        """
        Produces a secure dictionary representation suitable for monitoring dashboards and audit ledgers.
        """
        return {
            "environment": self.environment,
            "masked_database_url": self.get_masked_db_url(),
            "zero_data_loss_enforced": self.zero_data_loss_enforced,
            "lock_timeout_seconds": self.lock_timeout_seconds,
            "statement_timeout_seconds": self.statement_timeout_seconds,
            "telemetry_enabled": self.telemetry_enabled,
            "audit_logs_enabled": self.audit_logs_enabled,
            "ssl_require_production": self.ssl_require_production,
            "alert_webhook_configured": bool(self.alert_webhook_url),
            "prometheus_metrics_enabled": self.prometheus_metrics_enabled,
            "emergency_override_enabled": self.emergency_override_enabled,
        }


# Global singleton instance
_GLOBAL_CONFIG: Optional[MigrationConfig] = None


def get_migration_config(reload: bool = False) -> MigrationConfig:
    """Retrieves or initializes the global migration configuration."""
    global _GLOBAL_CONFIG
    if _GLOBAL_CONFIG is None or reload:
        _GLOBAL_CONFIG = MigrationConfig()
    return _GLOBAL_CONFIG
