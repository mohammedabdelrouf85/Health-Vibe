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
from .cardiovascular_risk import router as cardiovascular_risk_router
from .obesity_metabolic import router as obesity_metabolic_router
from .nutrition_activity import router as nutrition_activity_router
from .lipid_dyslipidemia import router as lipid_dyslipidemia_router
from .lipid_visual_interpreter import router as lipid_visual_interpreter_router
from .thrombosis_coagulation import router as thrombosis_coagulation_router
from .anticoagulation_inr_monitoring import router as anticoagulation_inr_monitoring_router
from .pulmonary_fibrosis import router as pulmonary_fibrosis_router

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
    "hypertension_router",
    "cardiovascular_risk_router",
    "obesity_metabolic_router",
    "nutrition_activity_router",
    "lipid_dyslipidemia_router",
    "lipid_visual_interpreter_router",
    "thrombosis_coagulation_router",
    "anticoagulation_inr_monitoring_router",
    "pulmonary_fibrosis_router"
]
