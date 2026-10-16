"""
Health Vibe AI - Certified Medical Reports & Verification Schemas
"""

from typing import List, Optional
from pydantic import BaseModel, Field
from .assessments import VitalSignsInput
from .doctor_reviews import PrescriptionItem

class DoctorIdentityResponse(BaseModel):
    doctor_id: str
    doctor_name: str
    license_number: str
    specialty_ar: str
    clinic_name_ar: str
    is_verified_license: bool
    verified_at: Optional[str] = None

class CertifiedReportResponse(BaseModel):
    report_reference_id: str = Field(..., description="الرقم المرجعي الموحد للتقرير الطبي (HV-REP-XXXX)")
    case_id: str = Field(..., description="معرف الحالة السريرية")
    patient_id: str = Field(..., description="معرف المريض")
    patient_name: str = Field(..., description="اسم المريض")
    attending_doctor: DoctorIdentityResponse = Field(..., description="بيانات وترخيص الطبيب المعتمد")
    primary_diagnosis_ar: str = Field(..., description="التشخيص الطبي السريري المعتمد")
    clinical_notes: str = Field(..., description="التوصيات والتعليمات الطبية")
    vitals_recorded: VitalSignsInput = Field(..., description="العلامات الحيوية الموثقة")
    prescriptions: List[PrescriptionItem] = Field(default_factory=list, description="الأدوية الموصوفة")
    signed_at: str = Field(..., description="تاريخ الاعتماد والتوقيع الرقمي")
    digital_signature_hash: str = Field(..., description="بصمة التحقق الرقمية المشفرة")
    verification_qr_url: str = Field(..., description="رابط التحقق السريع المباشر")

class ReportVerificationResponse(BaseModel):
    is_valid: bool = Field(..., description="صحة وسلامة التقرير الطبي")
    report_reference_id: str = Field(..., description="الرقم المرجعي المفحوص")
    status_ar: str = Field(..., description="حالة التقرير: معتمد وموثق سريرياً | ملغي | غير موجود")
    attending_doctor_name: Optional[str] = Field(None, description="اسم الطبيب المصدر")
    license_number: Optional[str] = Field(None, description="رقم ترخيص مزاولة المهنة المعتمد")
    clinic_name: Optional[str] = Field(None, description="اسم العيادة الطبية")
    certified_timestamp: Optional[str] = Field(None, description="تاريخ وساعة الإصدار الرسمي")
    tamper_check_passed: bool = Field(..., description="تأكيد عدم تلاعب أي طرف بمحتوى التقرير")
