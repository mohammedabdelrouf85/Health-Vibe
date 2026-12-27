"""
Health Vibe AI - Integrated Cardiovascular Risk Assessment Pydantic Schemas
Standards: ACC/AHA 2024 PCE, ESC/ESH 2023 SCORE2-MENA, EgSC/ESHS, KDIGO 2024.
"""

from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict


class CvRiskTierEnum(str, Enum):
    LOW_RISK = "LOW_RISK"
    BORDERLINE_RISK = "BORDERLINE_RISK"
    INTERMEDIATE_RISK = "INTERMEDIATE_RISK"
    HIGH_RISK = "HIGH_RISK"
    VERY_HIGH_RISK = "VERY_HIGH_RISK"


class SmokingStatusEnum(str, Enum):
    NEVER = "never"
    FORMER = "former"
    CURRENT = "current"


class RedFlagsInput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    exertional_chest_pain: bool = Field(default=False, description="ألم أو ضغط عاصر بالصدر عند المجهود")
    rest_angina_or_diaphoresis: bool = Field(default=False, description="ألم صدري أثناء الراحة مع تعرق بارد (طوارئ ACS)")
    heart_failure_signs: bool = Field(default=False, description="نهجان عند الاستلقاء أو تورم بالساقين")
    pad_claudication: bool = Field(default=False, description="ألم بالساقين عند المشي يزول بالراحة (العرج المتقطع)")


class CardiovascularRiskRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    patient_id: Optional[str] = Field(default=None, description="معرف المريض (للربط التلقائي بسجل الضغط)")
    clinic_id: Optional[str] = Field(default="clinic_default", description="معرف العيادة")
    age: int = Field(..., ge=18, le=110, description="السن بالسنوات (18 - 110)")
    gender: str = Field(default="male", description="النوع (male / female)")
    systolic: Optional[int] = Field(default=None, ge=60, le=260, description="ضغط الدم الانقباضي (mmHg)")
    diastolic: Optional[int] = Field(default=None, ge=40, le=160, description="ضغط الدم الانبساطي (mmHg)")
    smoking_status: SmokingStatusEnum = Field(default=SmokingStatusEnum.NEVER, description="حالة التدخين")
    smoking_pack_years: float = Field(default=0.0, ge=0.0, le=200.0, description="عبء التدخين (عبوة/سنة)")
    shisha_waterpipe_use: bool = Field(default=False, description="تدخين الشيشة بانتظام")
    has_diabetes: bool = Field(default=False, description="وجود تشخيص بداء السكري")
    diabetes_duration_years: float = Field(default=0.0, ge=0.0, le=80.0, description="مدة الإصابة بالسكري بالسنوات")
    hba1c: Optional[float] = Field(default=None, ge=3.5, le=20.0, description="السكر التراكمي HbA1c (%)")
    on_bp_treatment: bool = Field(default=False, description="هل يتناول أدوية ضغط حالياً؟")
    hypertension_duration_years: float = Field(default=0.0, ge=0.0, le=80.0, description="مدة الإصابة بارتفاع الضغط")
    antihypertensive_drug_count: str = Field(default="0", description="عدد أدوية الضغط ('0', '1', '2', '3_or_more')")
    on_statin_therapy: bool = Field(default=False, description="هل يتناول علاج ستاتين خافض للدهون؟")
    total_cholesterol: Optional[float] = Field(default=None, ge=80.0, le=500.0, description="الكوليسترول الكلي (mg/dL)")
    ldl_c: Optional[float] = Field(default=None, ge=30.0, le=400.0, description="الكوليسترول الضار LDL-C (mg/dL)")
    hdl_c: Optional[float] = Field(default=None, ge=15.0, le=130.0, description="الكوليسترول النافع HDL-C (mg/dL)")
    triglycerides: Optional[float] = Field(default=None, ge=30.0, le=1500.0, description="الدهون الثلاثية (mg/dL)")
    egfr: Optional[float] = Field(default=None, ge=5.0, le=160.0, description="معدل الترشيح الكبيبي eGFR")
    uacr: Optional[float] = Field(default=None, ge=0.0, le=5000.0, description="نسبة زلال البول uACR (mg/g)")
    bmi: Optional[float] = Field(default=None, ge=12.0, le=75.0, description="مؤشر كتلة الجسم BMI")
    cac_score: Optional[float] = Field(default=None, ge=0.0, le=5000.0, description="درجة كالسيوم الشرايين التاجية CAC")
    hs_crp: Optional[float] = Field(default=None, ge=0.0, le=100.0, description="بروتين الالتهاب hs-CRP (mg/L)")
    established_ascvd: bool = Field(default=False, description="تاريخ شخصي مؤكد لجلطة قلبية أو دماغية أو قسطرة")
    family_history_premature_cad: bool = Field(default=False, description="تاريخ عائلي لمرض شرايين تاجية مبكر")
    has_lvh_or_afib: bool = Field(default=False, description="تضخم البطين الأيسر LVH أو رفرفة أذينية AFib")
    has_ckd_or_albuminuria: bool = Field(default=False, description="قصور كلى مزمن أو زلال بولي")
    is_pregnant: bool = Field(default=False, description="هل المريضة حامل؟ (لتفعيل حظر الستاتين/ACEi)")
    sedentary_lifestyle: bool = Field(default=False, description="خمول بدني (< 150 دقيقة نشاط أسبوعياً)")
    red_flags: RedFlagsInput = Field(default_factory=RedFlagsInput, description="الأعراض التحذيرية للشرايين التاجية وهبوط القلب")


class CardiovascularReviewRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    assessment_id: str = Field(..., description="معرف تقييم الخطر القلبي الوعائي")
    reviewer_id: Optional[str] = Field(default="DOC-CARDIO-001")
    reviewer_name: str = Field(default="استشاري أمراض القلب والباطنة")
    specialist_role: str = Field(default="cardiologist", description="التخصص المصرح له (cardiologist / internal_medicine_physician / nephrologist)")
    license_number: str = Field(..., description="رقم القيد بنقابة الأطباء المصرية (5 خانات فأكثر)")
    clinical_notes: Optional[str] = Field(default="تمت مراجعة الخطر القلبي المتكامل والمصادقة على الخطة الوقائية.")
    statin_and_bp_plan: Optional[str] = Field(default="تثبيت هدف الضغط < 130/80 mmHg وضبط الدهون ونمط الحياة.")
    followup_weeks: int = Field(default=6, ge=1, le=52)
