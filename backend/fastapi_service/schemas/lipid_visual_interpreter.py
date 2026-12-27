"""
Health Vibe AI - Simplified Visual Lipid Interpreter Pydantic V2 Schemas (FastAPI)
File: backend/fastapi_service/schemas/lipid_visual_interpreter.py
"""

from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, model_validator


class GenderEnum(str, Enum):
    MALE = "male"
    FEMALE = "female"


class CommunicationLevelEnum(str, Enum):
    SIMPLE_PATIENT_AR = "simple_patient_ar"
    DETAILED_CLINICAL = "detailed_clinical"


class LipidVisualInterpretRequest(BaseModel):
    patient_id: Optional[str] = Field(None)
    clinic_id: Optional[str] = Field(None)
    lipid_assessment_id: Optional[str] = Field(None, description="Optional linked assessment ID from Lipid Module")

    # Core Demographics & Lipid Panel (optional when auto-linked via lipid_assessment_id or patient_id)
    age: Optional[int] = Field(None, ge=2, le=110)
    gender: Optional[GenderEnum] = Field(None)
    total_cholesterol: Optional[float] = Field(None, ge=80.0, le=650.0)
    ldl_c: Optional[float] = Field(None, ge=20.0, le=500.0)
    hdl_c: Optional[float] = Field(None, ge=10.0, le=150.0)
    triglycerides: Optional[float] = Field(None, ge=25.0, le=5000.0)

    # Lab Quality Context
    fasting_hours: Optional[float] = Field(None, ge=0.0, le=24.0)
    recent_acute_illness_or_infection: bool = Field(False)

    # Lifestyle & Shared Decision-Making
    saturated_fat_or_fried_foods_freq: Optional[str] = Field("moderate")
    refined_carbs_and_sugars_high: bool = Field(False)
    weekly_exercise_minutes: Optional[int] = Field(None, ge=0, le=2500)
    smoking_or_shisha_active: bool = Field(False)
    abdominal_obesity_present: bool = Field(False)
    preferred_communication_level: CommunicationLevelEnum = Field(CommunicationLevelEnum.SIMPLE_PATIENT_AR)
    tried_lifestyle_3_months_before: bool = Field(False)
    prior_statin_intolerance_or_fear: bool = Field(False)
    willingness_for_daily_medication: Optional[str] = Field("open_to_doctor_advice")

    # Cardiovascular Risk Context
    systolic: Optional[float] = Field(None, ge=60.0, le=260.0)
    diastolic: Optional[float] = Field(None, ge=40.0, le=160.0)
    has_diabetes: bool = Field(False)
    hba1c: Optional[float] = Field(None, ge=3.5, le=20.0)
    established_ascvd: bool = Field(False)
    family_history_premature_cad: bool = Field(False)
    cac_score: Optional[float] = Field(None, ge=0.0, le=5000.0)

    # Pharmacotherapy Safety & Red Flags
    is_pregnant_or_breastfeeding: bool = Field(False)
    active_liver_disease_or_high_alt: bool = Field(False)
    unexplained_muscle_pain_or_high_ck: bool = Field(False)
    takes_interacting_meds_cyclosporine_macrolides: bool = Field(False)
    acute_epigastric_pain_radiating_back: bool = Field(False)

    @model_validator(mode="after")
    def validate_physiological_ratios(self):
        if self.total_cholesterol is not None and self.hdl_c is not None:
            if self.hdl_c >= self.total_cholesterol:
                raise ValueError("Total Cholesterol must be strictly greater than HDL-C.")
        if self.systolic is not None and self.diastolic is not None:
            if self.systolic <= self.diastolic:
                raise ValueError("Systolic BP must be strictly greater than Diastolic BP.")
        return self


class LipidVisualPhysicianReviewRequest(BaseModel):
    interpretation_id: str = Field(..., min_length=3)
    reviewer_id: Optional[str] = Field("DOC-LIPID-VISUAL")
    reviewer_name: str = Field(..., min_length=2)
    specialist_role: str = Field(..., min_length=2)
    license_number: str = Field(..., min_length=1)
    final_treatment_decision: Optional[str] = Field(None)
    patient_friendly_doctor_message_ar: Optional[str] = Field("")
    prescribed_regimen_summary: Optional[str] = Field("")
    recheck_weeks: int = Field(12, ge=2, le=52)
    released_to_patient: bool = Field(True)
