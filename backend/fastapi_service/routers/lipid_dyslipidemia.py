"""
Health Vibe AI - Lipid / Dyslipidemia FastAPI Router
File: backend/fastapi_service/routers/lipid_dyslipidemia.py

Endpoints under `/api/v1/lipid-dyslipidemia`:
- GET  /clinical-variables
- POST /assess (auto-links stored Hypertension readings when BP omitted)
- POST /predict-ml
- GET  /model-benchmark
- GET  /assessment/{assessment_id}
- GET  /patient/{patient_id}
- POST /review (Cardiologist/Lipidologist RBAC + Egyptian Syndicate license + HMAC-SHA256)
"""

import hashlib
import hmac
from datetime import datetime, timezone
from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException, status

from ..schemas.lipid_dyslipidemia import (
    LipidDyslipidemiaRequest,
    LipidSpecialistReviewRequest
)
from ..core.lipid_dyslipidemia_ml_model import get_lipid_dyslipidemia_model_manager
from .hypertension import _PATIENT_READINGS_DB

router = APIRouter(
    prefix="/lipid-dyslipidemia",
    tags=["12. وحدة الدهون والكوليسترول وتصلب الشرايين (Lipid / Dyslipidemia & ASCVD)"]
)

AUTHORIZED_LIPID_ROLES = {
    "cardiologist",
    "lipidologist",
    "preventive_cardiologist",
    "endocrinologist",
    "internal_medicine_physician"
}

_LIPID_ASSESSMENTS_DB: Dict[str, Dict[str, Any]] = {}
_PATIENT_LIPID_INDEX: Dict[str, List[str]] = {}


def _reset_lipid_db_for_testing():
    _LIPID_ASSESSMENTS_DB.clear()
    _PATIENT_LIPID_INDEX.clear()


def _resolve_bp_linkage(payload: Dict[str, Any]) -> Dict[str, Any]:
    patient_id = payload.get("patient_id")
    source = "manual_form_input"
    count = 0
    if patient_id and patient_id in _PATIENT_READINGS_DB and _PATIENT_READINGS_DB[patient_id]:
        readings = _PATIENT_READINGS_DB[patient_id]
        count = len(readings)
        if payload.get("systolic") is None or payload.get("diastolic") is None:
            payload["systolic"] = round(sum(r["systolic"] for r in readings) / count)
            payload["diastolic"] = round(sum(r["diastolic"] for r in readings) / count)
            source = "hypertension_module_longitudinal_average"
        else:
            source = "manual_input_with_hypertension_history_linked"
    return {
        "source": source,
        "linked_readings_count": count,
        "systolic": payload.get("systolic"),
        "diastolic": payload.get("diastolic")
    }


@router.get("/clinical-variables", summary="المتغيرات السريرية والاستبيان التخصصي لوحدة الدهون والكوليسترول")
async def get_clinical_variables():
    return {
        "ok": True,
        "module_id": "lipid_and_dyslipidemia_management",
        "specialty_consent_version": "HealthVibe-Lipid-Consent-v1.0",
        "standards": [
            "ACC/AHA 2018-2024 Blood Cholesterol Guideline & 10-Yr ASCVD PCE",
            "ESC/EAS 2019-2023 LDL-C & Non-HDL-C Personalized Targets (<55/<70/<100/<116)",
            "Dutch Lipid Clinic Network (DLCN) Familial Hypercholesterolemia Screening",
            "Endocrine Society Severe Hypertriglyceridemia Pancreatitis Protocol"
        ],
        "biomarkers": [
            "total_cholesterol", "ldl_c", "hdl_c", "triglycerides",
            "systolic", "diastolic", "age", "apob_mg_dl", "lp_a_nmol_l",
            "alt_u_l", "ck_u_l", "tsh_miu_l", "hba1c", "cac_score"
        ],
        "questionnaire_pillars": [
            "full_lipid_panel_and_fasting_context",
            "ascvd_risk_factors_and_bp_linkage",
            "familial_hypercholesterolemia_dlcn_screening",
            "secondary_causes_and_metabolic_drivers",
            "statin_therapy_tolerance_and_organ_safety",
            "special_populations_and_critical_lipid_red_flags"
        ]
    }


@router.post("/assess", status_code=status.HTTP_201_CREATED, summary="تقييم ملف الدهون الكامل وحساب ASCVD وفرز FH")
async def assess_lipid_panel(request: LipidDyslipidemiaRequest):
    mgr = get_lipid_dyslipidemia_model_manager()
    payload = request.model_dump(mode="json")
    linkage = _resolve_bp_linkage(payload)
    prediction = mgr.predict_ml_risk(payload)

    now_iso = datetime.now(timezone.utc).isoformat()
    assessment_id = f"hv_lip_{int(datetime.now(timezone.utc).timestamp() * 1000)}_{len(_LIPID_ASSESSMENTS_DB) + 1}"
    patient_id = request.patient_id or "anonymous_patient"

    record = {
        "assessment_id": assessment_id,
        "patient_id": patient_id,
        "clinic_id": request.clinic_id,
        "bp_linkage": linkage,
        "prediction": prediction,
        "specialist_review": {"status": "PENDING_CARDIOLOGIST_OR_LIPID_SPECIALIST_REVIEW"},
        "created_at": now_iso
    }
    _LIPID_ASSESSMENTS_DB[assessment_id] = record
    _PATIENT_LIPID_INDEX.setdefault(patient_id, []).append(assessment_id)
    return {"success": True, "assessment": record}


@router.post("/predict-ml", summary="تشغيل نموذج التنبؤ المعاير لملف الدهون وASCVD مع XAI ومحاكاة الستاتين")
async def predict_lipid_ml(request: LipidDyslipidemiaRequest):
    mgr = get_lipid_dyslipidemia_model_manager()
    payload = request.model_dump(mode="json")
    linkage = _resolve_bp_linkage(payload)
    prediction = mgr.predict_ml_risk(payload)
    return {"success": True, "bp_linkage": linkage, "prediction": prediction}


@router.get("/model-benchmark", summary="معيار دقة ومعايرة نموذج الدهون والكوليسترول (25 حالة سريرية)")
async def get_model_benchmark():
    mgr = get_lipid_dyslipidemia_model_manager()
    return {"success": True, "benchmark": mgr.evaluate_accuracy_benchmark()}


@router.get("/assessment/{assessment_id}", summary="استرجاع تقييم دهون وكوليسترول محدد")
async def get_assessment(assessment_id: str):
    rec = _LIPID_ASSESSMENTS_DB.get(assessment_id)
    if not rec:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "LIPID_ASSESSMENT_NOT_FOUND", "message": "تقييم ملف الدهون غير موجود."}
        )
    return {"success": True, "assessment": rec}


@router.get("/patient/{patient_id}", summary="سجل تقييمات الدهون والكوليسترول للمريض")
async def get_patient_assessments(patient_id: str):
    ids = _PATIENT_LIPID_INDEX.get(patient_id, [])
    records = [_LIPID_ASSESSMENTS_DB[i] for i in ids if i in _LIPID_ASSESSMENTS_DB]
    return {"success": True, "patient_id": patient_id, "count": len(records), "assessments": records}


@router.post("/review", summary="اعتماد استشاري القلب أو الدهون أو الباطنة بتوقيع HMAC-SHA256")
async def review_lipid_assessment(request: LipidSpecialistReviewRequest):
    rec = _LIPID_ASSESSMENTS_DB.get(request.assessment_id)
    if not rec:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "LIPID_ASSESSMENT_NOT_FOUND", "message": "تقييم ملف الدهون غير موجود."}
        )

    role = request.specialist_role.strip().lower()
    if role not in AUTHORIZED_LIPID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error": "UNAUTHORIZED_SPECIALIST_ROLE", "message": "المراجعة مقصورة على استشاري القلب أو الدهون أو الغدد الصماء أو الباطنة."}
        )

    license_num = request.license_number.strip()
    if len(license_num) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_MEDICAL_LICENSE", "message": "رقم القيد بنقابة الأطباء غير صالح (يجب ألا يقل عن 5 خانات)."}
        )

    reviewed_at = datetime.now(timezone.utc).isoformat()
    pred = rec["prediction"]
    approved_ldl = request.approved_ldl_target_mg_dl or pred["ascvd_10yr_assessment"]["personalized_ldl_target_mg_dl"]
    approved_tx = request.approved_lipid_therapy_plan or pred["decision_support_therapy_guidance"]

    basis = "|".join([
        rec["assessment_id"],
        rec["patient_id"],
        str(pred["lipid_panel"]["total_cholesterol"]),
        str(pred["lipid_panel"]["non_hdl_c"]),
        str(approved_ldl),
        approved_tx,
        role,
        license_num,
        reviewed_at
    ])
    signature = hmac.new(
        b"healthvibe-lipid-dyslipidemia-specialist-key-2026",
        basis.encode("utf-8"),
        hashlib.sha256
    ).hexdigest()

    rec["specialist_review"] = {
        "status": "APPROVED_BY_SPECIALIST",
        "reviewer_id": request.reviewer_id,
        "reviewer_name": request.reviewer_name,
        "specialist_role": role,
        "license_number": license_num,
        "approved_ldl_target_mg_dl": approved_ldl,
        "approved_lipid_therapy_plan": approved_tx,
        "clinical_notes": request.clinical_notes,
        "retest_interval_weeks": request.retest_interval_weeks,
        "reviewed_at": reviewed_at,
        "signature_algorithm": "HMAC-SHA256",
        "signature_sha256": signature
    }
    return {"success": True, "assessment": rec}
