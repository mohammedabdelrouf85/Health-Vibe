"""
Health Vibe AI - Obesity & Metabolic Health Pydantic V2 Schemas (FastAPI)
File: backend/fastapi_service/schemas/obesity_metabolic.py
"""

from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, model_validator


class GenderEnum(str, Enum):
    MALE = "male"
    FEMALE = "female"


class Glp1AdherenceEnum(str, Enum):
    NONE = "none"
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"


class ObesityMetabolicRequest(BaseModel):
    patient_id: Optional[str] = Field(None, description="Patient unique identifier")
    clinic_id: Optional[str] = Field(None, description="Clinic tenant identifier")
    age: int = Field(..., ge=2, le=110, description="Age in years (2-110)")
    gender: GenderEnum = Field(GenderEnum.MALE, description="Biological sex for MENA IDF & STOP-BANG cutoffs")

    # Anthropometrics
    weight_kg: float = Field(..., ge=10.0, le=350.0, description="Body weight in kg")
    height_cm: float = Field(..., ge=60.0, le=250.0, description="Standing height in cm")
    waist_cm: Optional[float] = Field(None, ge=35.0, le=220.0, description="Waist circumference in cm")
    hip_cm: Optional[float] = Field(None, ge=45.0, le=230.0, description="Hip circumference in cm")
    neck_cm: Optional[float] = Field(None, ge=20.0, le=75.0, description="Neck circumference in cm")
    body_fat_pct: Optional[float] = Field(None, ge=3.0, le=70.0, description="Body fat percentage")
    muscle_mass_kg: Optional[float] = Field(None, ge=5.0, le=130.0, description="Skeletal muscle mass in kg")
    satiety_rating: Optional[int] = Field(None, ge=1, le=10, description="Satiety rating 1-10")

    # Metabolic Syndrome & BP Linkage
    systolic: Optional[float] = Field(None, ge=60.0, le=260.0, description="Systolic BP mmHg (auto-linked if omitted)")
    diastolic: Optional[float] = Field(None, ge=40.0, le=160.0, description="Diastolic BP mmHg (auto-linked if omitted)")
    fasting_glucose: Optional[float] = Field(None, ge=40.0, le=600.0, description="Fasting blood glucose mg/dL")
    hba1c: Optional[float] = Field(None, ge=3.5, le=20.0, description="HbA1c %")
    triglycerides: Optional[float] = Field(None, ge=30.0, le=2000.0, description="Fasting triglycerides mg/dL")
    hdl_c: Optional[float] = Field(None, ge=15.0, le=130.0, description="HDL-C mg/dL")
    has_diabetes: bool = Field(False)
    on_bp_treatment: bool = Field(False)
    on_lipid_treatment: bool = Field(False)
    on_hdl_treatment: bool = Field(False)

    # STOP-BANG Sleep Apnea Screening
    snoring_loudly: bool = Field(False)
    daytime_tiredness: bool = Field(False)
    observed_apnea: bool = Field(False)
    high_blood_pressure: bool = Field(False)
    morning_headache_or_choking: bool = Field(False)

    # Comorbidities & Pharmacotherapy
    has_fatty_liver_masld: bool = Field(False)
    has_pcos_or_hypothyroidism: bool = Field(False)
    has_osteoarthritis_or_gerd: bool = Field(False)
    has_heart_failure_or_ckd: bool = Field(False)
    emotional_or_binge_eating: bool = Field(False)
    on_glp1_or_anti_obesity_meds: bool = Field(False)
    glp1_adherence_level: Glp1AdherenceEnum = Field(Glp1AdherenceEnum.NONE)
    prior_bariatric_surgery: bool = Field(False)

    # Special Populations & Safety Red Flags
    is_pregnant: bool = Field(False)
    pre_pregnancy_bmi: Optional[float] = Field(None, ge=12.0, le=75.0)
    unexplained_weight_loss_30d_pct: Optional[float] = Field(None, ge=0.0, le=30.0)
    acute_weight_gain_72h_kg: Optional[float] = Field(None, ge=0.0, le=20.0)
    daytime_hypoventilation_or_cyanosis: bool = Field(False)

    @model_validator(mode="after")
    def check_bp_ratio(self):
        if self.systolic is not None and self.diastolic is not None:
            if self.systolic <= self.diastolic:
                raise ValueError("Systolic BP must be strictly greater than Diastolic BP.")
        return self


class ObesitySpecialistReviewRequest(BaseModel):
    assessment_id: str = Field(..., min_length=3)
    reviewer_id: Optional[str] = Field("DOC-OBESITY-SPECIALIST")
    reviewer_name: str = Field(..., min_length=2)
    specialist_role: str = Field(..., min_length=2)
    license_number: str = Field(..., min_length=1)
    clinical_notes: Optional[str] = Field("")
    metabolic_care_plan: Optional[str] = Field("")
    pharmacotherapy_or_bariatric_decision: Optional[str] = Field("lifestyle_and_mnt_first")
    sleep_study_referral_ordered: bool = Field(False)
