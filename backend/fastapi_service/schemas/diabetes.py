"""
Health Vibe AI - Diabetes Mellitus & Glycemic Management Schemas (ADA 2024 / EDA Standards)
Authoritative Pydantic models for fasting/postprandial glucose, HbA1c, osmotic symptoms,
neuropathy/nephropathy/retinopathy complications, and specialist (Endocrinologist/Internist) sign-off.
"""

from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class GlycemicTierEnum(str, Enum):
    NORMAL = "NORMAL"
    PREDIABETES = "PREDIABETES"
    CONTROLLED_DIABETES = "CONTROLLED_DIABETES"
    UNCONTROLLED_DIABETES = "UNCONTROLLED_DIABETES"
    CRITICAL_HYPERGLYCEMIA = "CRITICAL_HYPERGLYCEMIA"
    HYPOGLYCEMIA_MILD = "HYPOGLYCEMIA_MILD"
    HYPOGLYCEMIA_SEVERE = "HYPOGLYCEMIA_SEVERE"


class DiabetesTypeEnum(str, Enum):
    TYPE_1 = "type_1"
    TYPE_2 = "type_2"
    GESTATIONAL = "gestational"
    PREDIABETES = "prediabetes"
    UNDIAGNOSED = "undiagnosed"
    NONE = "none"


class SpecialistRoleEnum(str, Enum):
    ENDOCRINOLOGIST = "endocrinologist"
    DIABETOLOGIST = "diabetologist"
    INTERNAL_MEDICINE = "internal_medicine_physician"
    CARDIOLOGIST = "cardiologist"


class GlycemicMarkersInput(BaseModel):
    fbg: Optional[float] = Field(None, ge=20.0, le=1000.0, description="سكر صائم (mg/dL) - Fasting Blood Glucose")
    ppg: Optional[float] = Field(None, ge=20.0, le=1000.0, description="سكر فاطر بعد الأكل بساعتين (mg/dL) - 2-hr Postprandial Glucose")
    hba1c: Optional[float] = Field(None, ge=3.0, le=22.0, description="السكر التراكمي (%) - Glycated Hemoglobin")
    random_bg: Optional[float] = Field(None, ge=20.0, le=1000.0, description="سكر عشوائي (mg/dL) - Random Blood Glucose")

    class Config:
        json_schema_extra = {
            "example": {
                "fbg": 118.0,
                "ppg": 165.0,
                "hba1c": 6.8
            }
        }


class OsmoticSymptomsInput(BaseModel):
    polydipsia: bool = Field(default=False, description="العطش الشديد المستمر وجفاف الحلق")
    polyuria: bool = Field(default=False, description="كثرة التبول والتبول الليلي المتكرر")
    polyphagia: bool = Field(default=False, description="زيادة الشهية والجوع الشديد المتكرر")
    unexplained_weight_loss: bool = Field(default=False, description="نقص غير مبرر في الوزن")
    fatigue: bool = Field(default=False, description="إجهاد وخمول عام مستمر")


class ComplicationsInput(BaseModel):
    # Neuropathy (DPN)
    peripheral_numbness: bool = Field(default=False, description="خدر أو تنميل في أطراف اليدين والقدمين")
    tingling_sensation: bool = Field(default=False, description="وخز أو شكشكة بالأطراف")
    burning_feet: bool = Field(default=False, description="حرقة وسخونة باطن القدمين ليلاً")
    loss_of_sensation: bool = Field(default=False, description="فقدان الإحساس الوقائي بالقدمين")
    
    # Nephropathy
    foamy_urine: bool = Field(default=False, description="رغوة غير معتادة بالبول")
    ankle_swelling: bool = Field(default=False, description="تورم الكاحلين أو القدمين")
    known_microalbuminuria: bool = Field(default=False, description="وجود تشخيص سابق بزلال البول")
    
    # Retinopathy
    blurred_vision: bool = Field(default=False, description="تشوش مفاجئ أو زغللة في الرؤية")
    
    # Foot status
    prior_foot_ulcer: bool = Field(default=False, description="قرحة قدم سابقة أو جرح بطيء الالتئام")
    deformity_or_callus: bool = Field(default=False, description="تشوهات أو كالو بارز بالقدم")


class DiabetesAssessmentRequest(BaseModel):
    patient_id: Optional[str] = Field(None, description="معرف المريض (اختياري، يسند للمستخدم الحالي إن ترك فارغاً)")
    clinic_id: Optional[str] = Field("clinic-nile-chest", description="معرف العيادة")
    diabetes_type: Optional[DiabetesTypeEnum] = Field(DiabetesTypeEnum.UNDIAGNOSED, description="النوع السريري للسكري")
    glycemic_markers: GlycemicMarkersInput = Field(..., description="المؤشرات السكرية الحيوية")
    symptoms: Optional[OsmoticSymptomsInput] = Field(default_factory=OsmoticSymptomsInput, description="الأعراض الأسموزية الكلاسيكية")
    complications: Optional[ComplicationsInput] = Field(default_factory=ComplicationsInput, description="أعراض ومؤشرات مضاعفات السكري")
    duration_years: Optional[float] = Field(0.0, ge=0.0, le=80.0, description="مدة الإصابة بالسكري بالسنوات")
    bmi: Optional[float] = Field(None, ge=10.0, le=80.0, description="مؤشر كتلة الجسم BMI")
    age: Optional[int] = Field(None, ge=1, le=125, description="عمر المريض بالسنوات")
    patient_notes: Optional[str] = Field(None, max_length=1000, description="ملاحظات المريض أو الشكوى الحالية")


class GlycemicClassificationResult(BaseModel):
    tier: GlycemicTierEnum
    risk_level: str
    label_ar: str
    label_en: str
    action_ar: str
    is_emergency: bool


class NeuropathyEvaluation(BaseModel):
    score: int
    risk: str
    label_ar: str
    recommendation_ar: str


class NephropathyEvaluation(BaseModel):
    score: int
    risk: str
    label_ar: str
    recommendation_ar: str


class RetinopathyEvaluation(BaseModel):
    risk: str
    label_ar: str
    recommendation_ar: str


class DiabeticFootRiskEvaluation(BaseModel):
    iwgdf_category: int
    label_ar: str
    action_ar: str


class ComplicationsEvaluationResult(BaseModel):
    neuropathy: NeuropathyEvaluation
    nephropathy: NephropathyEvaluation
    retinopathy: RetinopathyEvaluation
    diabetic_foot_risk: DiabeticFootRiskEvaluation


class SpecialistReviewInfo(BaseModel):
    status: str
    reviewer_id: Optional[str] = None
    reviewer_name: Optional[str] = None
    specialist_role: Optional[str] = None
    license_number: Optional[str] = None
    clinical_notes: Optional[str] = None
    medication_plan: Optional[str] = None
    reviewed_at: Optional[str] = None


class DiabetesAssessmentResponse(BaseModel):
    assessment_id: str
    patient_id: str
    clinic_id: str
    created_at: str
    diabetes_type: str
    glycemic_markers: Dict[str, Any]
    osmotic_symptoms: Dict[str, Any]
    classification: GlycemicClassificationResult
    complications: ComplicationsEvaluationResult
    specialist_review: SpecialistReviewInfo
    ml_risk_evaluation: Optional[Dict[str, Any]] = None
    security_hash: str
    statutory_disclaimer_ar: Optional[str] = None


class SpecialistReviewSubmissionRequest(BaseModel):
    assessment_id: str = Field(..., description="معرف تقييم السكري المراد اعتماده")
    reviewer_name: str = Field(..., description="اسم الطبيب الاستشاري المراجع")
    specialist_role: SpecialistRoleEnum = Field(SpecialistRoleEnum.ENDOCRINOLOGIST, description="التخصص الطبي")
    license_number: str = Field(..., description="رقم القيد بنقابة الأطباء المصرية")
    clinical_notes: Optional[str] = Field("تمت مراجعة الفحوصات والمصادقة الإكلينيكية.", description="الرأي الطبي والتقييم السريري")
    medication_plan: Optional[str] = Field("الاستمرار على الجرعات الحالية مع الحمية الغذائية.", description="الخطة العلاجية المقترحة")
    lifestyle_targets: Optional[Dict[str, str]] = Field(None, description="الأهداف المستهدفة (سكر صائم، فاطر، تراكمي)")


class CertifiedDiabetesReportResponse(BaseModel):
    report_id: str
    assessment_id: str
    patient_id: str
    clinic_id: str
    certified_at: str
    classification: Dict[str, Any]
    glycemic_markers: Dict[str, Any]
    complications_summary: Dict[str, Any]
    specialist_signoff: Dict[str, Any]
    digital_signature: str
    compliance_statement: str
    statutory_disclaimer_ar: Optional[str] = None
    daily_glucose_log_summary: Optional[Dict[str, Any]] = None
    glycemic_control_curve: Optional[Dict[str, Any]] = None


class BiomarkerDefinitionItem(BaseModel):
    id: str
    name_ar: str
    unit: str
    normal_range: str
    prediabetes_range: Optional[str] = None
    diabetes_range: Optional[str] = None
    clinical_significance: str


class QuestionnaireQuestionItem(BaseModel):
    id: str
    question_ar: str


class DailyGlucoseReadingInput(BaseModel):
    patient_id: str = Field(..., description="معرف المريض")
    glucose_value: float = Field(..., ge=20.0, le=600.0, description="قراءة سكر الدم المنزلية (mg/dL)")
    timing_context: Optional[str] = Field("random_symptomatic", description="توقيت القياس")
    device_type: Optional[str] = Field("bgm_fingerstick", description="نوع جهاز القياس")
    meal_context: Optional[str] = Field("normal", description="سياق الوجبة")
    medication_taken: Optional[str] = Field(None, description="العلاج المصاحب")
    insulin_units: Optional[float] = Field(0.0, ge=0.0, le=150.0, description="عدد وحدات الإنسولين")
    carbs_grams: Optional[float] = Field(0.0, ge=0.0, le=500.0, description="جرام الكربوهيدرات")
    physical_activity: Optional[str] = Field("sedentary_rest", description="مستوى النشاط البدني")
    symptoms: Optional[List[str]] = Field(default_factory=list, description="الأعراض المصاحبة")
    specialist_questions_answers: Optional[Dict[str, Any]] = Field(default_factory=dict, description="إجابات أسئلة الاستشاري")
    notes: Optional[str] = Field(None, max_length=500, description="ملاحظات المريض")


class ClinicalVariablesResponse(BaseModel):
    specialty: str
    specialty_ar: str
    guidelines_reference: str
    biomarkers: List[BiomarkerDefinitionItem]
    osmotic_symptoms_questions: List[QuestionnaireQuestionItem]
    complication_screening_questions: List[QuestionnaireQuestionItem]
    daily_glucose_log_variables: Optional[List[Dict[str, Any]]] = None
    daily_monitoring_pillars: Optional[List[Dict[str, Any]]] = None
    glycemic_control_curve_indicators: Optional[List[Dict[str, Any]]] = None

