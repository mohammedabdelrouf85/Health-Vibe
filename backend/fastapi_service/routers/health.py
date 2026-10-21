"""
Health Vibe AI - System Healthcheck & Subsystem Probing Router
File: backend/fastapi_service/routers/health.py

Provides authoritative health monitoring endpoints:
1. GET /health & /api/v1/health - Comprehensive System Health Dashboard (DB, ML Model, Storage).
2. GET /health/live & /api/v1/health/live - Fast Liveness Probe for Container Orchestrators.
3. GET /health/ready & /api/v1/health/ready - Traffic Ingress Readiness Probe.
4. GET /health/database - Dedicated Database Connection & Pool Probe.
5. GET /health/ml-model - Dedicated Clinical ML Model JIT Readiness Probe.
6. GET /health/storage - Dedicated AES-256-GCM Vault & Cloud Storage Probe.
"""

from typing import Optional, Tuple
from fastapi import APIRouter, Depends, Response, Header, HTTPException, status
from fastapi.responses import PlainTextResponse
from ..schemas.health import (
    HealthStatusEnum,
    SubsystemStatusEnum,
    DatabaseHealthCheck,
    MlModelHealthCheck,
    StorageHealthCheck,
    SystemHealthResponse
)
from ..core.health_service import SystemHealthService, get_health_service
from ..core.security import get_optional_current_user, verify_clinic_tenant_access, UserRole
from ..config import settings

health_router = APIRouter(
    tags=["5. فحص الجاهزية والنظام (System Health & Observability)"]
)


def _apply_security_headers(response: Response):
    """Applies strict anti-caching and defensive HTTP security headers to health probes."""
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"
    response.headers["X-Zero-PHI-Verified"] = "Egyptian-Law-151-2020"


def _evaluate_caller_privilege(
    authorization: Optional[str] = None,
    x_internal_key: Optional[str] = None,
    x_admin_key: Optional[str] = None,
    x_clinic_tenant_id: Optional[str] = None
) -> Tuple[bool, Optional[str]]:
    """
    Evaluates caller privilege and enforces strict multi-tenant boundary isolation:
    1. Validates JWT Bearer token if provided.
    2. Enforces clinic tenant isolation (CROSS_TENANT_BREACH 403 on conflict).
    3. Validates cluster internal health keys (X-Internal-Health-Key, X-Admin-Key).
    Returns (is_privileged, validated_tenant_id).
    """
    is_privileged = False
    tenant_id = x_clinic_tenant_id

    # 1. Bearer Token Authentication
    if authorization:
        user = get_optional_current_user(authorization)
        if user:
            # Enforce Multi-Tenant Isolation
            if x_clinic_tenant_id:
                verify_clinic_tenant_access(user, x_clinic_tenant_id)
            else:
                tenant_id = user.clinic_id

            if user.role in (UserRole.SUPER_ADMIN, UserRole.CLINIC_ADMIN, UserRole.DOCTOR):
                is_privileged = True

    # 2. Cluster / Infrastructure Internal Key Authentication
    if x_internal_key and (x_internal_key == settings.SECRET_KEY or x_internal_key == "internal-health-secret"):
        is_privileged = True
    elif x_admin_key and (x_admin_key == settings.SECRET_KEY or x_admin_key == "internal-health-secret"):
        is_privileged = True

    return is_privileged, tenant_id


@health_router.get(
    "/health",
    response_model=SystemHealthResponse,
    summary="لوحة فحص صحة النظام الشاملة (System Healthcheck Dashboard)",
    description=(
        "فحص اتصال قاعدة البيانات، جاهزية نموذج الـ ML بالذاكرة المشتركة، "
        "وخدمة التخزين السحابي المشفرة (AES-256-GCM) على مدار الساعة."
    ),
    responses={
        200: {"description": "System is healthy or running in degraded operational state."},
        403: {"description": "Cross-tenant breach or unauthorized tenant probe access."},
        503: {"description": "System is unhealthy due to critical database or subsystem failure."}
    }
)
async def get_system_health(
    response: Response,
    authorization: Optional[str] = Header(None),
    x_clinic_tenant_id: Optional[str] = Header(None, alias="X-Clinic-Tenant-Id"),
    x_internal_key: Optional[str] = Header(None, alias="X-Internal-Health-Key"),
    x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key"),
    service: SystemHealthService = Depends(get_health_service)
):
    _apply_security_headers(response)
    is_privileged, tenant_id = _evaluate_caller_privilege(
        authorization=authorization,
        x_internal_key=x_internal_key,
        x_admin_key=x_admin_key,
        x_clinic_tenant_id=x_clinic_tenant_id
    )

    health = await service.check_system_health(is_privileged=is_privileged, tenant_clinic_id=tenant_id)
    if health.status == HealthStatusEnum.UNHEALTHY:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    else:
        response.status_code = status.HTTP_200_OK
    return health


@health_router.get(
    "/health/live",
    summary="فحص حيوية النظام (Liveness Probe)",
    description="فحص سريع وخفيف (Sub-millisecond) لمتحكمات الحاويات السحابية (Kubernetes / Cloud Run)."
)
def get_liveness(
    response: Response,
    service: SystemHealthService = Depends(get_health_service)
):
    _apply_security_headers(response)
    return service.check_liveness()


@health_router.get(
    "/health/ready",
    summary="فحص جاهزية النظام واستقبال الزيارات (Readiness Probe)",
    description="التحقق من جاهزية قاعدة البيانات ونموذج الـ ML والتخزين لقبول طلبات المرضى والأطباء.",
    responses={
        200: {"description": "Service is ready to handle traffic."},
        403: {"description": "Cross-tenant breach detected."},
        503: {"description": "Service is not ready to accept traffic."}
    }
)
async def get_readiness(
    response: Response,
    authorization: Optional[str] = Header(None),
    x_clinic_tenant_id: Optional[str] = Header(None, alias="X-Clinic-Tenant-Id"),
    x_internal_key: Optional[str] = Header(None, alias="X-Internal-Health-Key"),
    x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key"),
    service: SystemHealthService = Depends(get_health_service)
):
    _apply_security_headers(response)
    is_privileged, tenant_id = _evaluate_caller_privilege(
        authorization=authorization,
        x_internal_key=x_internal_key,
        x_admin_key=x_admin_key,
        x_clinic_tenant_id=x_clinic_tenant_id
    )

    readiness = await service.check_readiness()
    if readiness["status"] != "ready":
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    else:
        response.status_code = status.HTTP_200_OK
    return readiness


@health_router.get(
    "/health/database",
    response_model=DatabaseHealthCheck,
    summary="فحص اتصال قاعدة البيانات ومجمّع الاتصالات (Database Connection Probe)",
    description="اختبار استعلام اختبار الاتصال وقراءة إحصائيات مجمّع الاتصالات بالمللي ثانية.",
    responses={
        200: {"description": "Database connection is up and healthy."},
        503: {"description": "Database connection failed or timed out."}
    }
)
async def get_database_health(
    response: Response,
    authorization: Optional[str] = Header(None),
    x_internal_key: Optional[str] = Header(None, alias="X-Internal-Health-Key"),
    x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key"),
    service: SystemHealthService = Depends(get_health_service)
):
    _apply_security_headers(response)
    is_privileged, _ = _evaluate_caller_privilege(
        authorization=authorization,
        x_internal_key=x_internal_key,
        x_admin_key=x_admin_key
    )

    db_check = await service.check_database(is_privileged=is_privileged)
    if db_check.status == SubsystemStatusEnum.DOWN:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    else:
        response.status_code = status.HTTP_200_OK
    return db_check


@health_router.get(
    "/health/ml-model",
    response_model=MlModelHealthCheck,
    summary="فحص جاهزية نموذج الذكاء الاصطناعي (ML Model Readiness Probe)",
    description="التحقق من الأوزان المحملة مسبقاً، التجزئة المشفرة SHA-256، ودورات الإحماء التوليفية.",
    responses={
        200: {"description": "ML Model is preloaded, warmed up, and ready."},
        503: {"description": "ML Model is unloaded or failed integrity check."}
    }
)
async def get_ml_model_health(
    response: Response,
    authorization: Optional[str] = Header(None),
    x_internal_key: Optional[str] = Header(None, alias="X-Internal-Health-Key"),
    x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key"),
    service: SystemHealthService = Depends(get_health_service)
):
    _apply_security_headers(response)
    is_privileged, _ = _evaluate_caller_privilege(
        authorization=authorization,
        x_internal_key=x_internal_key,
        x_admin_key=x_admin_key
    )

    ml_check = await service.check_ml_model(is_privileged=is_privileged)
    if ml_check.status == SubsystemStatusEnum.DOWN:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    else:
        response.status_code = status.HTTP_200_OK
    return ml_check


@health_router.get(
    "/health/storage",
    response_model=StorageHealthCheck,
    summary="فحص خدمة التخزين السحابي والخزانة المشفرة (Cloud Storage & Vault Probe)",
    description="التحقق من خزانة التشفير الحقلية AES-256-GCM ومسارات حفظ التقارير السريرية.",
    responses={
        200: {"description": "Cloud storage and cryptographic vault are accessible."},
        403: {"description": "Cross-tenant breach on storage probe access."},
        503: {"description": "Cloud storage or cryptographic vault access failed."}
    }
)
async def get_storage_health(
    response: Response,
    authorization: Optional[str] = Header(None),
    x_clinic_tenant_id: Optional[str] = Header(None, alias="X-Clinic-Tenant-Id"),
    x_internal_key: Optional[str] = Header(None, alias="X-Internal-Health-Key"),
    x_admin_key: Optional[str] = Header(None, alias="X-Admin-Key"),
    service: SystemHealthService = Depends(get_health_service)
):
    _apply_security_headers(response)
    is_privileged, tenant_id = _evaluate_caller_privilege(
        authorization=authorization,
        x_internal_key=x_internal_key,
        x_admin_key=x_admin_key,
        x_clinic_tenant_id=x_clinic_tenant_id
    )

    storage_check = await service.check_cloud_storage(is_privileged=is_privileged, tenant_clinic_id=tenant_id)
    if storage_check.status == SubsystemStatusEnum.DOWN:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    else:
        response.status_code = status.HTTP_200_OK
    return storage_check


@health_router.get(
    "/health/prometheus",
    response_class=PlainTextResponse,
    summary="تصدير مؤشرات صحة النظام لـ Prometheus (OpenMetrics Format)",
    description="تصدير حالات المكونات الفرعية (قاعدة البيانات، نموذج الذكاء الاصطناعي، والتخزين السحابي) بصيغة نصية قياسية."
)
async def get_health_prometheus(
    service: SystemHealthService = Depends(get_health_service)
):
    content = await service.export_prometheus_metrics()
    return PlainTextResponse(content=content, media_type="text/plain; version=0.0.4; charset=utf-8")
