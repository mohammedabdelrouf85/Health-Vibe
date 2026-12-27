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
    migrations_router,
    health_router,
    diabetes_router,
    hypertension_router,
    cardiovascular_risk_router,
    obesity_metabolic_router,
    nutrition_activity_router,
    lipid_dyslipidemia_router,
    lipid_visual_interpreter_router,
    thrombosis_coagulation_router,
    anticoagulation_inr_monitoring_router,
    pulmonary_fibrosis_router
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
        "name": "6. وحدة السكري والغدد الصماء (Diabetes & Endocrinology Module)",
        "description": "تقييم مخاطر السكري (سكر صائم، فاطر، تراكمي HbA1c، أعراض العطش وتنميل الأطراف) ومصادقة طبيب الباطنة/الغدد."
    },
    {
        "name": "7. وحدة ضغط الدم والأوعية الدموية (Hypertension & Vascular Health)",
        "description": "نموذج تقييم ضغط الدم الانقباضي والانبساطي، الصداع القفوي، تصنيف AHA/ESH 2024، تتبع المسار التنبؤي ومراقبة ABPM على مدار 24 ساعة."
    },
    {
        "name": "8. إدارة ترحيل قواعد البيانات (Alembic Database Migrations)",
        "description": "إدارة وترحيل جداول قاعدة البيانات بأمان تام مع ضمان عدم فقدان بيانات المرضى، وفحص محاكاة SQL، وسجلات التدقيق الجنائي المشفرة."
    },
    {
        "name": "9. تقييم الخطر القلبي الوعائي المتكامل (Integrated Cardiovascular Risk)",
        "description": "ربط قراءات ضغط الدم بعوامل الخطر (السن، التدخين، السكري، الدهون، الكلى) لتقدير خطر المضاعفات القلبية الوعائية خلال 10 سنوات ومراجعتها من استشاري القلب/الباطنة."
    },
    {
        "name": "10. وحدة السمنة والتمثيل الغذائي (Obesity & Metabolic Health)",
        "description": "حساب مؤشر كتلة الجسم (BMI)، نسبة محيط الخصر للطول (WHtR)، وتقييم مخاطر متلازمة التمثيل الغذائي (IDF MENA / ATP III) وانقطاع النفس النومي (STOP-BANG) مع نماذج تنبؤ معايرة."
    },
    {
        "name": "11. خطط التغذية العلاجية والنشاط البدني (Clinical Nutrition MNT & Physical Activity)",
        "description": "الربط بتقييم السمنة وحساب السعرات والمغذيات العلاجية (DASH، KDIGO CKD، GLP-1، الحمل IOM) وتصريح التمارين PAR-Q+ مع اعتماد أخصائي التغذية العلاجية والباطنة."
    },
    {
        "name": "12. وحدة الدهون والكوليسترول وتصلب الشرايين (Lipid / Dyslipidemia & ASCVD)",
        "description": "تحليل ملف الدهون الكامل (TC, LDL, HDL, TG, Non-HDL, Remnant, AIP) وحساب خطر تصلب الشرايين (ASCVD + CAC) وفرز فرط الكوليسترول العائلي (DLCN FH) والوقاية من التهاب البنكرياس."
    },
    {
        "name": "13. التفسير المبسط لتحاليل الدهون وتوصيات العلاج (Visual Lipid Interpreter & Treatment Guidance)",
        "description": "تحويل أرقام ملف الدهون إلى تقرير بصري ملوّن (5 مناطق لونية و7 بطاقات) مع نموذج معاير للقرار العلاجي (دواء مقابل نمط حياة) وXAI ومحاكاة الأثر لمراجعة الطبيب."
    },
    {
        "name": "14. وحدة مخاطر التجلط والسيولة (Thrombosis / Coagulation — Wells & Caprini)",
        "description": "تقييم عوامل خطر الجلطات الوريدية (Wells DVT) والرئوية (Wells PE + PERC) ومقياس كابريني (Caprini VTE) وضبط D-Dimer بالعمر وسلامة السيولة (INR/HIT/الحمل/الكلى) مع فرز طوارئ 123 ومراجعة طبية عاجلة."
    },
    {
        "name": "15. متابعة مرضى السيولة وتحليل INR / D-Dimer (Anticoagulation INR Monitoring)",
        "description": "المتابعة الطولية لمرضى السيولة (TTR%، تقلبات INR، ومراقبة D-Dimer المعدل بالعمر) وإطلاق التنبيهات الفورية عند الخروج عن النطاق الآمن وتفاعلات فيتامين ك والمضادات الحيوية."
    },
    {
        "name": "16. توسعة وحدة الصدر — التليف الرئوي (Pulmonary Fibrosis / IPF / ILD & FVC)",
        "description": "تقييم الأعراض المزمنة للتليف الرئوي (IPF/ILD)، مؤشر GAP (المراحل I-III)، متابعة تطور السعة الحيوية للرئة (FVC/DLCO) ومعيار PPF، وسلامة مضادات التليف مع فرز طوارئ AE-IPF."
    }
]

from contextlib import asynccontextmanager
from .core.ml_model import get_model_manager
from .core.diabetes_ml_model import get_diabetes_model_manager
from .core.hypertension_ml_model import get_hypertension_model_manager
from .core.cardiovascular_ml_model import get_cardiovascular_model_manager
from .core.obesity_metabolic_ml_model import get_obesity_metabolic_model_manager
from .core.nutrition_activity_ml_model import get_nutrition_activity_model_manager
from .core.lipid_dyslipidemia_ml_model import get_lipid_dyslipidemia_model_manager
from .core.lipid_visual_interpreter_ml_model import get_lipid_visual_interpreter_model_manager
from .core.thrombosis_coagulation_ml_model import get_thrombosis_coagulation_model_manager
from .core.anticoagulation_inr_monitoring_ml_model import get_anticoagulation_inr_model_manager
from .core.pulmonary_fibrosis_ml_model import get_pulmonary_fibrosis_model_manager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Preload respiratory ML model singleton into shared memory and warm up JIT paths
    model_manager = get_model_manager()
    model_manager.preload()
    model_manager.warmup(synthetic_samples=3)

    # Preload diabetes ML model singleton into shared memory and warm up JIT paths
    dbt_model_manager = get_diabetes_model_manager()
    dbt_model_manager.preload()
    dbt_model_manager.warmup(synthetic_samples=3)

    # Preload hypertension ML model singleton into shared memory and warm up JIT paths
    htn_model_manager = get_hypertension_model_manager()
    htn_model_manager.preload()
    htn_model_manager.warmup(synthetic_samples=3)

    # Preload cardiovascular risk ML model singleton into shared memory and warm up JIT paths
    cv_model_manager = get_cardiovascular_model_manager()
    cv_model_manager.preload()
    cv_model_manager.warmup(synthetic_samples=3)

    # Preload obesity & metabolic ML model singleton into shared memory and warm up JIT paths
    obm_model_manager = get_obesity_metabolic_model_manager()
    obm_model_manager.preload()
    obm_model_manager.warmup(synthetic_samples=3)

    # Preload clinical nutrition & physical activity ML model singleton into shared memory
    mnt_model_manager = get_nutrition_activity_model_manager()
    mnt_model_manager.preload()
    mnt_model_manager.warmup(synthetic_samples=3)

    # Preload lipid & dyslipidemia ML model singleton into shared memory
    lip_model_manager = get_lipid_dyslipidemia_model_manager()
    lip_model_manager.preload()
    lip_model_manager.warmup(synthetic_samples=3)

    # Preload visual lipid interpreter ML model singleton into shared memory
    lvi_model_manager = get_lipid_visual_interpreter_model_manager()
    lvi_model_manager.preload()
    lvi_model_manager.warmup(synthetic_samples=3)

    # Preload thrombosis & coagulation ML model singleton into shared memory
    thb_model_manager = get_thrombosis_coagulation_model_manager()
    thb_model_manager.preload()
    thb_model_manager.warmup(synthetic_samples=3)

    # Preload anticoagulation INR / D-Dimer monitoring ML singleton into shared memory
    inr_model_manager = get_anticoagulation_inr_model_manager()
    inr_model_manager.preload()
    inr_model_manager.warmup(synthetic_samples=3)

    # Preload pulmonary fibrosis (IPF / ILD & FVC) ML singleton into shared memory
    pf_model_manager = get_pulmonary_fibrosis_model_manager()
    pf_model_manager.preload()
    pf_model_manager.warmup(synthetic_samples=3)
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
app.include_router(diabetes_router, prefix=settings.API_V1_STR)
app.include_router(hypertension_router, prefix=settings.API_V1_STR)
app.include_router(cardiovascular_risk_router, prefix=settings.API_V1_STR)
app.include_router(obesity_metabolic_router, prefix=settings.API_V1_STR)
app.include_router(nutrition_activity_router, prefix=settings.API_V1_STR)
app.include_router(lipid_dyslipidemia_router, prefix=settings.API_V1_STR)
app.include_router(lipid_visual_interpreter_router, prefix=settings.API_V1_STR)
app.include_router(thrombosis_coagulation_router, prefix=settings.API_V1_STR)
app.include_router(anticoagulation_inr_monitoring_router, prefix=settings.API_V1_STR)
app.include_router(pulmonary_fibrosis_router, prefix=settings.API_V1_STR)

# Mount High-Assurance Healthcheck & Subsystem Probing Router
# Serves @app.get("/health") and @app.get("/api/v1/health") for container orchestrators (K8s / Cloud Run)
app.include_router(health_router)
app.include_router(health_router, prefix=settings.API_V1_STR)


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
