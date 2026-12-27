"""
Health Vibe AI - Pulmonary Fibrosis Expansion (IPF / ILD & FVC) FastAPI Router
File: backend/fastapi_service/routers/pulmonary_fibrosis.py

Endpoints under `/api/v1/pulmonary-fibrosis`:
- GET  /clinical-variables
- POST /assess (auto-links earliest stored FVC/DLCO baseline for longitudinal patient tracking)
- POST /predict-ml
- GET  /model-benchmark
- GET  /assessment/{assessment_id}
- GET  /patient/{patient_id}/dashboard
- POST /review (Pulmonologist / ILD Specialist RBAC + Egyptian Syndicate license + HMAC-SHA256)
"""

import hashlib
import hmac
from datetime import datetime, timezone
from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException, status

from ..schemas.pulmonary_fibrosis import (
    PulmonaryFibrosisRequest,
    PulmonaryFibrosisSpecialistReviewRequest
)
from ..core.pulmonary_fibrosis_ml_model import get_pulmonary_fibrosis_model_manager

router = APIRouter(
    prefix="/pulmonary-fibrosis",
    tags=["16. توسعة وحدة الصدر — التليف الرئوي (Pulmonary Fibrosis / IPF / ILD & FVC)"]
)

AUTHORIZED_PF_ROLES = {
    "pulmonologist",
    "ild_specialist",
    "thoracic_radiologist",
    "rheumatologist",
    "internal_medicine_physician",
    "critical_care_physician",
    "emergency_medicine_physician"
}

_PF_ASSESSMENTS_DB: Dict[str, Dict[str, Any]] = {}
_PATIENT_PF_INDEX: Dict[str, List[str]] = {}


def _reset_pf_db_for_testing():
    _PF_ASSESSMENTS_DB.clear()
    _PATIENT_PF_INDEX.clear()


@router.get("/clinical-variables", summary="المتغيرات السريرية ومحاور التقييم الـ 6 للتليف الرئوي (IPF/ILD & FVC)")
async def get_clinical_variables():
    return {
        "ok": True,
        "module_id": "pulmonary_fibrosis_ipf_ild_expansion",
        "specialty_consent_version": "HealthVibe-Pulmonary-Fibrosis-ILD-Consent-v1.0",
        "standards": [
            "ATS/ERS/JRS/ALAT 2022-2024 Official Clinical Practice Guideline: IPF & PPF",
            "GAP Index & Staging System for IPF (Stages I-III)",
            "Longitudinal FVC (% predicted & mL/year) & DLCO Decline Tracking",
            "Antifibrotic Safety Monitoring (Nintedanib / Pirfenidone)"
        ],
        "biomarkers": [
            "age", "fvc_percent_predicted", "baseline_fvc_percent_predicted",
            "fvc_liters", "baseline_fvc_liters", "months_since_baseline_fvc",
            "dlco_percent_predicted", "baseline_dlco_percent_predicted",
            "spo2_rest_percent", "spo2_exertional_nadir_percent",
            "six_mwt_distance_meters", "mmrc_dyspnea_grade", "alt_u_l", "echo_rvsp_mmhg"
        ],
        "questionnaire_pillars": [
            "ae_ipf_and_hypoxia_red_flags",
            "chronic_ild_symptoms_and_exam",
            "spirometry_fvc_dlco_longitudinal_tracking",
            "hrct_pattern_and_ppf_radiology",
            "etiology_exposures_and_ctd_screen",
            "antifibrotic_therapy_and_liver_safety"
        ]
    }


@router.post("/assess", status_code=status.HTTP_201_CREATED, summary="تسجيل تقييم التليف الرئوي (IPF/ILD) وربط السعة الحيوية المرجعية FVC تلقائياً")
async def assess_pulmonary_fibrosis(request: PulmonaryFibrosisRequest):
    mgr = get_pulmonary_fibrosis_model_manager()
    payload = request.model_dump(mode="json")
    patient_id = request.patient_id or "anonymous_patient"

    prev_ids = _PATIENT_PF_INDEX.get(patient_id, [])
    linkage_source = "direct_input"
    if prev_ids and payload.get("baseline_fvc_percent_predicted") is None:
        earliest = _PF_ASSESSMENTS_DB[prev_ids[0]]
        payload["baseline_fvc_percent_predicted"] = earliest["fvc_percent_predicted"]
        if payload.get("baseline_fvc_liters") is None and earliest.get("fvc_liters") is not None:
            payload["baseline_fvc_liters"] = earliest["fvc_liters"]
        if payload.get("baseline_dlco_percent_predicted") is None and earliest.get("dlco_percent_predicted") is not None:
            payload["baseline_dlco_percent_predicted"] = earliest["dlco_percent_predicted"]
        linkage_source = "longitudinal_baseline_auto_linked"

    prediction = mgr.predict_ml_risk(payload)
    now_iso = datetime.now(timezone.utc).isoformat()
    asm_id = f"hv_pf_{int(datetime.now(timezone.utc).timestamp() * 1000)}_{len(_PF_ASSESSMENTS_DB) + 1}"

    record = {
        "assessment_id": asm_id,
        "patient_id": patient_id,
        "clinic_id": request.clinic_id,
        "linkage_source": linkage_source,
        "fvc_percent_predicted": request.fvc_percent_predicted,
        "fvc_liters": request.fvc_liters,
        "dlco_percent_predicted": request.dlco_percent_predicted,
        "spo2_rest_percent": request.spo2_rest_percent,
        "prediction": prediction,
        "specialist_review": {"status": "PENDING_PULMONOLOGIST_ILD_REVIEW"},
        "created_at": now_iso
    }
    _PF_ASSESSMENTS_DB[asm_id] = record
    _PATIENT_PF_INDEX.setdefault(patient_id, []).append(asm_id)

    return {"ok": True, "assessment": record}


@router.post("/predict-ml", summary="تشغيل نموذج التليف الرئوي (GAP/PPF/AE-IPF) وXAI بدون تخزين")
async def predict_pf_ml(request: PulmonaryFibrosisRequest):
    mgr = get_pulmonary_fibrosis_model_manager()
    return {"ok": True, "prediction": mgr.predict_ml_risk(request.model_dump(mode="json"))}


@router.get("/model-benchmark", summary="فحص دقة ومعايرة نموذج التليف الرئوي على 25 فئة سريرية")
async def get_model_benchmark():
    mgr = get_pulmonary_fibrosis_model_manager()
    return {"ok": True, "benchmark": mgr.evaluate_accuracy_benchmark()}


@router.get("/assessment/{assessment_id}", summary="استرجاع تقييم التليف الرئوي بالمعرّف")
async def get_assessment(assessment_id: str):
    rec = _PF_ASSESSMENTS_DB.get(assessment_id)
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PF_ASSESSMENT_NOT_FOUND")
    return {"ok": True, "assessment": rec}


@router.get("/patient/{patient_id}/dashboard", summary="لوحة المتابعة الطولية لتطور السعة الحيوية للرئة (FVC) ومؤشر GAP")
async def get_patient_dashboard(patient_id: str):
    ids = _PATIENT_PF_INDEX.get(patient_id, [])
    visits = [_PF_ASSESSMENTS_DB[i] for i in ids if i in _PF_ASSESSMENTS_DB]
    if not visits:
        return {"ok": True, "dashboard": {"patient_id": patient_id, "total_visits": 0, "fvc_series": []}}

    first, latest = visits[0], visits[-1]
    delta = round(latest["fvc_percent_predicted"] - first["fvc_percent_predicted"], 1)
    return {
        "ok": True,
        "dashboard": {
            "patient_id": patient_id,
            "total_visits": len(visits),
            "baseline_fvc_percent": first["fvc_percent_predicted"],
            "latest_fvc_percent": latest["fvc_percent_predicted"],
            "overall_fvc_delta_pct": delta,
            "latest_gap_stage": latest["prediction"]["gap_index"]["stage"],
            "ppf_ever_detected": any(v["prediction"]["fvc_progression"]["ppf_criteria_met"] for v in visits),
            "fvc_series": [
                {
                    "assessment_id": v["assessment_id"],
                    "fvc_percent_predicted": v["fvc_percent_predicted"],
                    "dlco_percent_predicted": v["dlco_percent_predicted"],
                    "gap_stage": v["prediction"]["gap_index"]["stage"],
                    "recorded_at": v["created_at"]
                }
                for v in visits
            ]
        }
    }


@router.post("/review", summary="اعتماد مراجعة استشاري الأمراض الصدرية والتليف الرئوي بتوقيع HMAC-SHA256")
async def submit_specialist_review(request: PulmonaryFibrosisSpecialistReviewRequest):
    rec = _PF_ASSESSMENTS_DB.get(request.assessment_id)
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PF_ASSESSMENT_NOT_FOUND")

    role = request.specialist_role.strip().lower()
    if role not in AUTHORIZED_PF_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"UNAUTHORIZED_SPECIALIST_ROLE: الاعتماد مقصور على طبيب مرخص ({', '.join(sorted(AUTHORIZED_PF_ROLES))})."
        )

    lic = request.license_number.strip()
    if len(lic) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="INVALID_MEDICAL_LICENSE: رقم القيد بنقابة الأطباء المصرية غير صالح (5 خانات على الأقل)."
        )

    reviewed_at = datetime.now(timezone.utc).isoformat()
    pred = rec["prediction"]
    basis = "|".join([
        rec["assessment_id"],
        rec["patient_id"],
        pred["gap_index"]["stage"],
        str(rec["fvc_percent_predicted"]),
        request.approved_antifibrotic_plan or "CONTINUE_MONITORING",
        role,
        lic,
        reviewed_at
    ])
    sig = hmac.new(b"healthvibe-pulmonary-fibrosis-review-key-2026", basis.encode("utf-8"), hashlib.sha256).hexdigest()

    rec["specialist_review"] = {
        "status": "APPROVED_BY_SPECIALIST",
        "reviewer_id": request.reviewer_id,
        "reviewer_name": request.reviewer_name,
        "specialist_role": role,
        "license_number": lic,
        "confirmed_diagnosis_classification": request.confirmed_diagnosis_classification,
        "approved_antifibrotic_plan": request.approved_antifibrotic_plan,
        "oxygen_prescription_ar": request.oxygen_prescription_ar,
        "mdt_notes_ar": request.mdt_notes_ar,
        "next_fvc_retest_months": request.next_fvc_retest_months,
        "reviewed_at": reviewed_at,
        "signature_algorithm": "HMAC-SHA256",
        "signature_sha256": sig
    }
    return {"ok": True, "assessment": rec}
