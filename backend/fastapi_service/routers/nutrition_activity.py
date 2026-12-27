"""
Health Vibe AI - Clinical Nutrition (MNT) & Physical Activity FastAPI Router
File: backend/fastapi_service/routers/nutrition_activity.py

Endpoints under `/api/v1/nutrition-activity`:
- GET  /clinical-variables
- POST /assess (auto-links stored Obesity & Metabolic assessment when available)
- POST /predict-ml
- GET  /model-benchmark
- GET  /plan/{plan_id}
- GET  /patient/{patient_id}
- POST /review (Dietitian/Internist RBAC + License >= 5 + HMAC-SHA256)
"""

import hashlib
import hmac
from datetime import datetime, timezone
from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException, status

from ..schemas.nutrition_activity import (
    NutritionActivityRequest,
    NutritionSpecialistReviewRequest
)
from ..core.nutrition_activity_ml_model import get_nutrition_activity_model_manager
from .obesity_metabolic import _OBESITY_ASSESSMENTS_DB, _PATIENT_OBESITY_INDEX

router = APIRouter(
    prefix="/nutrition-activity",
    tags=["11. خطط التغذية العلاجية والنشاط البدني (Clinical Nutrition MNT & Physical Activity)"]
)

AUTHORIZED_NUTRITION_ROLES = {
    "clinical_nutritionist",
    "registered_dietitian",
    "internal_medicine_physician",
    "obesity_medicine_physician",
    "endocrinologist"
}

_NUTRITION_PLANS_DB: Dict[str, Dict[str, Any]] = {}
_PATIENT_NUTRITION_INDEX: Dict[str, List[str]] = {}


def _reset_nutrition_db_for_testing():
    _NUTRITION_PLANS_DB.clear()
    _PATIENT_NUTRITION_INDEX.clear()


def _resolve_obesity_linkage(payload: Dict[str, Any]) -> Dict[str, Any]:
    obm_rec = None
    source = "manual_input"
    obm_id = payload.get("obesity_assessment_id")
    patient_id = payload.get("patient_id")

    if obm_id and obm_id in _OBESITY_ASSESSMENTS_DB:
        obm_rec = _OBESITY_ASSESSMENTS_DB[obm_id]
        source = "obesity_module_linked_assessment"
    elif patient_id and patient_id in _PATIENT_OBESITY_INDEX and _PATIENT_OBESITY_INDEX[patient_id]:
        latest_id = _PATIENT_OBESITY_INDEX[patient_id][-1]
        obm_rec = _OBESITY_ASSESSMENTS_DB.get(latest_id)
        if obm_rec:
            source = "obesity_module_latest_assessment"

    if obm_rec:
        anth = obm_rec["prediction"]["anthropometrics"]
        if payload.get("weight_kg") is None:
            payload["weight_kg"] = anth["weight_kg"]
        if payload.get("height_cm") is None:
            payload["height_cm"] = anth["height_cm"]
        if payload.get("age") is None:
            payload["age"] = 45
        if payload.get("gender") is None:
            payload["gender"] = "male" if obm_rec["prediction"]["sleep_apnea_osa"]["items"]["G_male_gender"] else "female"

    return {
        "source": source,
        "linked_obesity_assessment_id": obm_rec["assessment_id"] if obm_rec else None
    }


@router.get("/clinical-variables", summary="المتغيرات السريرية والاستبيان التخصصي للتغذية العلاجية والنشاط البدني")
async def get_clinical_variables():
    return {
        "ok": True,
        "module_id": "clinical_nutrition_and_physical_activity",
        "specialty_consent_version": "HealthVibe-Nutrition-Consent-v1.0",
        "standards": [
            "Academy of Nutrition and Dietetics (AND) Evidence-Based MNT",
            "DASH & AHA/ACC Sodium Restrictions (<2,000 mg/day)",
            "KDIGO 2024 CKD Protein & Potassium Restrictions",
            "WHO 2020 & ACSM Physical Activity + PAR-Q+ Clearance",
            "IOM / ACOG Pregnancy Nutrition & NICE/ASPEN Refeeding Safeguards"
        ],
        "biomarkers": [
            "daily_calories_kcal", "protein_g", "carbs_g", "fat_g", "fiber_g",
            "sodium_mg", "potassium_mg", "water_liters", "weekly_aerobic_minutes",
            "weekly_resistance_days", "daily_steps", "vitamin_d_ng_ml",
            "vitamin_b12_pg_ml", "ferritin_ng_ml"
        ],
        "questionnaire_pillars": [
            "obesity_linkage_and_energy_requirements",
            "dietary_intake_macronutrients_and_hydration",
            "therapeutic_diet_restrictions_dash_renal_diabetes",
            "physical_activity_and_exercise_clearance",
            "gastrointestinal_micronutrients_and_bariatric_glp1",
            "special_populations_and_clinical_nutrition_red_flags"
        ]
    }


@router.post("/assess", status_code=status.HTTP_201_CREATED, summary="تقييم التغذية العلاجية والنشاط البدني وربطه تلقائياً بوحدة السمنة")
async def assess_nutrition_activity(request: NutritionActivityRequest):
    mgr = get_nutrition_activity_model_manager()
    payload = request.model_dump(mode="json")
    linkage = _resolve_obesity_linkage(payload)

    try:
        prediction = mgr.predict_ml_plan(payload)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_NUTRITION_INPUTS", "message": str(e)}
        )

    now_iso = datetime.now(timezone.utc).isoformat()
    plan_id = f"hv_mnt_{int(datetime.now(timezone.utc).timestamp() * 1000)}_{len(_NUTRITION_PLANS_DB) + 1}"
    patient_id = request.patient_id or "anonymous_patient"

    record = {
        "plan_id": plan_id,
        "patient_id": patient_id,
        "clinic_id": request.clinic_id,
        "obesity_linkage": linkage,
        "prediction": prediction,
        "specialist_review": {"status": "PENDING_NUTRITION_OR_INTERNIST_REVIEW"},
        "created_at": now_iso
    }

    _NUTRITION_PLANS_DB[plan_id] = record
    _PATIENT_NUTRITION_INDEX.setdefault(patient_id, []).append(plan_id)

    return {"success": True, "plan": record}


@router.post("/predict-ml", summary="تشغيل نموذج التخطيط الغذائي والحركي المعاير مع XAI ومحاكاة What-If")
async def predict_nutrition_ml(request: NutritionActivityRequest):
    mgr = get_nutrition_activity_model_manager()
    payload = request.model_dump(mode="json")
    linkage = _resolve_obesity_linkage(payload)
    try:
        prediction = mgr.predict_ml_plan(payload)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_NUTRITION_INPUTS", "message": str(e)}
        )
    return {"success": True, "obesity_linkage": linkage, "prediction": prediction}


@router.get("/model-benchmark", summary="معيار دقة ومعايرة نموذج التغذية العلاجية والنشاط البدني (25 حالة سريرية)")
async def get_model_benchmark():
    mgr = get_nutrition_activity_model_manager()
    return {"success": True, "benchmark": mgr.evaluate_accuracy_benchmark()}


@router.get("/plan/{plan_id}", summary="استرجاع خطة تغذية علاجية محددة")
async def get_plan(plan_id: str):
    rec = _NUTRITION_PLANS_DB.get(plan_id)
    if not rec:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "NUTRITION_PLAN_NOT_FOUND", "message": "خطة التغذية العلاجية غير موجودة."}
        )
    return {"success": True, "plan": rec}


@router.get("/patient/{patient_id}", summary="سجل خطط التغذية العلاجية للمريض")
async def get_patient_plans(patient_id: str):
    ids = _PATIENT_NUTRITION_INDEX.get(patient_id, [])
    records = [_NUTRITION_PLANS_DB[i] for i in ids if i in _NUTRITION_PLANS_DB]
    return {"success": True, "patient_id": patient_id, "count": len(records), "plans": records}


@router.post("/review", summary="اعتماد أخصائي التغذية العلاجية أو طبيب الباطنة بتوقيع HMAC-SHA256")
async def review_nutrition_plan(request: NutritionSpecialistReviewRequest):
    rec = _NUTRITION_PLANS_DB.get(request.plan_id)
    if not rec:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"error": "NUTRITION_PLAN_NOT_FOUND", "message": "خطة التغذية العلاجية غير موجودة."}
        )

    role = request.specialist_role.strip().lower()
    if role not in AUTHORIZED_NUTRITION_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"error": "UNAUTHORIZED_SPECIALIST_ROLE", "message": "المراجعة مقصورة على أخصائي التغذية العلاجية أو طبيب الباطنة أو السمنة أو الغدد الصماء."}
        )

    license_num = request.license_number.strip()
    if len(license_num) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_MEDICAL_LICENSE", "message": "رقم الترخيص غير صالح (يجب ألا يقل عن 5 خانات)."}
        )

    reviewed_at = datetime.now(timezone.utc).isoformat()
    pred = rec["prediction"]
    approved_proto = request.approved_diet_protocol or pred["recommended_diet_protocol"]
    approved_kcal = request.approved_calorie_target_kcal or pred["energy_and_macro_targets"]["target_calories_kcal"]

    basis = "|".join([
        rec["plan_id"],
        rec["patient_id"],
        approved_proto,
        str(approved_kcal),
        role,
        license_num,
        reviewed_at
    ])
    signature = hmac.new(
        b"healthvibe-nutrition-mnt-specialist-key-2026",
        basis.encode("utf-8"),
        hashlib.sha256
    ).hexdigest()

    rec["specialist_review"] = {
        "status": "APPROVED_BY_SPECIALIST",
        "reviewer_id": request.reviewer_id,
        "reviewer_name": request.reviewer_name,
        "specialist_role": role,
        "license_number": license_num,
        "approved_diet_protocol": approved_proto,
        "approved_calorie_target_kcal": approved_kcal,
        "approved_protein_g": request.approved_protein_g or pred["energy_and_macro_targets"]["macros"]["protein_g"],
        "approved_sodium_cap_mg": request.approved_sodium_cap_mg or pred["energy_and_macro_targets"]["electrolytes_and_hydration"]["sodium_limit_mg"],
        "exercise_prescription_ar": request.exercise_prescription_ar,
        "supplement_recommendations_ar": request.supplement_recommendations_ar,
        "clinical_notes": request.clinical_notes,
        "followup_interval_weeks": request.followup_interval_weeks,
        "reviewed_at": reviewed_at,
        "signature_algorithm": "HMAC-SHA256",
        "signature_sha256": signature
    }

    return {"success": True, "plan": rec}
