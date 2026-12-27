"""
Health Vibe AI - Thrombosis & Coagulation FastAPI Router
File: backend/fastapi_service/routers/thrombosis_coagulation.py

Endpoints under `/api/v1/thrombosis-coagulation`:
- GET  /clinical-variables
- POST /assess
- POST /predict-ml
- GET  /model-benchmark
- GET  /assessment/{assessment_id}
- GET  /patient/{patient_id}
- POST /review (Urgent specialist RBAC + Egyptian Syndicate license + HMAC-SHA256)
"""

import hashlib
import hmac
from datetime import datetime, timezone
from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException, status

from ..schemas.thrombosis_coagulation import (
    ThrombosisCoagulationRequest,
    ThrombosisSpecialistReviewRequest
)
from ..core.thrombosis_coagulation_ml_model import get_thrombosis_coagulation_model_manager

router = APIRouter(
    prefix="/thrombosis-coagulation",
    tags=["14. وحدة مخاطر التجلط والسيولة (Thrombosis / Coagulation — Wells & Caprini)"]
)

AUTHORIZED_THROMBOSIS_ROLES = {
    "hematologist",
    "vascular_surgeon",
    "cardiologist",
    "pulmonologist",
    "emergency_medicine_physician",
    "internal_medicine_physician",
    "obstetrician_gynecologist"
}

_THROMBOSIS_ASSESSMENTS_DB: Dict[str, Dict[str, Any]] = {}
_PATIENT_THROMBOSIS_INDEX: Dict[str, List[str]] = {}


def _reset_thrombosis_db_for_testing():
    _THROMBOSIS_ASSESSMENTS_DB.clear()
    _PATIENT_THROMBOSIS_INDEX.clear()


@router.get("/clinical-variables", summary="المتغيرات السريرية والاستبيان المعياري لوحدة مخاطر التجلط والسيولة")
async def get_clinical_variables():
    return {
        "ok": True,
        "module_id": "thrombosis_and_coagulation_risk_management",
        "specialty_consent_version": "HealthVibe-Thrombosis-Coagulation-Consent-v1.0",
        "standards": [
            "Wells Criteria for DVT (2003 / NICE NG158)",
            "Wells Criteria for Pulmonary Embolism (ESC 2019) + PERC Rule",
            "Caprini VTE Risk Assessment Score (ACCP)",
            "ESC 2019 Age-Adjusted D-Dimer Cutoff (Age x 10 ng/mL FEU for Age > 50)",
            "ASH 2020-2024 Anticoagulation Safety (INR, HIT, DOAC Renal, Pregnancy LMWH)"
        ],
        "biomarkers": [
            "age", "heart_rate_bpm", "spo2_percent", "systolic_bp", "calf_circumference_diff_cm",
            "d_dimer_ng_ml", "inr", "pt_seconds", "aptt_seconds", "platelets_k_ul",
            "hemoglobin_g_dl", "egfr", "bmi", "bleeding_history_score"
        ],
        "questionnaire_pillars": [
            "acute_vte_and_pe_red_flags",
            "wells_dvt_clinical_criteria",
            "wells_pe_clinical_criteria",
            "caprini_thrombosis_risk_factors",
            "coagulation_labs_and_anticoagulation_profile",
            "bleeding_risk_and_special_populations"
        ]
    }


@router.post("/assess", status_code=status.HTTP_201_CREATED, summary="تقييم مخاطر الجلطات الوريدية والرئوية (Wells DVT/PE + Caprini) والفرز العاجل")
async def assess_thrombosis_risk(request: ThrombosisCoagulationRequest):
    mgr = get_thrombosis_coagulation_model_manager()
    payload = request.model_dump(mode="json")
    prediction = mgr.predict_ml_risk(payload)

    now_iso = datetime.now(timezone.utc).isoformat()
    asm_id = f"hv_thb_{int(datetime.now(timezone.utc).timestamp() * 1000)}_{len(_THROMBOSIS_ASSESSMENTS_DB) + 1}"
    patient_id = request.patient_id or "anonymous_patient"

    record = {
        "assessment_id": asm_id,
        "patient_id": patient_id,
        "clinic_id": request.clinic_id,
        "prediction": prediction,
        "specialist_review": {"status": "PENDING_URGENT_SPECIALIST_REVIEW"},
        "created_at": now_iso
    }
    _THROMBOSIS_ASSESSMENTS_DB[asm_id] = record
    _PATIENT_THROMBOSIS_INDEX.setdefault(patient_id, []).append(asm_id)

    return {"ok": True, "assessment": record}


@router.post("/predict-ml", summary="تشغيل نموذج مخاطر التجلط والسيولة المعاير وXAI بدون تخزين")
async def predict_thrombosis_ml(request: ThrombosisCoagulationRequest):
    mgr = get_thrombosis_coagulation_model_manager()
    prediction = mgr.predict_ml_risk(request.model_dump(mode="json"))
    return {"ok": True, "prediction": prediction}


@router.get("/model-benchmark", summary="فحص دقة ومعايرة نموذج مخاطر التجلط والسيولة على 25 فئة سريرية")
async def get_model_benchmark():
    mgr = get_thrombosis_coagulation_model_manager()
    return {"ok": True, "benchmark": mgr.evaluate_accuracy_benchmark()}


@router.get("/assessment/{assessment_id}", summary="استرجاع تقييم التجلط والسيولة بالمعرّف")
async def get_assessment(assessment_id: str):
    rec = _THROMBOSIS_ASSESSMENTS_DB.get(assessment_id)
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="THROMBOSIS_ASSESSMENT_NOT_FOUND")
    return {"ok": True, "assessment": rec}


@router.get("/patient/{patient_id}", summary="استرجاع جميع تقييمات التجلط والسيولة للمريض")
async def get_patient_assessments(patient_id: str):
    ids = _PATIENT_THROMBOSIS_INDEX.get(patient_id, [])
    items = [_THROMBOSIS_ASSESSMENTS_DB[i] for i in ids if i in _THROMBOSIS_ASSESSMENTS_DB]
    return {"ok": True, "patient_id": patient_id, "count": len(items), "assessments": items}


@router.post("/review", summary="اعتماد المراجعة الطبية العاجلة لخطة السيولة والأشعة وتوقيعها بـ HMAC-SHA256")
async def submit_specialist_review(request: ThrombosisSpecialistReviewRequest):
    rec = _THROMBOSIS_ASSESSMENTS_DB.get(request.assessment_id)
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="THROMBOSIS_ASSESSMENT_NOT_FOUND")

    role = request.specialist_role.strip().lower()
    if role not in AUTHORIZED_THROMBOSIS_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"UNAUTHORIZED_SPECIALIST_ROLE: المراجعة العاجلة مقصورة على طبيب مرخص ({', '.join(sorted(AUTHORIZED_THROMBOSIS_ROLES))})."
        )

    lic = request.license_number.strip()
    if len(lic) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="INVALID_MEDICAL_LICENSE: رقم القيد بنقابة الأطباء المصرية غير صالح (5 خانات على الأقل)."
        )

    pred = rec["prediction"]
    disposition = request.approved_clinical_disposition or pred["urgency_tier"]
    reviewed_at = datetime.now(timezone.utc).isoformat()
    basis = "|".join([
        rec["assessment_id"],
        rec["patient_id"],
        str(pred["wells_dvt"]["score"]),
        str(pred["wells_pe"]["score"]),
        str(pred["caprini_vte"]["score"]),
        disposition,
        role,
        lic,
        reviewed_at
    ])
    sig = hmac.new(b"healthvibe-thrombosis-urgent-review-key-2026", basis.encode("utf-8"), hashlib.sha256).hexdigest()

    rec["specialist_review"] = {
        "status": "APPROVED_BY_SPECIALIST",
        "reviewer_id": request.reviewer_id,
        "reviewer_name": request.reviewer_name,
        "specialist_role": role,
        "license_number": lic,
        "approved_clinical_disposition": disposition,
        "imaging_order": request.imaging_order,
        "anticoagulation_plan_ar": request.anticoagulation_plan_ar,
        "clinical_notes": request.clinical_notes,
        "reviewed_at": reviewed_at,
        "signature_algorithm": "HMAC-SHA256",
        "signature_sha256": sig
    }
    return {"ok": True, "assessment": rec}
