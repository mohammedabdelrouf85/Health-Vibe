"""
Health Vibe AI - Hypertension & Cardiovascular Triage Router (AHA/ACC 2024 / ESH 2023 / ESHS Standards)
Endpoints for clinical triage, headache evaluation, predictive ML trajectory forecasting,
24-hr ABPM diurnal dipping profiling, and clinical benchmark verification.
"""

from typing import Dict, Any, List, Optional
from datetime import datetime
from fastapi import APIRouter, HTTPException, status, Depends, Query, Path

from ..schemas.hypertension import (
    BloodPressureStageEnum,
    CrisisSubtypeEnum,
    HypertensionAssessmentRequest,
    TrajectoryPredictionRequest,
    TrajectoryPredictionResponse,
    AbpmProfileResponse,
    AccuracyBenchmarkResponse,
    BatchReadingsRequest,
    HemodynamicMetricsResult,
    HypertensionClassificationResult,
    HeadacheTriageResult
)
from ..core.hypertension_ml_model import (
    get_hypertension_model_manager,
    HypertensionModelManager
)

router = APIRouter(prefix="/hypertension", tags=["7. وحدة ضغط الدم والأوعية الدموية (Hypertension & Vascular Health)"])

# In-memory storage for testing and session state
_HYPERTENSION_ASSESSMENTS_DB: Dict[str, Dict[str, Any]] = {}
_PATIENT_ASSESSMENTS_INDEX: Dict[str, List[str]] = {}
_PATIENT_READINGS_DB: Dict[str, List[Dict[str, Any]]] = {}


def _reset_db_for_testing():
    """Helper to clear state between unit tests."""
    _HYPERTENSION_ASSESSMENTS_DB.clear()
    _PATIENT_ASSESSMENTS_INDEX.clear()
    _PATIENT_READINGS_DB.clear()


@router.get("/clinical-variables", summary="الدليل السريري ومتغيرات فحص ضغط الدم والصداع")
async def get_clinical_variables():
    """Returns clinical guidelines, BP stage definitions, and headache triage variables."""
    return {
        "ok": True,
        "standards": [
            "AHA/ACC 2024 Guidelines for Prevention, Detection, Evaluation and Management of High Blood Pressure",
            "European Society of Hypertension (ESH) 2023 Guidelines",
            "Egyptian Hypertension Society (ESHS) Clinical Practice Recommendations",
            "ACOG Guidelines for Gestational Hypertension and Preeclampsia"
        ],
        "bp_stages": {
            "NORMAL": {"range": "SBP < 120 and DBP < 80", "label_ar": "طبيعي ومثالي"},
            "ELEVATED": {"range": "SBP 120-129 and DBP < 80", "label_ar": "مرتفع عن الطبيعي"},
            "STAGE_1": {"range": "SBP 130-139 or DBP 80-89", "label_ar": "المرحلة الأولى"},
            "STAGE_2": {"range": "SBP 140-179 or DBP 90-119", "label_ar": "المرحلة الثانية"},
            "HYPERTENSIVE_CRISIS": {"range": "SBP >= 180 or DBP >= 120", "label_ar": "أزمة ضغط حادة (طوارئ 123)"},
            "HYPOTENSION": {"range": "SBP < 90 or DBP < 60", "label_ar": "هبوط ضغط الدم"}
        },
        "headache_red_flags": [
            "صداع قفوي نابض عند الاستيقاظ (Occipital pulsatile headache at morning awakening)",
            "صداع رعدي حاد كضربة البرق (Thunderclap headache)",
            "صداع مصحوب بزغللة بصرية أو غثيان أو قيء قذفي",
            "صداع مصحوب بتيبس في الرقبة أو علامات عصبية موضعية"
        ],
        "abpm_standards": {
            "daytime_controlled": "Mean SBP < 135 and DBP < 85 mmHg",
            "nighttime_controlled": "Mean SBP < 120 and DBP < 70 mmHg",
            "normal_dipping_ratio": "10% to 20% nocturnal dip"
        }
    }


@router.post("/assess", status_code=status.HTTP_201_CREATED, summary="تقييم استمارة ضغط الدم والصداع الشاملة")
async def assess_hypertension(request: HypertensionAssessmentRequest):
    """
    Submits and evaluates blood pressure, pulse pressure, MAP, headache profile,
    and obstetric pre-eclampsia safeguards.
    """
    mgr = get_hypertension_model_manager()
    vitals = request.vital_signs
    headache_dict = request.headache.dict() if request.headache else {}
    tod_dict = request.target_organ_damage.dict() if request.target_organ_damage else {}

    try:
        mgr.validate_bp(vitals.systolic, vitals.diastolic)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"error": "INVALID_BP_READINGS", "message": str(e)}
        )

    has_tod = any(bool(v) for v in tod_dict.values())
    classification = mgr.classify_bp(
        vitals.systolic, vitals.diastolic,
        has_target_organ_damage=has_tod,
        is_pregnant=request.is_pregnant,
        gestational_weeks=request.gestational_weeks,
        headache=headache_dict
    )

    hemodynamics = mgr.calculate_hemodynamics(vitals.systolic, vitals.diastolic, vitals.pulse)
    headache_res = mgr.evaluate_headache(headache_dict, vitals.systolic, vitals.diastolic)
    preeclampsia_res = mgr.evaluate_preeclampsia(
        vitals.systolic, vitals.diastolic,
        is_pregnant=request.is_pregnant,
        gestational_weeks=request.gestational_weeks,
        headache=headache_dict,
        tod=tod_dict
    )

    assessment_id = f"htn_asm_{int(datetime.utcnow().timestamp() * 1000)}"
    patient_id = request.patient_id or "anonymous_patient"

    record = {
        "assessment_id": assessment_id,
        "patient_id": patient_id,
        "clinic_id": request.clinic_id,
        "classification": classification,
        "hemodynamics": hemodynamics,
        "headache_evaluation": headache_res,
        "preeclampsia_evaluation": preeclampsia_res,
        "created_at": datetime.utcnow().isoformat()
    }

    _HYPERTENSION_ASSESSMENTS_DB[assessment_id] = record
    if patient_id not in _PATIENT_ASSESSMENTS_INDEX:
        _PATIENT_ASSESSMENTS_INDEX[patient_id] = []
    _PATIENT_ASSESSMENTS_INDEX[patient_id].append(assessment_id)

    # Automatically store reading in history
    if patient_id not in _PATIENT_READINGS_DB:
        _PATIENT_READINGS_DB[patient_id] = []
    _PATIENT_READINGS_DB[patient_id].append({
        "systolic": vitals.systolic,
        "diastolic": vitals.diastolic,
        "pulse": vitals.pulse,
        "timestamp": datetime.utcnow().isoformat(),
        "recordedAt": datetime.utcnow().isoformat()
    })

    return {
        "success": True,
        "assessment": record
    }


@router.post("/predict-risk", summary="التنبؤ بالمسار القريب ومخاطر القلب وتلف الأعضاء")
async def predict_risk(request: TrajectoryPredictionRequest):
    """
    ML-driven short-term trajectory forecasting, 2-hr and 4-hr projected SBP/DBP,
    acute surge risk probability, target organ damage risk, 10-year ASCVD score, and XAI feature attributions.
    """
    mgr = get_hypertension_model_manager()
    patient_id = request.patient_id

    readings = request.readings or []
    if patient_id and patient_id in _PATIENT_READINGS_DB and not readings:
        readings = _PATIENT_READINGS_DB[patient_id]

    context = request.dict(exclude={"readings", "patient_id"})
    trajectory = mgr.predict_trajectory(readings, context)

    return {
        "success": True,
        "prediction": trajectory
    }


@router.get("/model-benchmark", summary="فحص دقة نموذج ضغط الدم مقابل 25 حالة سريرية مرجعية")
async def get_model_benchmark():
    """
    Benchmarks the Hypertension & Trajectory model against 25 standardized clinical cases.
    Verifies concordance rate (>=95%), crisis sensitivity (>=95%), pre-eclampsia sensitivity (>=95%), and MAPE (<=8%).
    """
    mgr = get_hypertension_model_manager()
    benchmark = mgr.evaluate_benchmark()
    return {
        "success": True,
        "benchmark": benchmark
    }


@router.post("/readings/batch", status_code=status.HTTP_201_CREATED, summary="استيراد دفعات قراءات أجهزة القياس المتنقلة ABPM")
async def record_readings_batch(request: BatchReadingsRequest):
    """Batch ingests multiple blood pressure readings for longitudinal or ABPM analysis."""
    patient_id = request.patient_id
    if not patient_id:
        raise HTTPException(status_code=400, detail={"error": "PATIENT_ID_REQUIRED", "message": "patient_id مطلوب"})

    mgr = get_hypertension_model_manager()
    saved = []
    errors = []

    if patient_id not in _PATIENT_READINGS_DB:
        _PATIENT_READINGS_DB[patient_id] = []

    for idx, r in enumerate(request.readings):
        try:
            mgr.validate_bp(r.systolic, r.diastolic)
            entry = {
                "systolic": r.systolic,
                "diastolic": r.diastolic,
                "pulse": r.pulse,
                "timestamp": r.timestamp or datetime.utcnow().isoformat(),
                "recordedAt": r.timestamp or datetime.utcnow().isoformat(),
                "measurementSource": r.measurementSource,
                "arm": r.arm,
                "posture": r.posture
            }
            _PATIENT_READINGS_DB[patient_id].append(entry)
            saved.append(entry)
        except ValueError as e:
            errors.append({"index": idx, "error": str(e)})

    return {
        "success": True,
        "patient_id": patient_id,
        "total_received": len(request.readings),
        "total_saved": len(saved),
        "errors": errors,
        "latest_reading": saved[-1] if saved else None
    }


@router.get("/patient/{patient_id}/abpm-profile", summary="ملف المراقبة المتنقلة لضغط الدم على مدار 24 ساعة ABPM")
async def get_patient_abpm_profile(patient_id: str = Path(..., description="معرف المريض")):
    """Computes daytime/nighttime means, nocturnal dipping ratio, dipper status, and morning surge (MBPS)."""
    mgr = get_hypertension_model_manager()
    readings = _PATIENT_READINGS_DB.get(patient_id, [])
    profile = mgr.calculate_abpm_profile(readings)

    return {
        "success": True,
        "patient_id": patient_id,
        "abpm_profile": profile
    }


@router.get("/patient/{patient_id}/dashboard", summary="لوحة المؤشرات الطولية ومعدل الانضباط السريري")
async def get_patient_dashboard(patient_id: str = Path(..., description="معرف المريض")):
    """Calculates control rate, stage distribution, and longitudinal averages for patient."""
    readings = _PATIENT_READINGS_DB.get(patient_id, [])
    if not readings:
        return {
            "success": True,
            "patient_id": patient_id,
            "dashboard": {
                "total_readings": 0,
                "control_rate_percent": 0.0,
                "average_systolic": 0,
                "average_diastolic": 0,
                "status_ar": "لا توجد قراءات كافية"
            }
        }

    controlled_count = sum(1 for r in readings if r["systolic"] < 130 and r["diastolic"] < 80)
    avg_sys = round(sum(r["systolic"] for r in readings) / len(readings))
    avg_dia = round(sum(r["diastolic"] for r in readings) / len(readings))
    control_rate = round((controlled_count / len(readings)) * 100.0, 1)

    return {
        "success": True,
        "patient_id": patient_id,
        "dashboard": {
            "total_readings": len(readings),
            "control_rate_percent": control_rate,
            "average_systolic": avg_sys,
            "average_diastolic": avg_dia,
            "is_optimal_control": control_rate >= 75.0,
            "status_ar": f"معدل الانضباط {control_rate}% - متوسط الضغط {avg_sys}/{avg_dia} مم زئبق"
        }
    }
