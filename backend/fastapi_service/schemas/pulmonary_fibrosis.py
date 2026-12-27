"""
Health Vibe AI - Pulmonary Fibrosis Expansion (IPF / ILD & Longitudinal FVC) Pydantic V2 Schemas
File: backend/fastapi_service/schemas/pulmonary_fibrosis.py
"""

from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class GenderEnum(str, Enum):
    MALE = "male"
    FEMALE = "female"


class HrctPatternEnum(str, Enum):
    NOT_PERFORMED = "not_performed"
    UIP_DEFINITE = "uip_definite"
    UIP_PROBABLE = "uip_probable"
    INDETERMINATE_FOR_UIP = "indeterminate_for_uip"
    ALTERNATIVE_NSIP_OR_HP = "alternative_nsip_or_hp"


class AntifibroticDrugEnum(str, Enum):
    NONE = "none"
    NINTEDANIB = "nintedanib"
    PIRFENIDONE = "pirfenidone"
    IMMUNOSUPPRESSANT_CTD_ILD = "immunosuppressant_ctd_ild"


class PulmonaryFibrosisRequest(BaseModel):
    patient_id: Optional[str] = Field(None)
    clinic_id: Optional[str] = Field(None)

    # Demographics & Core Spirometry
    age: int = Field(..., ge=12, le=110)
    gender: GenderEnum = Field(GenderEnum.MALE)
    fvc_percent_predicted: float = Field(..., ge=15.0, le=150.0)
    baseline_fvc_percent_predicted: Optional[float] = Field(None, ge=15.0, le=150.0)
    fvc_liters: Optional[float] = Field(None, ge=0.4, le=8.0)
    baseline_fvc_liters: Optional[float] = Field(None, ge=0.4, le=8.0)
    months_since_baseline_fvc: Optional[float] = Field(None, ge=0.5, le=60.0)

    # Gas Exchange & Oxygenation
    dlco_percent_predicted: Optional[float] = Field(None, ge=5.0, le=150.0)
    baseline_dlco_percent_predicted: Optional[float] = Field(None, ge=5.0, le=150.0)
    dlco_unable_to_perform_severe: bool = Field(False)
    spo2_rest_percent: Optional[float] = Field(None, ge=50.0, le=100.0)
    spo2_exertional_nadir_percent: Optional[float] = Field(None, ge=45.0, le=100.0)
    six_mwt_distance_meters: Optional[float] = Field(None, ge=0.0, le=900.0)

    # AE-IPF & Chronic Symptoms
    acute_worsening_dyspnea_lt_30d: bool = Field(False)
    new_fever_or_hypoxemic_distress: bool = Field(False)
    chronic_dry_cough: bool = Field(False)
    progressive_exertional_dyspnea: bool = Field(False)
    mmrc_dyspnea_grade: Optional[int] = Field(None, ge=0, le=4)
    velcro_bibasilar_crackles: bool = Field(False)
    digital_clubbing: bool = Field(False)
    symptom_duration_months: Optional[float] = Field(None, ge=0.0, le=240.0)

    # HRCT & PH-ILD
    hrct_pattern: HrctPatternEnum = Field(HrctPatternEnum.NOT_PERFORMED)
    radiological_progression_hrct: bool = Field(False)
    echo_rvsp_mmhg: Optional[float] = Field(None, ge=10.0, le=140.0)

    # Secondary Causes & Exposures
    autoimmune_ctd_symptoms: bool = Field(False)
    occupational_or_antigen_exposure: bool = Field(False)
    smoking_history: bool = Field(False)
    fibrogenic_drug_exposure: bool = Field(False)

    # Antifibrotic Therapy & Safety
    current_antifibrotic: AntifibroticDrugEnum = Field(AntifibroticDrugEnum.NONE)
    alt_u_l: Optional[float] = Field(None, ge=5.0, le=1500.0)
    ast_u_l: Optional[float] = Field(None, ge=5.0, le=1500.0)
    severe_gi_diarrhea_or_rash: bool = Field(False)
    is_pregnant_or_breastfeeding: bool = Field(False)


class PulmonaryFibrosisSpecialistReviewRequest(BaseModel):
    assessment_id: str = Field(..., min_length=3)
    reviewer_id: Optional[str] = Field("DOC-PULM-ILD")
    reviewer_name: str = Field(..., min_length=2)
    specialist_role: str = Field(..., min_length=2)
    license_number: str = Field(..., min_length=1)
    confirmed_diagnosis_classification: Optional[str] = Field(None)
    approved_antifibrotic_plan: Optional[str] = Field("CONTINUE_MONITORING")
    oxygen_prescription_ar: Optional[str] = Field("")
    mdt_notes_ar: Optional[str] = Field("")
    next_fvc_retest_months: int = Field(3, ge=1, le=24)
