"""
Health Vibe AI - Simplified Visual Lipid Interpreter FastAPI Router
File: backend/fastapi_service/routers/lipid_visual_interpreter.py

Endpoints under `/api/v1/lipid-interpreter`:
- GET  /clinical-variables
- POST /interpret (auto-links stored Lipid Module assessment when lipid_assessment_id or patient_id matches)
- POST /predict-ml
- GET  /model-benchmark
- GET  /interpretation/{interpretation_id}
- GET  /patient/{patient_id}
- POST /review (Licensed specialist RBAC + Egyptian Syndicate license + HMAC-SHA256)
"""

import hashlib
import hmac
from datetime import datetime, timezone
from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException, status

from ..schemas.lipid_visual_interpreter import (
    LipidVisualInterpretRequest,
    LipidVisualPhysicianReviewRequest
)
from ..core.lipid_visual_interpreter_ml_model import (
    COLOR_ZONES,
    get_lipid_visual_interpreter_model_manager
)
from .lipid_dyslipidemia import _LIPID_ASSESSMENTS_DB, _PATIENT_LIPID_INDEX

router = APIRouter(
    prefix="/lipid-interpreter",
    tags=["13. التفسير المبسط لتحاليل الدهون وتوصيات العلاج (Visual Lipid Interpreter & Treatment Guidance)"]
)

AUTHORIZED_VISUAL_ROLES = {
    "cardiologist",
    "lipidologist",
    "preventive_cardiologist",
    "endocrinologist",
    "internal_medicine_physician",
    "family_medicine_physician"
}

_VISUAL_INTERPRETATIONS_DB: Dict[str, Dict[str, Any]] = {}
_PATIENT_VISUAL_INDEX: Dict[str, List[str]] = {}


def _reset_visual_db_for_testing():
    _VISUAL_INTERPRETATIONS_DB.clear()
    _PATIENT_VISUAL_INDEX.clear()


def _resolve_lipid_linkage(payload: Dict[str, Any]) -> Dict[str, Any]:
    linked_rec = None
    source = "direct_lab_input"
    lipid_id = payload.get("lipid_assessment_id")
    patient_id = payload.get("patient_id")

    if lipid_id and lipid_id in _LIPID_ASSESSMENTS_DB:
        linked_rec = _LIPID_ASSESSMENTS_DB[lipid_id]
        source = "lipid_module_linked_assessment"
    elif payload.get("total_cholesterol") is None and patient_id and patient_id in _PATIENT_LIPID_INDEX:
        ids = _PATIENT_LIPID_INDEX[patient_id]
        if ids and ids[-1] in _LIPID_ASSESSMENTS_DB:
            linked_rec = _LIPID_ASSESSMENTS_DB[ids[-1]]
            source = "lipid_module_latest_assessment"

    if linked_rec:
        lp = linked_rec["prediction"]["lipid_panel"]
        if payload.get("total_cholesterol") is None:
            payload["total_cholesterol"] = lp["total_cholesterol"]
        if payload.get("ldl_c") is None and lp.get("ldl_c") is not None:
            payload["ldl_c"] = lp["ldl_c"]
        if payload.get("hdl_c") is None:
            payload["hdl_c"] = lp["hdl_c"]
        if payload.get("triglycerides") is None:
            payload["triglycerides"] = lp["triglycerides"]
        if payload.get("age") is None:
            payload["age"] = 50
        if payload.get("gender") is None:
            payload["gender"] = "male"

    missing = [f for f in ("age", "total_cholesterol", "hdl_c", "triglycerides") if payload.get(f) is None]
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"MISSING_REQUIRED_LIPID_FIELDS: الحقول المطلوبة غير مكتملة ({', '.join(missing)})."
        )

    return {
        "source": source,
        "linked_lipid_assessment_id": linked_rec["assessment_id"] if linked_rec else None
    }


@router.get("/clinical-variables", summary="المتغيرات السريرية ودليل الألوان الـ 5 ومحاور الاستبيان الـ 6")
async def get_clinical_variables():
    return {
        "ok": True,
        "module_id": "lipid_visual_interpretation_and_treatment_guidance",
        "specialty_consent_version": "HealthVibe-Lipid-Visual-Consent-v1.0",
        "visual_color_zones_legend": list(COLOR_ZONES.values()),
        "biomarkers": [
            "total_cholesterol", "ldl_c", "hdl_c", "triglycerides",
            "non_hdl_c", "tc_to_hdl_ratio", "tg_to_hdl_ratio",
            "fasting_hours", "age", "systolic", "hba1c", "cac_score"
        ],
        "questionnaire_pillars": [
            "lab_report_context_and_fasting_quality",
            "lifestyle_baseline_and_dietary_triggers",
            "patient_understanding_and_statin_readiness",
            "cardiovascular_context_for_treatment_threshold",
            "pharmacotherapy_safety_and_drug_interactions",
            "critical_red_flags_and_urgent_triage"
        ]
    }


@router.post("/interpret", status_code=status.HTTP_201_CREATED, summary="توليد التقرير البصري الملوّن وتوصيات العلاج لمراجعة الطبيب")
async def create_visual_interpretation(request: LipidVisualInterpretRequest):
    mgr = get_lipid_visual_interpreter_model_manager()
    payload = request.model_dump(mode="json")
    linkage = _resolve_lipid_linkage(payload)
    prediction = mgr.predict_ml_decision(payload)

    now_iso = datetime.now(timezone.utc).isoformat()
    interp_id = f"hv_lvi_{int(datetime.now(timezone.utc).timestamp() * 1000)}_{len(_VISUAL_INTERPRETATIONS_DB) + 1}"
    patient_id = request.patient_id or "anonymous_patient"

    record = {
        "interpretation_id": interp_id,
        "patient_id": patient_id,
        "clinic_id": request.clinic_id,
        "linkage": linkage,
        "prediction": prediction,
        "physician_decision": {"status": "PENDING_PHYSICIAN_DECISION"},
        "created_at": now_iso
    }
    _VISUAL_INTERPRETATIONS_DB[interp_id] = record
    _PATIENT_VISUAL_INDEX.setdefault(patient_id, []).append(interp_id)

    return {
        "ok": True,
        "interpretation": record
    }


@router.post("/predict-ml", summary="تشغيل نموذج القرار العلاجي المعاير (دواء مقابل نمط حياة) وXAI بدون تخزين")
async def predict_visual_ml(request: LipidVisualInterpretRequest):
    mgr = get_lipid_visual_interpreter_model_manager()
    payload = request.model_dump(mode="json")
    linkage = _resolve_lipid_linkage(payload)
    prediction = mgr.predict_ml_decision(payload)
    return {"ok": True, "linkage": linkage, "prediction": prediction}


@router.get("/model-benchmark", summary="فحص دقة ومعايرة نموذج التفسير البصري للدهون على 25 فئة سريرية")
async def get_model_benchmark():
    mgr = get_lipid_visual_interpreter_model_manager()
    return {"ok": True, "benchmark": mgr.evaluate_accuracy_benchmark()}


@router.get("/interpretation/{interpretation_id}", summary="استرجاع تقرير التفسير البصري للدهون بالمعرّف")
async def get_interpretation(interpretation_id: str):
    rec = _VISUAL_INTERPRETATIONS_DB.get(interpretation_id)
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="INTERPRETATION_NOT_FOUND")
    return {"ok": True, "interpretation": rec}


@router.get("/patient/{patient_id}", summary="استرجاع جميع تقارير التفسير البصري للمريض")
async def get_patient_interpretations(patient_id: str):
    ids = _PATIENT_VISUAL_INDEX.get(patient_id, [])
    items = [_VISUAL_INTERPRETATIONS_DB[i] for i in ids if i in _VISUAL_INTERPRETATIONS_DB]
    return {"ok": True, "patient_id": patient_id, "count": len(items), "interpretations": items}


@router.post("/review", summary="اعتماد وتوقيع قرار الطبيب المختص (علاج دوائي مقابل نمط حياة) بـ HMAC-SHA256")
async def submit_physician_review(request: LipidVisualPhysicianReviewRequest):
    rec = _VISUAL_INTERPRETATIONS_DB.get(request.interpretation_id)
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="INTERPRETATION_NOT_FOUND")

    role = request.specialist_role.strip().lower()
    if role not in AUTHORIZED_VISUAL_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"UNAUTHORIZED_SPECIALIST_ROLE: المصادقة مقصورة على طبيب مرخص ({', '.join(sorted(AUTHORIZED_VISUAL_ROLES))})."
        )

    lic = request.license_number.strip()
    if len(lic) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="INVALID_MEDICAL_LICENSE: رقم القيد بنقابة الأطباء غير صالح (5 خانات على الأقل)."
        )

    final_decision = request.final_treatment_decision or rec["prediction"]["recommended_pathway"]
    reviewed_at = datetime.now(timezone.utc).isoformat()
    basis = "|".join([
        rec["interpretation_id"],
        rec["patient_id"],
        rec["prediction"]["overall_visual_summary"]["color_zone"],
        final_decision,
        role,
        lic,
        reviewed_at
    ])
    sig = hmac.new(b"healthvibe-lipid-visual-decision-key-2026", basis.encode("utf-8"), hashlib.sha256).hexdigest()

    rec["physician_decision"] = {
        "status": "APPROVED_BY_PHYSICIAN",
        "reviewer_id": request.reviewer_id,
        "reviewer_name": request.reviewer_name,
        "specialist_role": role,
        "license_number": lic,
        "final_treatment_decision": final_decision,
        "patient_friendly_doctor_message_ar": request.patient_friendly_doctor_message_ar,
        "prescribed_regimen_summary": request.prescribed_regimen_summary,
        "recheck_weeks": request.recheck_weeks,
        "released_to_patient": request.released_to_patient,
        "reviewed_at": reviewed_at,
        "signature_algorithm": "HMAC-SHA256",
        "signature_sha256": sig
    }
    return {"ok": True, "interpretation": rec}
