"""
Health Vibe AI - Anticoagulation INR & D-Dimer Monitoring FastAPI Router
File: backend/fastapi_service/routers/anticoagulation_inr_monitoring.py

Endpoints under `/api/v1/inr-monitoring`:
- GET  /clinical-variables
- POST /log
- POST /predict-ml
- GET  /model-benchmark
- GET  /log/{log_id}
- GET  /patient/{patient_id}/dashboard
- POST /review (Physician dose-adjustment RBAC + Syndicate license + HMAC-SHA256)
"""

import hashlib
import hmac
from datetime import datetime, timezone
from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException, status

from ..schemas.anticoagulation_inr_monitoring import (
    InrDDimerLogRequest,
    InrPhysicianAdjustmentRequest
)
from ..core.anticoagulation_inr_monitoring_ml_model import get_anticoagulation_inr_model_manager
from .thrombosis_coagulation import _THROMBOSIS_ASSESSMENTS_DB

router = APIRouter(
    prefix="/inr-monitoring",
    tags=["15. متابعة مرضى السيولة وتحليل INR / D-Dimer (Anticoagulation INR Monitoring)"]
)

AUTHORIZED_INR_ROLES = {
    "hematologist",
    "cardiologist",
    "vascular_surgeon",
    "internal_medicine_physician",
    "emergency_medicine_physician",
    "family_medicine_physician",
    "obstetrician_gynecologist"
}

_INR_LOGS_DB: Dict[str, Dict[str, Any]] = {}
_PATIENT_INR_INDEX: Dict[str, List[str]] = {}


def _reset_inr_db_for_testing():
    _INR_LOGS_DB.clear()
    _PATIENT_INR_INDEX.clear()


@router.get("/clinical-variables", summary="المتغيرات السريرية والنطاقات الآمنة لـ INR ومحاور المتابعة الـ 6")
async def get_clinical_variables():
    return {
        "ok": True,
        "module_id": "anticoagulation_inr_and_d_dimer_monitoring",
        "specialty_consent_version": "HealthVibe-INR-DDimer-Monitoring-Consent-v1.0",
        "biomarkers": [
            "inr", "d_dimer_ng_ml", "target_inr_min", "target_inr_max",
            "warfarin_weekly_dose_mg", "pt_seconds", "platelets_k_ul",
            "hemoglobin_g_dl", "egfr", "age", "days_since_last_test", "ttr_percent"
        ],
        "questionnaire_pillars": [
            "anticoagulation_indication_and_target_inr",
            "current_lab_entry_inr_and_d_dimer",
            "bleeding_red_flags_and_emergency_123",
            "breakthrough_clot_symptoms_screen",
            "adherence_diet_vitamin_k_and_drug_interactions",
            "special_safety_and_procedure_bridging"
        ]
    }


@router.post("/log", status_code=status.HTTP_201_CREATED, summary="تسجيل قراءة INR / D-Dimer وإطلاق التنبيهات الفورية عند الخروج عن النطاق الآمن")
async def record_inr_log(request: InrDDimerLogRequest):
    mgr = get_anticoagulation_inr_model_manager()
    payload = request.model_dump(mode="json")
    prediction = mgr.predict_ml_stewardship(payload)

    linked_thb = request.thrombosis_assessment_id if (
        request.thrombosis_assessment_id and request.thrombosis_assessment_id in _THROMBOSIS_ASSESSMENTS_DB
    ) else None

    now_iso = datetime.now(timezone.utc).isoformat()
    log_id = f"hv_inr_{int(datetime.now(timezone.utc).timestamp() * 1000)}_{len(_INR_LOGS_DB) + 1}"
    patient_id = request.patient_id or "anonymous_patient"

    record = {
        "log_id": log_id,
        "patient_id": patient_id,
        "clinic_id": request.clinic_id,
        "linked_thrombosis_assessment_id": linked_thb,
        "inr": request.inr,
        "d_dimer_ng_ml": request.d_dimer_ng_ml,
        "prediction": prediction,
        "physician_adjustment": {"status": "PENDING_PHYSICIAN_DOSE_REVIEW" if prediction["out_of_range_alert_triggered"] else "IN_RANGE_LOGGED"},
        "recorded_at": now_iso
    }
    _INR_LOGS_DB[log_id] = record
    _PATIENT_INR_INDEX.setdefault(patient_id, []).append(log_id)

    return {"ok": True, "log": record}


@router.post("/predict-ml", summary="تشغيل نموذج متابعة السيولة المعاير وXAI بدون تخزين")
async def predict_inr_ml(request: InrDDimerLogRequest):
    mgr = get_anticoagulation_inr_model_manager()
    return {"ok": True, "prediction": mgr.predict_ml_stewardship(request.model_dump(mode="json"))}


@router.get("/model-benchmark", summary="فحص دقة ومعايرة نموذج متابعة INR / D-Dimer على 25 فئة سريرية")
async def get_model_benchmark():
    mgr = get_anticoagulation_inr_model_manager()
    return {"ok": True, "benchmark": mgr.evaluate_accuracy_benchmark()}


@router.get("/log/{log_id}", summary="استرجاع سجل تحليل السيولة بالمعرّف")
async def get_log(log_id: str):
    rec = _INR_LOGS_DB.get(log_id)
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="INR_LOG_NOT_FOUND")
    return {"ok": True, "log": rec}


@router.get("/patient/{patient_id}/dashboard", summary="لوحة المتابعة الطولية لـ INR وحساب TTR% واتجاه D-Dimer")
async def get_patient_dashboard(patient_id: str):
    ids = _PATIENT_INR_INDEX.get(patient_id, [])
    logs = [_INR_LOGS_DB[i] for i in ids if i in _INR_LOGS_DB]
    inr_logs = [l for l in logs if l["inr"] is not None]
    in_range = sum(1 for l in inr_logs if l["prediction"]["inr_evaluation"]["in_safe_range"] is True)
    ttr = round((in_range / len(inr_logs)) * 100.0, 1) if inr_logs else None
    tier = "INSUFFICIENT_DATA" if ttr is None else ("EXCELLENT_CONTROL_GE_70" if ttr >= 70 else ("ACCEPTABLE_CONTROL_60_69" if ttr >= 60 else "POOR_CONTROL_LT_60_REVIEW_REGIMEN"))
    return {
        "ok": True,
        "dashboard": {
            "patient_id": patient_id,
            "total_logs": len(logs),
            "inr_readings_count": len(inr_logs),
            "in_range_count": in_range,
            "ttr_percent": ttr,
            "ttr_quality_tier": tier,
            "logs": logs
        }
    }


@router.post("/review", summary="اعتماد تعديل جرعة السيولة بواسطة الطبيب المختص بتوقيع HMAC-SHA256")
async def submit_physician_adjustment(request: InrPhysicianAdjustmentRequest):
    rec = _INR_LOGS_DB.get(request.log_id)
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="INR_LOG_NOT_FOUND")

    role = request.specialist_role.strip().lower()
    if role not in AUTHORIZED_INR_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"UNAUTHORIZED_SPECIALIST_ROLE: تعديل الجرعة مقصور على طبيب مرخص ({', '.join(sorted(AUTHORIZED_INR_ROLES))})."
        )

    lic = request.license_number.strip()
    if len(lic) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="INVALID_MEDICAL_LICENSE: رقم القيد بنقابة الأطباء غير صالح (5 خانات على الأقل)."
        )

    reviewed_at = datetime.now(timezone.utc).isoformat()
    basis = "|".join([
        rec["log_id"],
        rec["patient_id"],
        str(rec["inr"]),
        str(request.approved_weekly_warfarin_dose_mg),
        str(request.next_inr_test_in_days),
        role,
        lic,
        reviewed_at
    ])
    sig = hmac.new(b"healthvibe-inr-dose-adjustment-key-2026", basis.encode("utf-8"), hashlib.sha256).hexdigest()

    rec["physician_adjustment"] = {
        "status": "APPROVED_BY_PHYSICIAN",
        "reviewer_id": request.reviewer_id,
        "reviewer_name": request.reviewer_name,
        "specialist_role": role,
        "license_number": lic,
        "hold_doses_count": request.hold_doses_count,
        "approved_weekly_warfarin_dose_mg": request.approved_weekly_warfarin_dose_mg,
        "dose_schedule_instructions_ar": request.dose_schedule_instructions_ar,
        "vitamin_k_given": request.vitamin_k_given,
        "next_inr_test_in_days": request.next_inr_test_in_days,
        "reviewed_at": reviewed_at,
        "signature_algorithm": "HMAC-SHA256",
        "signature_sha256": sig
    }
    return {"ok": True, "log": rec}
