"""
Health Vibe AI - Managed Database Package
SQLAlchemy 2.0 ORM Models, Session Factory, and Schema Management.
"""

from .models import (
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
from .session import get_db, init_db, engine, SessionLocal
from .security import (
    VaultEncryptionService,
    AuditLogChainService,
    TamperDetectedException,
    set_tenant_session_context,
    default_vault_service
)
from .monitoring import DatabaseMonitoringService

__all__ = [
    "Base",
    "Clinic",
    "User",
    "Doctor",
    "Patient",
    "Assessment",
    "Review",
    "Report",
    "Appointment",
    "AuditLog",
    "get_db",
    "init_db",
    "engine",
    "SessionLocal",
    "VaultEncryptionService",
    "AuditLogChainService",
    "TamperDetectedException",
    "set_tenant_session_context",
    "default_vault_service",
    "DatabaseMonitoringService"
]
