"""
Health Vibe AI - Hypertension & Cardiovascular Triage Schemas (AHA/ACC 2024 / ESH 2023 / ESHS Standards)
Authoritative Pydantic models for Blood Pressure staging, Occipital Headache triage,
Predictive ML trajectories, 24-hr ABPM diurnal dipping profiling, and clinical benchmark verification.
"""

from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class BloodPressureStageEnum(str, Enum):
    NORMAL = "NORMAL"
    ELEVATED = "ELEVATED"
    STAGE_1 = "STAGE_1"
    STAGE_2 = "STAGE_2"
    HYPERTENSIVE_CRISIS = "HYPERTENSIVE_CRISIS"
    HYPOTENSION = "HYPOTENSION"


class CrisisSubtypeEnum(str, Enum):
    NOT_CRISIS = "NOT_CRISIS"
    HYPERTENSIVE_URGENCY = "HYPERTENSIVE_URGENCY"
    HYPERTENSIVE_EMERGENCY = "HYPERTENSIVE_EMERGENCY"


class HeadacheCharacterEnum(str, Enum):
    PULSATILE_THROBBING = "pulsatile_throbbing"
    DULL_ACHING = "dull_aching"
    PRESSURE_BAND_LIKE = "pressure_band_like"
    STABBING_SHARP = "stabbing_sharp"
    NONE = "none"


class HeadacheLocationEnum(str, Enum):
    OCCIPITAL = "occipital"
    TEMPORAL = "temporal"
    FRONTAL = "frontal"
    VERTEX = "vertex"
    DIFFUSE = "diffuse"
    NONE = "none"


class HeadacheTimingEnum(str, Enum):
    MORNING_AWAKENING = "morning_awakening"
    EVENING = "evening"
    CONTINUOUS_ALL_DAY = "continuous_all_day"
    EXERTIONAL = "exertional"
    NONE = "none"


class ArmMeasurementEnum(str, Enum):
    RIGHT = "right"
    LEFT = "left"


class PatientPostureEnum(str, Enum):
    SEATED = "seated"
    SUPINE = "supine"
    STANDING = "standing"


class CuffSizeEnum(str, Enum):
    STANDARD_ADULT = "standard_adult"
    LARGE_ADULT = "large_adult"
    SMALL_ADULT = "small_adult"
    THIGH = "thigh"


class HeadacheInput(BaseModel):
    has_headache: bool = Field(default=False, description="وجود صداع في الوقت الحالي أو خلال الـ 24 ساعة الماضية")
    severity: int = Field(default=0, ge=0, le=10, description="شدة الصداع على مقياس الألم (0 - 10)")
    character: Optional[HeadacheCharacterEnum] = Field(HeadacheCharacterEnum.NONE, description="طبيعة ونمط الصداع")
    location: Optional[HeadacheLocationEnum] = Field(HeadacheLocationEnum.NONE, description="موضع الصداع (القفوي occipital يرتبط بارتفاع الضغط)")
    timing: Optional[HeadacheTimingEnum] = Field(HeadacheTimingEnum.NONE, description="توقيت الصداع (الصباحي عند الاستيقاظ يرتبط بقفزة الصباح)")
    thunderclap: bool = Field(default=False, description="صداع حاد مفاجئ وشديد جداً كضربة البرق (أقصى شدة خلال ثوانٍ - طوارئ)")
    visual_blurring: bool = Field(default=False, description="زغللة أو تشوش حاد في الرؤية")
    nausea_or_vomiting: bool = Field(default=False, description="غثيان أو قيء مصاحب للصداع")
    neck_stiffness: bool = Field(default=False, description="تيبس أو ألم حاد في الرقبة")
    neurological_deficit: bool = Field(default=False, description="ثقل بالكلام أو تنميل وضعف بأحد جانبي الجسم")


class VitalSignsBpInput(BaseModel):
    systolic: int = Field(..., ge=60, le=260, description="ضغط الدم الانقباضي (mmHg)")
    diastolic: int = Field(..., ge=40, le=160, description="ضغط الدم الانبساطي (mmHg)")
    pulse: Optional[int] = Field(None, ge=30, le=220, description="معدل النبض (bpm)")
    arm: Optional[ArmMeasurementEnum] = Field(ArmMeasurementEnum.RIGHT, description="الذراع المستخدم للقياس")
    posture: Optional[PatientPostureEnum] = Field(PatientPostureEnum.SEATED, description="وضعية المريض أثناء القياس")
    cuff_size: Optional[CuffSizeEnum] = Field(CuffSizeEnum.STANDARD_ADULT, description="حجم سوار جهاز الضغط")
    measurement_source: Optional[str] = Field("manual_cuff", description="مصدر القراءة (manual_cuff, bluetooth_device, abpm, clinic)")


class TargetOrganDamageFlags(BaseModel):
    chest_pain: bool = Field(default=False, description="ألم حاد أو ضاغط في الصدر")
    dyspnea_shortness_of_breath: bool = Field(default=False, description="ضيق حاد في التنفس (خطر وذمة الرئة)")
    neurological_focal_deficit: bool = Field(default=False, description="أعراض عصبية موضعية (ضعف طرفي، تلعثم بالكلام - خطر جلطة)")
    altered_mental_status: bool = Field(default=False, description="تشوش ذهني أو اضطراب في درجة الوعي")
    acute_vision_loss: bool = Field(default=False, description="فقدان مفاجئ أو تدهور حاد في الرؤية")
    hematuria_anuria: bool = Field(default=False, description="نزول دم في البول أو انقطاع مفاجئ للبول")


class HypertensionAssessmentRequest(BaseModel):
    patient_id: Optional[str] = Field(None, description="معرف المريض (يسند للمستخدم الحالي إن ترك فارغاً)")
    clinic_id: Optional[str] = Field("clinic_default", description="معرف العيادة")
    vital_signs: VitalSignsBpInput = Field(..., description="قراءات ضغط الدم والنبض والبروتوكول")
    headache: Optional[HeadacheInput] = Field(default_factory=HeadacheInput, description="استمارة تقييم الصداع وتفاصيله السريرية")
    target_organ_damage: Optional[TargetOrganDamageFlags] = Field(default_factory=TargetOrganDamageFlags, description="علامات تلف الأعضاء الحيوية المستهدفة")
    age: Optional[int] = Field(50, ge=1, le=125, description="عمر المريض بالسنوات")
    gender: Optional[str] = Field("male", description="النوع (male / female)")
    is_pregnant: bool = Field(default=False, description="هل المريضة حامل؟ (لتفعيل بروتوكول تسمم الحمل Pre-eclampsia)")
    gestational_weeks: Optional[int] = Field(None, ge=1, le=45, description="عمر الحمل بالأسابيع")
    has_diabetes: bool = Field(default=False, description="وجود تشخيص سابق بمرض السكري")
    smoking: bool = Field(default=False, description="حالة التدخين")
    medication_adherence: Optional[str] = Field("adherent", description="الالتزام بالأدوية (adherent, missed_dose, untreated)")
    sodium_caffeine_load: Optional[str] = Field("normal", description="استهلاك الملح والكافيين (normal, high, extreme)")
    patient_notes: Optional[str] = Field(None, max_length=1000, description="ملاحظات المريض أو الشكوى الإضافية")


class HemodynamicMetricsResult(BaseModel):
    systolic: int
    diastolic: int
    pulse: Optional[int]
    pulse_pressure: int = Field(..., description="ضغط النبض (PP = Systolic - Diastolic)")
    mean_arterial_pressure: float = Field(..., description="متوسط الضغط الشرياني (MAP = DBP + PP/3)")
    is_elevated_pulse_pressure: bool
    pulse_pressure_interpretation_ar: str


class HypertensionClassificationResult(BaseModel):
    stage: BloodPressureStageEnum
    stage_ar: str
    stage_en: str
    crisis_subtype: CrisisSubtypeEnum
    crisis_subtype_ar: str
    is_crisis: bool
    is_emergency: bool
    is_urgency: bool
    requires_immediate_hospitalization: bool
    action_plan_ar: str
    clinical_guideline_reference: str


class HeadacheTriageResult(BaseModel):
    has_headache: bool
    severity: int
    severity_label_ar: str
    is_classic_hypertensive_headache: bool
    is_thunderclap: bool
    is_critical_red_flag: bool
    clinical_recommendation_ar: str


class TrajectoryPredictionRequest(BaseModel):
    patient_id: Optional[str] = Field(None, description="معرف المريض لجلب القراءات التاريخية إن وجدت")
    readings: Optional[List[Dict[str, Any]]] = Field(default_factory=list, description="قراءات الضغط التاريخية المتتالية")
    systolic: Optional[int] = Field(None, ge=60, le=260, description="الضغط الانقباضي الحالي")
    diastolic: Optional[int] = Field(None, ge=40, le=160, description="الضغط الانبساطي الحالي")
    pulse: Optional[int] = Field(None, ge=30, le=220, description="النبض الحالي")
    rate_of_change: Optional[float] = Field(None, description="معدل تغير الضغط المباشر (mmHg/hr)")
    age: Optional[int] = Field(50, ge=1, le=125)
    gender: Optional[str] = Field("male")
    smoking: bool = Field(default=False)
    has_diabetes: bool = Field(default=False)
    medication_adherence: Optional[str] = Field("adherent")
    sodium_caffeine_load: Optional[str] = Field("normal")
    physical_activity: Optional[str] = Field("resting")
    time_of_day: Optional[str] = Field("daytime")
    headache: Optional[Dict[str, Any]] = Field(default_factory=dict)


class TrajectoryPredictionsOutput(BaseModel):
    predicted_systolic_2hr: int
    predicted_diastolic_2hr: int
    predicted_systolic_4hr: int
    predicted_diastolic_4hr: int


class RiskStratificationOutput(BaseModel):
    hypertensive_surge_risk: float = Field(..., ge=0.0, le=1.0)
    target_organ_damage_risk: float = Field(..., ge=0.0, le=1.0)
    is_nocturnal_morning_surge: bool
    ascvd_10yr_risk_percent: float
    ascvd_tier: str
    ascvd_tier_ar: str
    vascular_age_estimate: int


class XaiAttributionItem(BaseModel):
    feature: str
    label_ar: str
    importance_weight: float


class TrajectoryPredictionResponse(BaseModel):
    current_hemodynamics: Dict[str, Any]
    rate_of_change_mmhg_hr: float
    trend_direction: str
    trend_direction_ar: str
    trend_arrow: str
    predictions: TrajectoryPredictionsOutput
    risk_stratification: RiskStratificationOutput
    xai_feature_attributions: List[XaiAttributionItem]
    confidence_score: float
    clinical_action_ar: str
    forecast_timestamp: str


class AbpmProfileResponse(BaseModel):
    total_readings: int
    has_sufficient_data: bool
    daytime: Dict[str, Any]
    nighttime: Dict[str, Any]
    diurnal_profile: Dict[str, Any]
    summary_ar: str


class AccuracyBenchmarkResponse(BaseModel):
    total_clinical_cohorts_evaluated: int
    overall_concordance_rate_percent: float
    hypertensive_emergency_sensitivity_percent: float
    preeclampsia_sensitivity_percent: float
    trajectory_mape_percent: float
    is_clinical_grade: bool
    standards_compliance: List[str]
    cohort_breakdown: List[Dict[str, Any]]
    evaluation_timestamp: str


class BatchReadingItem(BaseModel):
    systolic: int = Field(..., ge=60, le=260)
    diastolic: int = Field(..., ge=40, le=160)
    pulse: Optional[int] = Field(None, ge=30, le=220)
    timestamp: Optional[str] = None
    measurementSource: Optional[str] = "abpm"
    arm: Optional[str] = "right"
    posture: Optional[str] = "seated"
    symptoms: Optional[Dict[str, Any]] = None


class BatchReadingsRequest(BaseModel):
    patient_id: str = Field(..., description="معرف المريض لاستيراد القراءات دفعة واحدة")
    readings: List[BatchReadingItem] = Field(..., min_length=1, description="مصفوفة القراءات المتتابعة")
    metadata: Optional[Dict[str, Any]] = Field(default_factory=dict)
