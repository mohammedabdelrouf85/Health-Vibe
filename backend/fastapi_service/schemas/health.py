"""
Health Vibe AI - System Healthcheck & Subsystem Status Schemas
Complies with RFC Health Check Response Format, OpenMetrics, and Egyptian Law 151/2020.
"""

from enum import Enum
from typing import Dict, Any, Optional
from pydantic import BaseModel, Field


class HealthStatusEnum(str, Enum):
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    UNHEALTHY = "unhealthy"


class SubsystemStatusEnum(str, Enum):
    UP = "up"
    DEGRADED = "degraded"
    DOWN = "down"


class DatabaseHealthCheck(BaseModel):
    status: SubsystemStatusEnum = Field(description="حالة اتصال قاعدة البيانات (up / degraded / down)")
    dialect: str = Field(description="نوع محرك قاعدة البيانات (postgresql / sqlite)")
    latency_ms: float = Field(description="زمن استجابة فحص الاتصال بالمللي ثانية")
    pool_size: Optional[int] = Field(default=None, description="الحجم الكلي لمجمّع الاتصالات")
    pool_checked_in: Optional[int] = Field(default=None, description="الاتصالات المتاحة في المجمّع")
    pool_checked_out: Optional[int] = Field(default=None, description="الاتصالات النشطة قيد الاستخدام")
    message_ar: str = Field(description="رسالة توضيحية لحالة قاعدة البيانات باللغة العربية")
    error: Optional[str] = Field(default=None, description="تفاصيل الخطأ إن وجد (بدون تسريب أسرار)")


class MlModelHealthCheck(BaseModel):
    status: SubsystemStatusEnum = Field(description="حالة جاهزية نموذج تعلم الآلة")
    is_preloaded: bool = Field(description="هل تم تحميل الأوزان مسبقاً في الذاكرة المشتركة")
    is_warmed_up: bool = Field(description="هل اكتملت دورات الإحماء التوليفية (JIT Warmup)")
    cryptographic_integrity: str = Field(description="نتيجة فحص تجزئة SHA-256 للأوزان (verified / compromised)")
    memory_footprint_mb: float = Field(description="حجم الذاكرة المشتركة المشغولة بالـ MB")
    avg_inference_latency_ms: float = Field(description="متوسط زمن الاستدلال التنبؤي بالمللي ثانية")
    latency_ms: float = Field(description="زمن استجابة فحص جاهزية النموذج بالمللي ثانية")
    message_ar: str = Field(description="رسالة توضيحية لحالة النموذج باللغة العربية")
    error: Optional[str] = Field(default=None, description="تفاصيل الخطأ إن وجد")


class StorageHealthCheck(BaseModel):
    status: SubsystemStatusEnum = Field(description="حالة خدمة التخزين السحابي والخزانة المشفرة")
    provider: str = Field(description="مزود خدمة التخزين السحابي (cloud_vault_aes256 / aws_s3 / gcs / local_fs)")
    vault_accessible: bool = Field(description="إمكانية الوصول إلى خزانة التخزين المشفرة")
    read_write_verified: bool = Field(description="التحقق من صحة دورة القراءة والكتابة والفك والتشفير")
    latency_ms: float = Field(description="زمن استجابة فحص التخزين بالمللي ثانية")
    encryption_standard: str = Field(description="معيار التشفير المطبق (NIST SP 800-38D AES-256-GCM)")
    compliance: str = Field(description="مطابقة القوانين المنظمة (Egyptian Law 151/2020 Article 12)")
    message_ar: str = Field(description="رسالة توضيحية لحالة التخزين السحابي باللغة العربية")
    error: Optional[str] = Field(default=None, description="تفاصيل الخطأ إن وجد")


class SystemHealthResponse(BaseModel):
    status: HealthStatusEnum = Field(description="الحالة العامة للنظام (healthy / degraded / unhealthy)")
    service: str = Field(description="اسم الخدمة السحابية")
    version: str = Field(description="إصدار النظام الحالي")
    environment: str = Field(description="بيئة التشغيل (development / staging / production)")
    timestamp_iso: str = Field(description="التوقيت الحالي بصيغة ISO-8601")
    timestamp_epoch: float = Field(description="التوقيت الحالي بالثواني منذ 1970")
    uptime_seconds: float = Field(description="مدة عمل النظام بالثواني منذ بدء التشغيل")
    total_latency_ms: float = Field(description="إجمالي زمن فحص كافة المكونات بالمللي ثانية")
    checks: Dict[str, Any] = Field(description="نتائج الفحوصات التفصيلية للمكونات الفرعية")
    documentation_urls: Optional[Dict[str, str]] = Field(default=None, description="روابط وثائق النظام التفاعلية")
    ml_model: Optional[Dict[str, Any]] = Field(default=None, description="بيانات نموذج الذكاء الاصطناعي للتوافق التراجعي")

