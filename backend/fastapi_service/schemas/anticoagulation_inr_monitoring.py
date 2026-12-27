"""
Health Vibe AI - Longitudinal Anticoagulation & INR / D-Dimer Monitoring Pydantic V2 Schemas
File: backend/fastapi_service/schemas/anticoagulation_inr_monitoring.py
"""

from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field, model_validator


class AnticoagIndicationEnum(str, Enum):
    AFIB = "afib_stroke_prevention"
    DVT_PE = "dvt_pe_treatment_or_prevention"
    MECH_AORTIC = "mechanical_aortic_valve"
    MECH_MITRAL = "mechanical_mitral_valve"
    APS = "antiphospholipid_syndrome_aps"
    POST_VTE_SURVEILLANCE = "post_vte_d_dimer_surveillance"


class AnticoagDrugEnum(str, Enum):
    WARFARIN = "warfarin_marevan"
    DOAC = "doac_apixaban_rivaroxaban"
    LMWH = "lmwh_enoxaparin"
    NONE_SURVEILLANCE = "none_post_treatment_surveillance"


class InrDDimerLogRequest(BaseModel):
    patient_id: Optional[str] = Field(None)
    clinic_id: Optional[str] = Field(None)
    thrombosis_assessment_id: Optional[str] = Field(None)

    age: int = Field(..., ge=1, le=110)
    indication: AnticoagIndicationEnum = Field(AnticoagIndicationEnum.AFIB)
    anticoagulant_drug: AnticoagDrugEnum = Field(AnticoagDrugEnum.WARFARIN)
    target_inr_min: Optional[float] = Field(None, ge=0.8, le=3.5)
    target_inr_max: Optional[float] = Field(None, ge=1.2, le=4.5)
    warfarin_weekly_dose_mg: Optional[float] = Field(None, ge=0.0, le=250.0)

    # Lab Values
    inr: Optional[float] = Field(None, ge=0.5, le=20.0)
    d_dimer_ng_ml: Optional[float] = Field(None, ge=10.0, le=50000.0)
    pt_seconds: Optional[float] = Field(None, ge=6.0, le=150.0)
    platelets_k_ul: Optional[float] = Field(None, ge=2.0, le=2000.0)
    hemoglobin_g_dl: Optional[float] = Field(None, ge=3.0, le=24.0)
    egfr: Optional[float] = Field(None, ge=3.0, le=160.0)
    days_since_last_test: Optional[int] = Field(None, ge=0, le=365)

    # Bleeding & Clot Red Flags
    active_major_bleeding: bool = Field(False)
    intracranial_bleed_red_flags: bool = Field(False)
    minor_bleeding_bruising_gums: bool = Field(False)
    new_unilateral_leg_swelling_pain: bool = Field(False)
    new_sudden_shortness_of_breath_or_chest_pain: bool = Field(False)

    # Adherence, MENA Vitamin K Diet, Drug Interactions & Special Safety
    missed_or_doubled_doses_last_week: bool = Field(False)
    sudden_vitamin_k_diet_change: bool = Field(False)
    started_antibiotics_or_interacting_meds: bool = Field(False)
    nsaid_or_aspirin_self_medication: bool = Field(False)
    is_pregnant_or_breastfeeding: bool = Field(False)
    upcoming_surgery_or_dental_extraction_14d: bool = Field(False)

    @model_validator(mode="after")
    def validate_labs_and_target(self):
        if self.inr is None and self.d_dimer_ng_ml is None:
            raise ValueError("At least one of INR or D-Dimer must be provided.")
        if self.target_inr_min is not None and self.target_inr_max is not None:
            if self.target_inr_min >= self.target_inr_max:
                raise ValueError("target_inr_min must be strictly less than target_inr_max.")
        return self


class InrPhysicianAdjustmentRequest(BaseModel):
    log_id: str = Field(..., min_length=3)
    reviewer_id: Optional[str] = Field("DOC-INR-CLINIC")
    reviewer_name: str = Field(..., min_length=2)
    specialist_role: str = Field(..., min_length=2)
    license_number: str = Field(..., min_length=1)
    hold_doses_count: int = Field(0, ge=0, le=7)
    approved_weekly_warfarin_dose_mg: Optional[float] = Field(None, ge=0.0, le=250.0)
    dose_schedule_instructions_ar: Optional[str] = Field("")
    vitamin_k_given: bool = Field(False)
    next_inr_test_in_days: int = Field(14, ge=1, le=90)
