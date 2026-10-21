"""
Health Vibe AI - FastAPI Routers Package
"""

from .auth import router as auth_router
from .assessments import router as assessments_router
from .doctor_reviews import router as doctor_reviews_router
from .reports import router as reports_router
from .telemetry import router as telemetry_router
from .appointments import appointments_router
from .audit import audit_router
from .migrations import migrations_router
from .health import health_router
from .diabetes import router as diabetes_router
from .hypertension import router as hypertension_router

__all__ = [
    "auth_router",
    "assessments_router",
    "doctor_reviews_router",
    "reports_router",
    "telemetry_router",
    "appointments_router",
    "audit_router",
    "migrations_router",
    "health_router",
    "diabetes_router",
    "hypertension_router"
]
