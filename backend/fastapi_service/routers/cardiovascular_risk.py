"""
Health Vibe AI - Integrated Cardiovascular Risk Assessment Router (FastAPI)
File: backend/fastapi_service/routers/cardiovascular_risk.py

Links hypertension readings with cardiovascular risk factors (age, smoking, diabetes, lipids, CKD),
executes calibrated ML risk scoring with XAI attributions & counterfactual reductions,
verifies 25-cohort clinical accuracy benchmarks, and enforces Cardiologist/Internist RBAC sign-off.
"""

import hashlib
import hmac
from datetime import datetime, timezone
from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException, status, Path

from ..schemas.cardiovascular_risk import (
    CardiovascularRiskRequest,
    CardiovascularReviewRequest
)
from ..core.cardiovascular_ml_model import get_cardiovascular_model_manager
from .hypertension import _PATIENT_READINGS_DB

router = APIRouter(
    prefix="/cardiovascular-risk",
    tags=["9. تقييم الخطر القلبي الوعائي المتكامل (Integrated Cardiovascular Risk)"]
)

AUTHORIZED_CV_ROLES = {
    "cardiologist",
    "interventional_cardiologist",
    "internal_medicine_physician",
    "nephrologist"
}

_CV_ASSESSMENTS_DB: Dict[str, Dict[str, Any]] = {}
_PATIENT_CV_INDEX: Dict[str, List[str]] = {}


def _reset_cv_db_for_testing():
    _CV_ASSESSMENTS_DB.clear()
    _PATIENT_CV_INDEX.clear()


def _resolve_bp_linkage(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Auto-links patient's stored hypertension readings when systolic/diastolic are omitted."""
    patient_id = payload.get("patient_id")
    linked_source = "manual_form_input"
    linked_count = 0

    if patient_id and patient_id in _PATIENT_READINGS_DB and _PATIENT_READINGS_DB[patient_id]:
        readings = _PATIENT_READINGS_DB[patient_id]
        linked_count = len(readings)
        if payload.get("systolic") is None or payload.get("diastolic") is None:
            payload["systolic"] = round(sum(r["systolic"] for r in readings) / linked_count)
            payload["diastolic"] = round(sum(r["diastolic"] for r in readings) / linked_count)
            linked_source = "hypertension_module_longitudinal_average"
        else:
            linked_source = "manual_input_with_hypertension_history_linked"

    return {"source": linked_source, "linked_readings_count": linked_count}


@router.get("/clinical-variables", summary="المتغيرات السريرية والاستبيان التخصصي لتقييم الخطر القلبي الوعائي")
async def get_clinical_variables():
    return {
        "ok": True,
        "module_id": "integrated_cardiovascular_risk_hypertension",
        "standards": [
            "ACC/AHA 2024 Pooled Cohort Equations & Primary Prevention",
            "ESC/ESH 2023 SCORE2 / SCORE2-OP High-Risk Region (MENA)",
            "Egyptian Society of Cardiology (EgSC) & ESHS Consensus",
            "KDIGO 2024 CKD-Cardiovascular Risk Guidelines"
        ],
        "biomarkers": ["systolic", "diastolic", "age", "total_cholesterol", "ldl_c", "hdl_c", "triglycerides", "hba1c", "egfr", "bmi"],
        "questionnaire_pillars": [
            "hypertension_linkage_and_control",
            "smoking_and_tobacco_exposure",
            "diabetes_and_metabolic_profile",
            "personal_family_and_hmod_history",
            "acs_angina_and_vascular_red_flags",
            "special_populations_and_drug_safety"
        ],
        "risk_tiers": ["LOW_RISK", "BORDERLINE_RISK", "INTERMEDIATE_RISK", "HIGH_RISK", "VERY_HIGH_RISK"]
    }


@router.post("/assess", status_code=status.HTTP_201_CREATED, summary="تقييم الخطر القلبي الوعائي المتكامل وربطه بقراءات الضغط")
async def assess_cardiovascular_risk(request: CardiovascularRiskRequest):
    mgr = get_cardiovascular_model_manager()
    payload = request.model_dump(mode="json")
    linkage = _resolve_bp_linkage(payload)

    try:
        prediction = mgr.predict_ml_risk(payload)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_CV_INPUTS", "message": str(e)}
        )

    now_iso = datetime.now(timezone.utc).isoformat()
    assessment_id = f"hv_cvr_{int(datetime.now(timezone.utc).timestamp() * 1000)}"
    patient_id = request.patient_id or "anonymous_patient"

    record = {
        "assessment_id": assessment_id,
        "patient_id": patient_id,
        "clinic_id": request.clinic_id,
        "bp_linkage": {**linkage, **prediction["hemodynamics"]},
        "prediction": prediction,
        "specialist_review": {"status": "PENDING_CARDIOLOGIST_OR_INTERNIST_REVIEW"},
        "created_at": now_iso
    }

    _CV_ASSESSMENTS_DB[assessment_id] = record
    _PATIENT_CV_INDEX.setdefault(patient_id, []).append(assessment_id)

    return {"success": True, "assessment": record}


@router.post("/predict-ml", summary="استدلال نموذج الذكاء الاصطناعي للخطر القلبي الوعائي (Platt + XAI + What-If)")
async def predict_cardiovascular_ml(request: CardiovascularRiskRequest):
    mgr = get_cardiovascular_model_manager()
    payload = request.model_dump(mode="json")
    linkage = _resolve_bp_linkage(payload)

    try:
        prediction = mgr.predict_ml_risk(payload)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_CV_INPUTS", "message": str(e)}
        )

    return {
        "success": True,
        "bp_linkage": linkage,
        "prediction": prediction
    }


@router.get("/model-benchmark", summary="فحص دقة نموذج الخطر القلبي الوعائي مقابل 25 حالة سريرية مرجعية")
async def get_model_benchmark():
    mgr = get_cardiovascular_model_manager()
    benchmark = mgr.evaluate_benchmark()
    return {
        "success": True,
        "benchmark": benchmark
    }


@router.post("/review", summary="مراجعة واعتماد استشاري القلب أو الباطنة للخطر القلبي الوعائي")
async def review_cardiovascular_risk(request: CardiovascularReviewRequest):
    record = _CV_ASSESSMENTS_DB.get(request.assessment_id)
    if not record:
        raise HTTPException(status_code=404, detail={"error": "CV_ASSESSMENT_NOT_FOUND", "message": "التقييم غير موجود."})

    role = request.specialist_role.strip().lower()
    if role not in AUTHORIZED_CV_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error": "DOCTOR_CREDENTIALS_REQUIRED", "message": "الاعتماد مقصور على استشاري القلب أو الباطنة أو الكلى."}
        )

    lic = request.license_number.strip()
    if len(lic) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_SYNDICATE_LICENSE", "message": "رقم قيد نقابة الأطباء يجب ألا يقل عن 5 خانات."}
        )

    now_iso = datetime.now(timezone.utc).isoformat()
    tier = record["prediction"]["risk_tier"]
    sig_basis = f"{record['assessment_id']}|{record['patient_id']}|{request.reviewer_id}|{lic}|{tier}|{now_iso}".encode("utf-8")
    sig_hash = hmac.new(b"healthvibe_cv_risk_key_2026", sig_basis, hashlib.sha256).hexdigest()

    record["specialist_review"] = {
        "status": "SPECIALIST_CERTIFIED",
        "reviewer_id": request.reviewer_id,
        "reviewer_name": request.reviewer_name,
        "specialist_role": role,
        "license_number": lic,
        "clinical_notes": request.clinical_notes,
        "statin_and_bp_plan": request.statin_and_bp_plan,
        "followup_weeks": request.followup_weeks,
        "signature_hash": sig_hash,
        "reviewed_at": now_iso
    }

    return {"success": True, "assessment": record}


@router.get("/patient/{patient_id}/history", summary="سجل تقييمات الخطر القلبي الوعائي للمريض")
async def get_patient_cv_history(patient_id: str = Path(..., description="معرف المريض")):
    ids = _PATIENT_CV_INDEX.get(patient_id, [])
    records = [_CV_ASSESSMENTS_DB[i] for i in ids if i in _CV_ASSESSMENTS_DB]
    return {
        "success": True,
        "patient_id": patient_id,
        "count": len(records),
        "assessments": records
    }
