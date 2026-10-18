"""
Health Vibe AI - FastAPI REST Layer Master Entrypoint
Authoritative OpenAPI / Swagger Documentation & Headless Clinical Endpoints.
"""

import time
import json
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .routers import (
    auth_router,
    assessments_router,
    doctor_reviews_router,
    reports_router,
    telemetry_router,
    appointments_router,
    audit_router,
    migrations_router
)
from .routers.telemetry import record_telemetry

# OpenAPI Documentation Tags Metadata
OPENAPI_TAGS = [
    {
        "name": "1. المصادقة والجلسات (Authentication & Profile)",
        "description": "نقاط نهاية إدارة الحسابات، تسجيل الدخول المشفر بـ JWT، وفحص الصلاحيات السريرية والإدارية."
    },
    {
        "name": "2. التقييمات والفرز السريري (Assessments & Triage)",
        "description": "إدخال العلامات الحيوية (SpO2، الحرارة، معدل التنفس)، تطبيق القواعد السريرية، ورصد مؤشرات الخطر الحرج."
    },
    {
        "name": "3. مراجعات الأطباء والفرز السريري (Doctor Reviews & Triage Workspace)",
        "description": "مساحة عمل الطبيب المرخص لفحص الحالات، اعتماد التشخيصات السريرية، وإصدار الروشتة العلاجية المعتمدة."
    },
    {
        "name": "4. التقارير المعتمدة والتحقق الرقمي (Certified Reports & Verification)",
        "description": "استخراج وتوثيق التقارير الطبية المعتمدة بنظام التوقيع الرقمي، والتحقق العام عبر رمز الـ QR."
    },
    {
        "name": "5. فحص الجاهزية والنظام (System Health & Observability)",
        "description": "مؤشرات فحص جاهزية الخادم ومعدلات الاستجابة السحابية."
    },
    {
        "name": "8. إدارة ترحيل قواعد البيانات (Alembic Database Migrations)",
        "description": "إدارة وترحيل جداول قاعدة البيانات بأمان تام مع ضمان عدم فقدان بيانات المرضى، وفحص محاكاة SQL، وسجلات التدقيق الجنائي المشفرة."
    }
]

from contextlib import asynccontextmanager
from .core.ml_model import get_model_manager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Preload respiratory ML model singleton into shared memory and warm up JIT paths
    model_manager = get_model_manager()
    model_manager.preload()
    model_manager.warmup(synthetic_samples=3)
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=settings.DESCRIPTION,
    openapi_tags=OPENAPI_TAGS,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan
)

from .core.middleware import SecurityHeadersMiddleware, RateLimitMiddleware

# Security Hardening & Rate Limiting Middlewares
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware)

# CORS Middleware (Strict origin whitelist)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "Accept",
        "X-Client-Platform",
        "X-Client-Timestamp",
        "X-Request-Nonce",
        "X-Clinic-Tenant-Id",
        "X-Payload-Checksum",
        "X-Firebase-AppCheck"
    ],
    expose_headers=["X-Process-Time-Ms"]
)

# Request Timing & Telemetry Middleware
@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    process_time = round((time.time() - start_time) * 1000, 2)
    response.headers["X-Process-Time-Ms"] = str(process_time)
    
    # Record telemetry metrics for SLA p95 latency tracking
    try:
        record_telemetry(response.status_code, process_time)
    except Exception:
        pass
        
    return response

# Mount Modular Routers
app.include_router(auth_router, prefix=settings.API_V1_STR)
app.include_router(assessments_router, prefix=settings.API_V1_STR)
app.include_router(doctor_reviews_router, prefix=settings.API_V1_STR)
app.include_router(reports_router, prefix=settings.API_V1_STR)
app.include_router(telemetry_router, prefix=settings.API_V1_STR)
app.include_router(appointments_router, prefix=settings.API_V1_STR)
app.include_router(audit_router, prefix=settings.API_V1_STR)
app.include_router(migrations_router, prefix=settings.API_V1_STR)

@app.get(
    "/health",
    tags=["5. فحص الجاهزية والنظام (System Health & Observability)"],
    summary="فحص الجاهزية العام (System Health Check)",
    description="التحقق من جاهزية طبقة الـ FastAPI REST Layer ومطابقة النسخة المعتمدة وحالة نموذج الذكاء الاصطناعي."
)
@app.get(
    f"{settings.API_V1_STR}/health",
    tags=["5. فحص الجاهزية والنظام (System Health & Observability)"],
    summary="فحص الجاهزية v1 (API v1 Health Check)"
)
async def health_check():
    model_mgr = get_model_manager()
    return {
        "status": "healthy",
        "version": settings.VERSION,
        "service": "Health Vibe AI FastAPI REST Layer",
        "timestamp": time.time(),
        "ml_model": model_mgr.get_telemetry_metrics(),
        "documentation_urls": {
            "swagger_ui": "/docs",
            "redoc": "/redoc",
            "openapi_json": f"{settings.API_V1_STR}/openapi.json"
        }
    }

@app.get(
    "/health/ml-model",
    tags=["5. فحص الجاهزية والنظام (System Health & Observability)"],
    summary="فحص جاهزية نموذج تعلم الآلة المشترك (ML Model Singleton Health & Memory)",
    description="استعلام قياسات الذاكرة المشتركة للنموذج التنبؤي، ومؤشرات الجاهزية، ومعدلات الاستجابة."
)
@app.get(
    f"{settings.API_V1_STR}/health/ml-model",
    tags=["5. فحص الجاهزية والنظام (System Health & Observability)"],
    summary="فحص جاهزية نموذج تعلم الآلة v1"
)
async def ml_model_health(request: Request):
    model_mgr = get_model_manager()
    auth_header = request.headers.get("Authorization", "")
    admin_key = request.headers.get("X-Admin-Key", "")
    is_privileged = bool(auth_header.startswith("Bearer ") or admin_key)

    metrics = model_mgr.get_memory_metrics()
    if not is_privileged and metrics.get("integrity_hash"):
        sanitized_metrics = dict(metrics)
        sanitized_metrics["integrity_hash"] = f"{metrics['integrity_hash'][:8]}...[MASKED]"
    else:
        sanitized_metrics = metrics

    return {
        "status": "ready" if model_mgr.is_preloaded() else "initializing",
        "timestamp": time.time(),
        "cryptographic_integrity": metrics.get("cryptographic_integrity", "verified"),
        "metrics": sanitized_metrics
    }

def export_openapi_spec(output_path: str = None) -> str:
    """Exports the generated OpenAPI JSON specification to disk"""
    spec = app.openapi()
    target = Path(output_path or (Path(__file__).parent / "openapi.json"))
    with open(target, "w", encoding="utf-8") as f:
        json.dump(spec, f, ensure_ascii=False, indent=2)
    return str(target)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.fastapi_service.main:app", host="0.0.0.0", port=8000, reload=True)
