"""
Health Vibe AI - Clinical Assessment & Triage Schemas
"""

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field

class PriorityLevel(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class CaseStatus(str, Enum):
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    APPROVED = "approved"
    NEEDS_FOLLOWUP = "needs_followup"
    REJECTED = "rejected"
    CLOSED = "closed"

class VitalSignsInput(BaseModel):
    spo2: float = Field(..., ge=50.0, le=100.0, description="نسبة تشبع الأكسجين في الدم (50% إلى 100%)")
    temperature: Optional[float] = Field(None, ge=34.0, le=43.0, description="درجة حرارة الجسم بالدرجات المئوية")
    respiratory_rate: Optional[int] = Field(None, ge=8, le=60, description="معدل التنفس (نفس في الدقيقة)")
    heart_rate: Optional[int] = Field(None, ge=30, le=220, description="معدل ضربات القلب (نبضة في الدقيقة)")
    blood_pressure_systolic: Optional[int] = Field(None, ge=60, le=260, description="الضغط الانقباضي")
    blood_pressure_diastolic: Optional[int] = Field(None, ge=40, le=160, description="الضغط الانبساطي")

    class Config:
        json_schema_extra = {
            "example": {
                "spo2": 95.0,
                "temperature": 37.2,
                "respiratory_rate": 18,
                "heart_rate": 78
            }
        }

class SymptomsInput(BaseModel):
    cough_severity: str = Field(default="mild", description="شدة السعال: mild | moderate | severe")
    chest_pain: bool = Field(default=False, description="وجود ألم أو ضغط في منطقة الصدر")
    breathing_difficulty: bool = Field(default=False, description="صعوبة أو ضيق في التنفس")
    has_fever: bool = Field(default=False, description="إحساس بالحمى أو القشعريرة")
    duration_days: int = Field(default=1, ge=1, le=90, description="مدة استمرار الأعراض بالأيام")

class AssessmentSubmissionRequest(BaseModel):
    vitals: VitalSignsInput = Field(..., description="العلامات الحيوية المدخلة")
    symptoms: SymptomsInput = Field(default_factory=SymptomsInput, description="الأعراض التنفسية المصاحبة")
    patient_notes: Optional[str] = Field(None, max_length=1000, description="ملاحظات المريض السريرية الإضافية")
    clinic_id: Optional[str] = Field(None, description="معرف العيادة التابع لها المريض")

class TriggeredRule(BaseModel):
    rule_id: str
    label_ar: str
    label_en: str
    severity_points: int

class TriageEvaluationResponse(BaseModel):
    case_id: str = Field(..., description="رقم المعرف الفريد للحالة السريرية")
    patient_id: str = Field(..., description="معرف المريض صاحب الحالة")
    priority: PriorityLevel = Field(..., description="تصنيف الفرز السريري (critical, high, medium, low)")
    priority_label_ar: str = Field(..., description="وصف التصنيف باللغة العربية")
    status: CaseStatus = Field(default=CaseStatus.SUBMITTED, description="حالة المراجعة السريرية")
    rule_score: int = Field(..., description="مجموع درجات مصفوفة قواعد الفرز")
    is_emergency: bool = Field(..., description="مؤشر الخطر الحرج المستعجل")
    emergency_instructions_ar: Optional[str] = Field(None, description="إرشادات الطوارئ المباشرة عند هبوط الأكسجين أو ألم الصدر")
    triggered_rules: List[TriggeredRule] = Field(default_factory=list, description="القواعد السريرية المفعلة")
    submitted_at: str = Field(..., description="تاريخ ووقت الإرسال الموثق")

class AssessmentComparisonResponse(BaseModel):
    patient_id: str
    current_spo2: float
    previous_spo2: Optional[float] = None
    spo2_delta: Optional[float] = None
    trend_ar: str = Field(..., description="مسار التطور: تحسن ملحوظ | استقرار | تراجع يستلزم التدخل")
    evaluations_count: int = Field(..., description="إجمالي عدد التقييمات السابقة للمريض")
