"""
Health Vibe AI - Lipid / Dyslipidemia Pydantic V2 Schemas (FastAPI)
File: backend/fastapi_service/schemas/lipid_dyslipidemia.py
"""

from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, model_validator


class GenderEnum(str, Enum):
    MALE = "male"
    FEMALE = "female"


class SmokingStatusEnum(str, Enum):
    NEVER = "never"
    FORMER = "former"
    CURRENT = "current"


class LipidDyslipidemiaRequest(BaseModel):
    patient_id: Optional[str] = Field(None)
    clinic_id: Optional[str] = Field(None)
    age: int = Field(..., ge=2, le=110)
    gender: GenderEnum = Field(GenderEnum.MALE)

    # Full Lipid Panel
    total_cholesterol: float = Field(..., ge=80.0, le=650.0)
    ldl_c: Optional[float] = Field(None, ge=20.0, le=500.0)
    hdl_c: float = Field(..., ge=10.0, le=150.0)
    triglycerides: float = Field(..., ge=25.0, le=5000.0)
    fasting_hours: Optional[float] = Field(None, ge=0.0, le=24.0)
    apob_mg_dl: Optional[float] = Field(None, ge=30.0, le=300.0)
    lp_a_nmol_l: Optional[float] = Field(None, ge=0.0, le=600.0)

    # ASCVD & BP Linkage
    systolic: Optional[float] = Field(None, ge=60.0, le=260.0)
    diastolic: Optional[float] = Field(None, ge=40.0, le=160.0)
    on_bp_treatment: bool = Field(False)
    smoking_status: SmokingStatusEnum = Field(SmokingStatusEnum.NEVER)
    shisha_waterpipe_use: bool = Field(False)
    has_diabetes: bool = Field(False)
    hba1c: Optional[float] = Field(None, ge=3.5, le=20.0)
    egfr: Optional[float] = Field(None, ge=5.0, le=160.0)
    cac_score: Optional[float] = Field(None, ge=0.0, le=5000.0)

    # DLCN Familial Hypercholesterolemia Screening
    family_history_premature_cad: bool = Field(False)
    family_history_high_ldl: bool = Field(False)
    tendon_xanthomas: bool = Field(False)
    premature_corneal_arcus_under_45: bool = Field(False)

    # Secondary Causes & Statin Safety
    tsh_miu_l: Optional[float] = Field(None, ge=0.01, le=100.0)
    has_hypothyroidism: bool = Field(False)
    has_ckd_or_nephrotic: bool = Field(False)
    has_fatty_liver_masld: bool = Field(False)
    alcohol_heavy_use: bool = Field(False)
    on_statin_therapy: bool = Field(False)
    statin_intensity: Optional[str] = Field("none")
    statin_muscle_pain_myalgia: bool = Field(False)
    alt_u_l: Optional[float] = Field(None, ge=5.0, le=1000.0)
    ck_u_l: Optional[float] = Field(None, ge=15.0, le=15000.0)

    # Special Populations & Critical Red Flags
    established_ascvd: bool = Field(False)
    is_pregnant_or_breastfeeding: bool = Field(False)
    acute_epigastric_pain_radiating_back: bool = Field(False)

    @model_validator(mode="after")
    def validate_ratios(self):
        if self.hdl_c >= self.total_cholesterol:
            raise ValueError("Total Cholesterol must be strictly greater than HDL-C.")
        if self.systolic is not None and self.diastolic is not None and self.systolic <= self.diastolic:
            raise ValueError("Systolic BP must be strictly greater than Diastolic BP.")
        return self


class LipidSpecialistReviewRequest(BaseModel):
    assessment_id: str = Field(..., min_length=3)
    reviewer_id: Optional[str] = Field("DOC-LIPID-SPECIALIST")
    reviewer_name: str = Field(..., min_length=2)
    specialist_role: str = Field(..., min_length=2)
    license_number: str = Field(..., min_length=1)
    approved_ldl_target_mg_dl: Optional[float] = Field(None, ge=30.0, le=160.0)
    approved_lipid_therapy_plan: Optional[str] = Field(None)
    clinical_notes: Optional[str] = Field("")
    retest_interval_weeks: int = Field(8, ge=2, le=52)
