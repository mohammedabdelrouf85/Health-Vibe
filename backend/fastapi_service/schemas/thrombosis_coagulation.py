"""
Health Vibe AI - Thrombosis & Coagulation Pydantic V2 Schemas (FastAPI)
File: backend/fastapi_service/schemas/thrombosis_coagulation.py
"""

from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class AnticoagulantEnum(str, Enum):
    NONE = "none"
    WARFARIN = "warfarin"
    DOAC = "doac_apixaban_rivaroxaban"
    LMWH = "lmwh_enoxaparin"
    UFH = "unfractionated_heparin"
    ANTIPLATELET = "antiplatelet_aspirin_clopidogrel"


class ThrombosisCoagulationRequest(BaseModel):
    patient_id: Optional[str] = Field(None)
    clinic_id: Optional[str] = Field(None)

    # Demographics & Vitals
    age: int = Field(..., ge=1, le=110)
    bmi: Optional[float] = Field(None, ge=10.0, le=85.0)
    heart_rate_bpm: Optional[float] = Field(None, ge=30.0, le=240.0)
    spo2_percent: Optional[float] = Field(None, ge=50.0, le=100.0)
    systolic_bp: Optional[float] = Field(None, ge=50.0, le=260.0)

    # Acute Red Flags
    severe_chest_pain_or_sudden_dyspnea: bool = Field(False)
    syncope_or_near_collapse: bool = Field(False)
    hemoptysis: bool = Field(False)
    active_major_bleeding: bool = Field(False)

    # Wells DVT Criteria
    active_cancer: bool = Field(False)
    paralysis_or_plaster_immobilization: bool = Field(False)
    bedridden_gt_3_days_or_major_surgery_12w: bool = Field(False)
    localized_tenderness_deep_veins: bool = Field(False)
    entire_leg_swollen: bool = Field(False)
    calf_circumference_diff_cm: Optional[float] = Field(None, ge=0.0, le=25.0)
    pitting_edema_symptomatic_leg: bool = Field(False)
    collateral_superficial_veins: bool = Field(False)
    previous_dvt_or_pe: bool = Field(False)
    alternative_diagnosis_as_likely_as_dvt: bool = Field(False)

    # Wells PE Criteria
    clinical_signs_of_dvt: bool = Field(False)
    pe_most_likely_diagnosis: bool = Field(False)
    surgery_or_immobilization_4w: bool = Field(False)

    # Caprini Factors
    minor_surgery_planned_or_recent: bool = Field(False)
    major_surgery_gt_45_min: bool = Field(False)
    varicose_veins: bool = Field(False)
    oral_contraceptives_or_hrt: bool = Field(False)
    central_venous_access: bool = Field(False)
    family_history_vte: bool = Field(False)
    known_thrombophilia: bool = Field(False)
    stroke_within_1_month: bool = Field(False)
    hip_pelvis_leg_fracture_or_arthroplasty_1m: bool = Field(False)
    acute_spinal_cord_injury_1m: bool = Field(False)

    # Coagulation Labs & Anticoagulation
    d_dimer_ng_ml: Optional[float] = Field(None, ge=10.0, le=50000.0)
    inr: Optional[float] = Field(None, ge=0.5, le=20.0)
    pt_seconds: Optional[float] = Field(None, ge=6.0, le=150.0)
    aptt_seconds: Optional[float] = Field(None, ge=15.0, le=250.0)
    platelets_k_ul: Optional[float] = Field(None, ge=2.0, le=2000.0)
    hemoglobin_g_dl: Optional[float] = Field(None, ge=3.0, le=24.0)
    egfr: Optional[float] = Field(None, ge=3.0, le=160.0)
    current_anticoagulant: AnticoagulantEnum = Field(AnticoagulantEnum.NONE)

    # Bleeding & Special Populations
    is_pregnant_or_postpartum_6w: bool = Field(False)
    history_recurrent_miscarriage_or_stillbirth: bool = Field(False)
    prior_gi_or_intracranial_bleeding: bool = Field(False)
    recent_heparin_exposure_14d: bool = Field(False)


class ThrombosisSpecialistReviewRequest(BaseModel):
    assessment_id: str = Field(..., min_length=3)
    reviewer_id: Optional[str] = Field("DOC-THROMBOSIS-SPECIALIST")
    reviewer_name: str = Field(..., min_length=2)
    specialist_role: str = Field(..., min_length=2)
    license_number: str = Field(..., min_length=1)
    approved_clinical_disposition: Optional[str] = Field(None)
    imaging_order: Optional[str] = Field("")
    anticoagulation_plan_ar: Optional[str] = Field("")
    clinical_notes: Optional[str] = Field("")
