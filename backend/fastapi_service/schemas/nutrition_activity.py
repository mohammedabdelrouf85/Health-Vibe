"""
Health Vibe AI - Clinical Nutrition (MNT) & Physical Activity Pydantic V2 Schemas
File: backend/fastapi_service/schemas/nutrition_activity.py
"""

from enum import Enum
from typing import Optional, List
from pydantic import BaseModel, Field


class GenderEnum(str, Enum):
    MALE = "male"
    FEMALE = "female"


class ActivityLevelEnum(str, Enum):
    SEDENTARY = "sedentary"
    LIGHTLY_ACTIVE = "lightly_active"
    MODERATELY_ACTIVE = "moderately_active"
    VERY_ACTIVE = "very_active"


class NutritionActivityRequest(BaseModel):
    patient_id: Optional[str] = Field(None)
    clinic_id: Optional[str] = Field(None)
    obesity_assessment_id: Optional[str] = Field(None, description="Optional Obesity assessment ID for automatic linkage")

    age: Optional[int] = Field(None, ge=2, le=110)
    gender: Optional[GenderEnum] = Field(None)
    weight_kg: Optional[float] = Field(None, ge=10.0, le=350.0)
    height_cm: Optional[float] = Field(None, ge=60.0, le=250.0)
    indirect_calorimetry_rmr: Optional[float] = Field(None, ge=700.0, le=4000.0)

    # Dietary Intake & Electrolytes
    daily_calories_kcal: Optional[float] = Field(None, ge=300.0, le=8000.0)
    protein_g: Optional[float] = Field(None, ge=10.0, le=350.0)
    carbs_g: Optional[float] = Field(None, ge=0.0, le=900.0)
    fat_g: Optional[float] = Field(None, ge=5.0, le=300.0)
    fiber_g: Optional[float] = Field(None, ge=0.0, le=120.0)
    sodium_mg: Optional[float] = Field(None, ge=200.0, le=12000.0)
    potassium_mg: Optional[float] = Field(None, ge=500.0, le=7000.0)
    water_liters: Optional[float] = Field(None, ge=0.2, le=10.0)
    meal_timing_pattern: Optional[str] = Field(None)

    # Therapeutic Conditions
    has_hypertension: bool = Field(False)
    has_ckd_or_renal_disease: bool = Field(False)
    has_cirrhosis_or_inborn_error: bool = Field(False)
    has_diabetes_or_prediabetes: bool = Field(False)
    has_heart_failure: bool = Field(False)
    egfr: Optional[float] = Field(None, ge=5.0, le=160.0)

    # Activity & PAR-Q+
    activity_level: ActivityLevelEnum = Field(ActivityLevelEnum.SEDENTARY)
    weekly_aerobic_minutes: Optional[float] = Field(None, ge=0.0, le=1500.0)
    weekly_resistance_days: Optional[int] = Field(None, ge=0, le=7)
    daily_steps: Optional[int] = Field(None, ge=0, le=50000)
    joint_or_mobility_limitations: bool = Field(False)
    cardiac_exertional_red_flags: bool = Field(False)

    # GI, GLP-1 / Bariatric & Micronutrients
    gi_bloating_or_reflux: bool = Field(False)
    on_glp1_or_bariatric_history: Optional[bool] = Field(None)
    vitamin_d_ng_ml: Optional[float] = Field(None, ge=3.0, le=150.0)
    vitamin_b12_pg_ml: Optional[float] = Field(None, ge=50.0, le=2000.0)
    ferritin_ng_ml: Optional[float] = Field(None, ge=2.0, le=1000.0)
    food_allergies_or_intolerances: Optional[List[str]] = Field(default_factory=list)

    # Special Populations
    is_pregnant: Optional[bool] = Field(None)
    pregnancy_trimester: Optional[str] = Field("2")
    taking_folate_and_iron: bool = Field(False)
    unpasteurized_or_listeria_exposure: bool = Field(False)
    pediatric_failure_to_thrive_concern: bool = Field(False)


class NutritionSpecialistReviewRequest(BaseModel):
    plan_id: str = Field(..., min_length=3)
    reviewer_id: Optional[str] = Field("DOC-NUTRITION-SPECIALIST")
    reviewer_name: str = Field(..., min_length=2)
    specialist_role: str = Field(..., min_length=2)
    license_number: str = Field(..., min_length=1)
    approved_diet_protocol: Optional[str] = Field(None)
    approved_calorie_target_kcal: Optional[float] = Field(None, ge=800.0, le=6000.0)
    approved_protein_g: Optional[float] = Field(None, ge=25.0, le=300.0)
    approved_sodium_cap_mg: Optional[float] = Field(None, ge=500.0, le=4000.0)
    exercise_prescription_ar: Optional[str] = Field("")
    supplement_recommendations_ar: Optional[str] = Field("")
    clinical_notes: Optional[str] = Field("")
    followup_interval_weeks: int = Field(4, ge=1, le=52)
