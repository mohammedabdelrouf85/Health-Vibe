"""
Health Vibe AI - FastAPI Service Configuration & Cloud Environment Settings
Settings management supporting Local Development, Staging, and Production Cloud Tiers.
"""

import os
from typing import List, Optional
from pydantic import BaseModel, Field, model_validator

class Settings(BaseModel):
    PROJECT_NAME: str = "Health Vibe AI - Clinical REST API"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))
    
    DESCRIPTION: str = (
        "منظومة Health Vibe AI للفرز السريري الذكي ومتابعة الجهاز التنفسي.\n\n"
        "Authoritative OpenAPI & Swagger REST Gateway providing headless endpoints "
        "for authentication, clinical assessments, physician triage reviews, and certified reports."
    )
    
    # Cryptographic & Security Keys
    SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "healthvibe_clinical_jwt_super_secret_key_2026")
    AES_VAULT_KEY: str = os.getenv("AES_VAULT_KEY", "healthvibe_vault_aes_256_master_key_2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    
    # CORS (Strict Domain Whitelisting)
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:4000",
        "http://127.0.0.1:4000",
        "https://healthvibe.ai",
        "https://app.healthvibe.ai",
        "https://staging.healthvibe.ai",
        "https://admin.healthvibe.ai"
    ]
    
    # Cloud Governance, SLAs & Budgeting
    SLA_P95_LATENCY_THRESHOLD_MS: float = float(os.getenv("SLA_P95_LATENCY_THRESHOLD_MS", "400.0"))
    MONTHLY_BUDGET_CAP_EGP: float = float(os.getenv("MONTHLY_BUDGET_CAP_EGP", "5000.0"))
    ENFORCE_STRICT_TENANT_ISOLATION: bool = True

    # ML Model Singleton & Shared Memory Telemetry Settings
    ML_MODEL_PRELOAD_ON_BOOT: bool = Field(default_factory=lambda: os.getenv("ML_MODEL_PRELOAD_ON_BOOT", "true").lower() in ("true", "1", "yes"))
    ML_MODEL_SYNTHETIC_WARMUP_PASSES: int = Field(default_factory=lambda: int(os.getenv("ML_MODEL_SYNTHETIC_WARMUP_PASSES", "3")))
    ML_MODEL_CALIBRATION_TEMPERATURE: float = Field(default_factory=lambda: float(os.getenv("ML_MODEL_CALIBRATION_TEMPERATURE", "1.25")))
    ML_MODEL_INTEGRITY_CHECK_ENABLED: bool = Field(default_factory=lambda: os.getenv("ML_MODEL_INTEGRITY_CHECK_ENABLED", "true").lower() in ("true", "1", "yes"))
    ML_MODEL_MAX_LATENCY_THRESHOLD_MS: float = Field(default_factory=lambda: float(os.getenv("ML_MODEL_MAX_LATENCY_THRESHOLD_MS", "15.0")))
    ML_MODEL_MEMORY_ALERT_THRESHOLD_MB: float = Field(default_factory=lambda: float(os.getenv("ML_MODEL_MEMORY_ALERT_THRESHOLD_MB", "50.0")))
    ML_MODEL_DIAGNOSTIC_AUTH_REQUIRED: bool = Field(default_factory=lambda: os.getenv("ML_MODEL_DIAGNOSTIC_AUTH_REQUIRED", "true").lower() in ("true", "1", "yes"))
    ML_MODEL_PROMETHEUS_METRICS_ENABLED: bool = Field(default_factory=lambda: os.getenv("ML_MODEL_PROMETHEUS_METRICS_ENABLED", "true").lower() in ("true", "1", "yes"))
    ML_MODEL_TAMPER_ALERT_WEBHOOK_URL: Optional[str] = Field(default_factory=lambda: os.getenv("ML_MODEL_TAMPER_ALERT_WEBHOOK_URL", None))
    
    # External Services & Databases
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./healthvibe.db")
    REDIS_URL: Optional[str] = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    SENTRY_DSN: Optional[str] = os.getenv("SENTRY_DSN", None)

    # Mobile PDF Speed, Compression & Cloud Budget Settings (< 300KB SLA)
    MAX_MOBILE_PDF_BUDGET_BYTES: int = Field(default_factory=lambda: int(os.getenv("MAX_MOBILE_PDF_BUDGET_BYTES", "307200")))
    PDF_COMPRESSION_LEVEL: int = Field(default_factory=lambda: int(os.getenv("PDF_COMPRESSION_LEVEL", "9")))
    PDF_ENABLE_FLATEDECODE: bool = Field(default_factory=lambda: os.getenv("PDF_ENABLE_FLATEDECODE", "true").lower() in ("true", "1", "yes"))
    PDF_MOBILE_CACHE_MAX_AGE_SECONDS: int = Field(default_factory=lambda: int(os.getenv("PDF_MOBILE_CACHE_MAX_AGE_SECONDS", "86400")))
    ENABLE_CLIENT_INTEGRITY_VERIFICATION: bool = Field(default_factory=lambda: os.getenv("ENABLE_CLIENT_INTEGRITY_VERIFICATION", "true").lower() in ("true", "1", "yes"))
    SLA_MOBILE_PDF_P95_LATENCY_MS: float = Field(default_factory=lambda: float(os.getenv("SLA_MOBILE_PDF_P95_LATENCY_MS", "800.0")))

    # 24/7 System Healthcheck & Subsystem Probing Configuration
    HEALTHCHECK_PROBE_TIMEOUT_SECONDS: float = Field(default_factory=lambda: float(os.getenv("HEALTHCHECK_PROBE_TIMEOUT_SECONDS", "2.0")))
    HEALTHCHECK_RATE_LIMIT_PER_MINUTE: int = Field(default_factory=lambda: int(os.getenv("HEALTHCHECK_RATE_LIMIT_PER_MINUTE", "120")))
    HEALTHCHECK_INTERNAL_KEY: str = Field(default_factory=lambda: os.getenv("HEALTHCHECK_INTERNAL_KEY", "internal-health-secret"))
    HEALTHCHECK_PROMETHEUS_ENABLED: bool = Field(default_factory=lambda: os.getenv("HEALTHCHECK_PROMETHEUS_ENABLED", "true").lower() in ("true", "1", "yes"))
    HEALTHCHECK_SLA_MAX_LATENCY_MS: float = Field(default_factory=lambda: float(os.getenv("HEALTHCHECK_SLA_MAX_LATENCY_MS", "150.0")))


    @model_validator(mode="after")
    def validate_production_hardening(self):
        """Enforces zero weak defaults in production environments"""
        if self.ENVIRONMENT == "production":
            if "super_secret_key" in self.SECRET_KEY or len(self.SECRET_KEY) < 32:
                raise ValueError("PRODUCTION SECURITY VIOLATION: JWT_SECRET_KEY must be a cryptographically strong key (at least 32 bytes).")
        return self

settings = Settings()
