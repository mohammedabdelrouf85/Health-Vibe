"""
Health Vibe AI - Doctor Clinical Review & Triage Workspace Schemas
"""

from typing import List, Optional
from pydantic import BaseModel, Field
from .assessments import CaseStatus, PriorityLevel, VitalSignsInput

class PrescriptionItem(BaseModel):
    drug_name: str = Field(..., description="اسم الدواء العلمي أو التجاري")
    dosage: str = Field(..., description="الجرعة الطبية (مثال: 500mg)")
    frequency_ar: str = Field(..., description="معدل التكرار (مثال: مرتين يومياً بعد الأكل)")
    duration_days: int = Field(default=5, ge=1, le=90, description="مدة العلاج بالأيام")
    instructions_ar: Optional[str] = Field(None, description="تعليمات الاستخدام السريرية")

class DoctorReviewRequest(BaseModel):
    primary_diagnosis_ar: str = Field(..., min_length=3, description="التشخيص السريري المعتمد باللغة العربية")
    clinical_notes: str = Field(..., min_length=5, description="الملاحظات والتوجيهات الطبية المفصلة")
    prescriptions: List[PrescriptionItem] = Field(default_factory=list, description="الوصفة الطبية المعتمدة")
    recommended_followup_days: Optional[int] = Field(None, ge=1, le=60, description="موعد المتابعة المقترح بالأيام")
    action: str = Field(default="approve", description="الإجراء: approve (اعتماد) | request_followup (طلب فحوصات)")

    class Config:
        json_schema_extra = {
            "example": {
                "primary_diagnosis_ar": "التهاب شعبي حاد غير معقد مع استقرار مؤشرات الأكسجين",
                "clinical_notes": "استجابة أولية جيدة، تم تأكيد عدم وجود علامات ضيق تنفس حرج. ينصح بالراحة والإكثار من السوائل الدافئة.",
                "prescriptions": [
                    {
                        "drug_name": "Paracetamol 500mg",
                        "dosage": "1 قرص",
                        "frequency_ar": "عند اللزوم كل 8 ساعات",
                        "duration_days": 4
                    }
                ],
                "recommended_followup_days": 7,
                "action": "approve"
            }
        }

class CaseListItemResponse(BaseModel):
    case_id: str
    patient_id: str
    priority: PriorityLevel
    status: CaseStatus
    clinic_id: Optional[str] = None
    vitals_summary: VitalSignsInput
    submitted_at: str
    assigned_doctor_name: Optional[str] = None

class DoctorReviewResponse(BaseModel):
    case_id: str = Field(..., description="رقم الحالة المعتمدة")
    status: CaseStatus = Field(..., description="الحالة المحدثة بعد المراجعة")
    reviewed_by_doctor_id: str = Field(..., description="معرف الطبيب المعتمد")
    doctor_name: str = Field(..., description="اسم الطبيب الفاحص")
    doctor_license_number: str = Field(..., description="رقم ترخيص مزاولة المهنة المعتمد")
    reviewed_at: str = Field(..., description="تاريخ ووقت التوثيق السريري")
    report_reference_id: str = Field(..., description="الرقم المرجعي الموحد للتقرير الطبي المعتمد")
    integrity_signature: str = Field(..., description="البصمة الرقمية للتقرير لمنع التلاعب (HMAC/SHA-256)")
