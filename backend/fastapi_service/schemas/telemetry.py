"""
Health Vibe AI - Telemetry, Cloud Metrics & Observability Schemas
"""

from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field

class BeaconTelemetryRequest(BaseModel):
    page_url: str = Field(..., description="المسار أو الصفحة التي سجلت المقياس (مع حجب المعرفات الشخصية)")
    client_platform: str = Field(default="web", description="المنصة (web, mobile_flutter, nextjs)")
    metric_name: str = Field(..., description="اسم المقياس (LCP, FID, CLS, TTFB, API_LATENCY)")
    metric_value: float = Field(..., ge=0.0, description="قيمة المقياس الرقمية")
    rating: Optional[str] = Field(None, description="تقييم الأداء (good, needs-improvement, poor)")
    timestamp: Optional[str] = Field(None, description="توقيت التسجيل بنظام ISO")

class CloudBudgetStatus(BaseModel):
    budget_cap_egp: float = Field(..., description="الحد الشهري الأقصى للميزانية بالجنيه المصري")
    consumed_egp: float = Field(..., description="المصروف الفعلي حتى الآن بالجنيه المصري")
    usage_percentage: float = Field(..., description="نسبة استهلاك الميزانية المئوية")
    status: str = Field(..., description="حالة الميزانية (NORMAL, CAUTION, CRITICAL, CIRCUIT_BROKEN)")

class TelemetryMetricsResponse(BaseModel):
    uptime_seconds: float = Field(..., description="مدة تشغيل الخادم بالثواني")
    environment: str = Field(..., description="بيئة التشغيل السحابية (development, staging, production)")
    total_requests: int = Field(..., description="إجمالي الطلبات المعالجة")
    total_errors: int = Field(..., description="إجمالي أخطاء الخادم (4xx, 5xx)")
    error_rate_percentage: float = Field(..., description="نسبة الأخطاء المئوية")
    latency_p50_ms: float = Field(..., description="متوسط زمن الاستجابة p50 بالمللي ثانية")
    latency_p95_ms: float = Field(..., description="مؤشر زمن الاستجابة p95 بالمللي ثانية")
    sla_p95_target_ms: float = Field(..., description="الهدف التعاقدي لزمن الاستجابة p95")
    sla_compliance: bool = Field(..., description="هل النظام ملتزم باتفاقية مستوى الخدمة SLA؟")
    cloud_budget: CloudBudgetStatus = Field(..., description="مؤشرات استهلاك الميزانية السحابية")
    active_tenants_count: int = Field(..., description="عدد العيادات والمستأجرين النشطين")

class HealthProbeResponse(BaseModel):
    status: str = Field(..., description="حالة الجاهزية (healthy, ready, degraded)")
    database: str = Field(..., description="حالة الاتصال بقاعدة البيانات")
    cache: str = Field(..., description="حالة خادم التخزين المؤقت")
    vault: str = Field(..., description="حالة خزانة التشفير AES-256-GCM")
    timestamp: float = Field(..., description="الوقت الحالي بالنظام الزمني")
