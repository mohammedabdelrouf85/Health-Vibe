"""
Health Vibe AI - Obesity & Metabolic Health FastAPI Router
File: backend/fastapi_service/routers/obesity_metabolic.py

Provides headless clinical ML & API endpoints:
- GET  /api/v1/obesity-metabolic/clinical-variables
- POST /api/v1/obesity-metabolic/assess (with automatic BP linkage from hypertension readings)
- POST /api/v1/obesity-metabolic/predict-ml
- GET  /api/v1/obesity-metabolic/model-benchmark
- GET  /api/v1/obesity-metabolic/assessment/{assessment_id}
- GET  /api/v1/obesity-metabolic/patient/{patient_id}
- POST /api/v1/obesity-metabolic/review (RBAC + Egyptian Syndicate license + HMAC-SHA256)
"""

import hashlib
import hmac
from datetime import datetime, timezone
from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException, status

from ..schemas.obesity_metabolic import (
    ObesityMetabolicRequest,
    ObesitySpecialistReviewRequest
)
from ..core.obesity_metabolic_ml_model import get_obesity_metabolic_model_manager
from .hypertension import _PATIENT_READINGS_DB

router = APIRouter(
    prefix="/obesity-metabolic",
    tags=["10. وحدة السمنة والتمثيل الغذائي (Obesity & Metabolic Health)"]
)

AUTHORIZED_OBESITY_ROLES = {
    "obesity_medicine_physician",
    "bariatric_surgeon",
    "endocrinologist",
    "internal_medicine_physician",
    "sleep_medicine_specialist"
}

_OBESITY_ASSESSMENTS_DB: Dict[str, Dict[str, Any]] = {}
_PATIENT_OBESITY_INDEX: Dict[str, List[str]] = {}


def _reset_obesity_db_for_testing():
    _OBESITY_ASSESSMENTS_DB.clear()
    _PATIENT_OBESITY_INDEX.clear()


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

    return {
        "source": linked_source,
        "linked_readings_count": linked_count,
        "systolic": payload.get("systolic"),
        "diastolic": payload.get("diastolic")
    }


@router.get("/clinical-variables", summary="المتغيرات السريرية والاستبيان التخصصي لوحدة السمنة والتمثيل الغذائي")
async def get_clinical_variables():
    return {
        "ok": True,
        "module_id": "obesity_and_metabolic_health",
        "specialty_consent_version": "HealthVibe-Weight-Consent-v1.0",
        "standards": [
            "WHO Adult Obesity Classification & Pediatric BMI-for-Age Percentile",
            "NICE NG246 (2022-2025) Waist-to-Height Ratio (WHtR)",
            "Harmonized IDF (MENA >=94/80 cm) & NCEP ATP III Metabolic Syndrome",
            "STOP-BANG Clinical Screening for Obstructive Sleep Apnea (Chung et al.)",
            "ASMBS/IFSO 2022 Bariatric & IOM Gestational Weight Gain Guidelines"
        ],
        "biomarkers": [
            "weight_kg", "height_cm", "waist_cm", "neck_cm", "hip_cm",
            "body_fat_pct", "muscle_mass_kg", "fasting_glucose", "hba1c",
            "triglycerides", "hdl_c", "systolic", "diastolic", "age"
        ],
        "questionnaire_pillars": [
            "anthropometrics_and_weight_trajectory",
            "metabolic_syndrome_criteria",
            "stop_bang_sleep_apnea_screening",
            "obesity_comorbidities_and_organ_impact",
            "pharmacotherapy_bariatric_and_lifestyle_readiness",
            "special_populations_and_safety_red_flags"
        ],
        "mena_waist_cutoffs_cm": {"male": 94, "female": 80}
    }


@router.post("/assess", status_code=status.HTTP_201_CREATED, summary="تقييم السمنة والتمثيل الغذائي وربطه تلقائياً بقراءات الضغط")
async def assess_obesity_metabolic(request: ObesityMetabolicRequest):
    mgr = get_obesity_metabolic_model_manager()
    payload = request.model_dump(mode="json")
    linkage = _resolve_bp_linkage(payload)

    prediction = mgr.predict_ml_risk(payload)
    now_iso = datetime.now(timezone.utc).isoformat()
    assessment_id = f"hv_obm_{int(datetime.now(timezone.utc).timestamp() * 1000)}_{len(_OBESITY_ASSESSMENTS_DB) + 1}"
    patient_id = request.patient_id or "anonymous_patient"

    record = {
        "assessment_id": assessment_id,
        "patient_id": patient_id,
        "clinic_id": request.clinic_id,
        "bp_linkage": linkage,
        "prediction": prediction,
        "specialist_review": {"status": "PENDING_OBESITY_OR_ENDOCRINE_SPECIALIST_REVIEW"},
        "created_at": now_iso
    }

    _OBESITY_ASSESSMENTS_DB[assessment_id] = record
    _PATIENT_OBESITY_INDEX.setdefault(patient_id, []).append(assessment_id)

    return {"success": True, "assessment": record}


@router.post("/predict-ml", summary="تشغيل نموذج التنبؤ المعاير لمتلازمة الأيض وانقطاع النفس النومي مع XAI")
async def predict_obesity_ml(request: ObesityMetabolicRequest):
    mgr = get_obesity_metabolic_model_manager()
    payload = request.model_dump(mode="json")
    linkage = _resolve_bp_linkage(payload)
    prediction = mgr.predict_ml_risk(payload)
    return {"success": True, "bp_linkage": linkage, "prediction": prediction}


@router.get("/model-benchmark", summary="معيار دقة ومعايرة نموذج السمنة والتمثيل الغذائي (25 حالة سريرية)")
async def get_model_benchmark():
    mgr = get_obesity_metabolic_model_manager()
    benchmark = mgr.evaluate_accuracy_benchmark()
    return {"success": True, "benchmark": benchmark}


@router.get("/assessment/{assessment_id}", summary="استرجاع تقييم سمنة وتمثيل غذائي محدد")
async def get_assessment(assessment_id: str):
    rec = _OBESITY_ASSESSMENTS_DB.get(assessment_id)
    if not rec:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "ASSESSMENT_NOT_FOUND", "message": "تقييم السمنة والتمثيل الغذائي غير موجود."}
        )
    return {"success": True, "assessment": rec}


@router.get("/patient/{patient_id}", summary="سجل تقييمات السمنة والتمثيل الغذائي للمريض")
async def get_patient_assessments(patient_id: str):
    ids = _PATIENT_OBESITY_INDEX.get(patient_id, [])
    records = [_OBESITY_ASSESSMENTS_DB[i] for i in ids if i in _OBESITY_ASSESSMENTS_DB]
    return {"success": True, "patient_id": patient_id, "count": len(records), "assessments": records}


@router.post("/review", summary="اعتماد استشاري طب وجراحة السمنة أو الغدد الصماء بتوقيع HMAC-SHA256")
async def review_obesity_assessment(request: ObesitySpecialistReviewRequest):
    rec = _OBESITY_ASSESSMENTS_DB.get(request.assessment_id)
    if not rec:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "ASSESSMENT_NOT_FOUND", "message": "تقييم السمنة والتمثيل الغذائي غير موجود."}
        )

    role = request.specialist_role.strip().lower()
    if role not in AUTHORIZED_OBESITY_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "error": "UNAUTHORIZED_SPECIALIST_ROLE",
                "message": "المراجعة مقصورة على استشاري طب السمنة أو جراحة السمنة أو الغدد الصماء أو الباطنة أو طب النوم."
            }
        )

    license_num = request.license_number.strip()
    if len(license_num) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "INVALID_MEDICAL_LICENSE",
                "message": "رقم القيد بنقابة الأطباء المصرية غير صالح (يجب ألا يقل عن 5 خانات)."
            }
        )

    reviewed_at = datetime.now(timezone.utc).isoformat()
    pred = rec["prediction"]
    basis = "|".join([
        rec["assessment_id"],
        rec["patient_id"],
        str(pred["anthropometrics"]["bmi"]),
        str(pred["metabolic_syndrome"]["criteria_met_count"]),
        str(pred["sleep_apnea_osa"]["total_score"]),
        role,
        license_num,
        reviewed_at
    ])
    signature = hmac.new(
        b"healthvibe-obesity-metabolic-specialist-key-2026",
        basis.encode("utf-8"),
        hashlib.sha256
    ).hexdigest()

    rec["specialist_review"] = {
        "status": "APPROVED_BY_SPECIALIST",
        "reviewer_id": request.reviewer_id,
        "reviewer_name": request.reviewer_name,
        "specialist_role": role,
        "license_number": license_num,
        "clinical_notes": request.clinical_notes,
        "metabolic_care_plan": request.metabolic_care_plan,
        "pharmacotherapy_or_bariatric_decision": request.pharmacotherapy_or_bariatric_decision,
        "sleep_study_referral_ordered": request.sleep_study_referral_ordered,
        "reviewed_at": reviewed_at,
        "signature_algorithm": "HMAC-SHA256",
        "signature_sha256": signature
    }

    return {"success": True, "assessment": rec}
