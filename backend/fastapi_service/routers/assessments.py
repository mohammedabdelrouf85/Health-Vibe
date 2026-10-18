"""
Health Vibe AI - Clinical Assessments & Triage Router (OpenAPI / Swagger)
"""

import time
import datetime
from typing import Dict, Any, List
from fastapi import APIRouter, HTTPException, status, Depends
from ..schemas.assessments import (
    AssessmentSubmissionRequest,
    TriageEvaluationResponse,
    AssessmentComparisonResponse,
    PriorityLevel,
    CaseStatus,
    TriggeredRule,
    VitalSignsInput
)
from ..schemas.auth import UserProfileResponse, UserRole
from ..core.security import get_current_user, verify_patient_sandbox, verify_clinic_tenant_access
from ..core.crypto_vault import encrypt_phi, decrypt_phi
from ..core.triage_engine import TriageEngine
from ..core.triage_telemetry import triage_telemetry
from ..core.ml_model import ClinicalMlPredictor, get_model_manager

router = APIRouter(prefix="/assessments", tags=["2. التقييمات والفرز السريري (Assessments & Triage)"])

# In-memory cases repository
_CASES_DB: Dict[str, Dict[str, Any]] = {
    "case-demo-1": {
        "case_id": "case-demo-1",
        "patient_id": "pat_ahmed_202",
        "clinic_id": "clinic-nile-chest",
        "priority": PriorityLevel.MEDIUM,
        "status": CaseStatus.SUBMITTED,
        "vitals": {
            "spo2": 94.0,
            "temperature": 37.4,
            "respiratory_rate": 20,
            "heart_rate": 82
        },
        "symptoms": {
            "cough_severity": "moderate",
            "chest_pain": False,
            "breathing_difficulty": True
        },
        "submitted_at": "2026-10-15T12:00:00Z"
    }
}

@router.post(
    "/new",
    response_model=TriageEvaluationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="تسجيل تقييم سريري ذكي (Submit Clinical Assessment)",
    description=(
        "إرسال العلامات الحيوية (SpO2, الحرارة، معدل التنفس) والأعراض التنفسية. "
        "يقوم محرك القواعد السريرية بتصنيف أولوية الحالة (حرج / عاجل / معتاد) ورصد إشارات الإنذار الأحمر."
    )
)
async def submit_assessment(
    payload: AssessmentSubmissionRequest,
    current_user: UserProfileResponse = Depends(get_current_user)
):
    case_id = f"case_{int(time.time())}_{current_user.uid[:6]}"
    vitals = payload.vitals
    symptoms = payload.symptoms
    
    # Clinical Rules Evaluation Engine via TriageEngine
    t0 = time.time()
    triage_result = TriageEngine.calculate_triage_score(vitals, symptoms)
    dur_ms = round((time.time() - t0) * 1000.0, 3)

    # Machine Learning Clinical Inference via Preloaded Shared-Memory Singleton
    model_manager = get_model_manager()
    ml_inference = model_manager.predict(
        spo2=vitals.spo2,
        temperature=vitals.temperature,
        respiratory_rate=vitals.respiratory_rate,
        heart_rate=vitals.heart_rate,
        chest_pain=symptoms.chest_pain,
        breathing_difficulty=symptoms.breathing_difficulty,
        cough_severity=symptoms.cough_severity,
        duration_days=symptoms.duration_days
    )

    score = triage_result.score
    triggered = triage_result.triggered_rules
    is_emergency = triage_result.is_emergency
    emergency_instructions = triage_result.emergency_instructions_ar
    priority = triage_result.priority
    label_ar = triage_result.priority_label_ar

    # Record real-time cloud telemetry for critical triage logic and E2E pipeline
    triage_telemetry.record_triage_evaluation(
        urgency_level=priority,
        score=score,
        critical_flags=[r.label_ar for r in triggered if r.severity_points >= 30],
        duration_ms=dur_ms
    )
    triage_telemetry.record_e2e_execution(
        total_duration_ms=dur_ms,
        predicted_condition=ml_inference.predicted_pathology_en,
        is_critical=is_emergency
    )
    triage_telemetry.record_ml_prediction(
        condition=ml_inference.predicted_pathology_en,
        confidence=ml_inference.confidence_score
    )
        
    now_str = datetime.datetime.now(datetime.timezone.utc).isoformat()
    clinic_tenant = payload.clinic_id or current_user.clinic_id or "clinic-nile-chest"
    
    # Encrypt sensitive clinical PHI payload using AES-256-GCM Vault (Law 151/2020)
    encrypted_symptoms_vault = encrypt_phi(symptoms.dict(), associated_data=case_id)
    
    # Persist case record with encrypted vault and ML inference
    case_record = {
        "case_id": case_id,
        "patient_id": current_user.uid,
        "clinic_id": clinic_tenant,
        "priority": priority,
        "status": CaseStatus.SUBMITTED,
        "vitals": vitals.dict(),
        "symptoms": symptoms.dict(),
        "ml_inference": ml_inference.model_dump(),
        "encrypted_phi_vault": encrypted_symptoms_vault,
        "submitted_at": now_str,
        "rule_score": score,
        "is_emergency": is_emergency,
        "triggered_rules": [r.dict() for r in triggered]
    }
    _CASES_DB[case_id] = case_record
    
    return TriageEvaluationResponse(
        case_id=case_id,
        patient_id=current_user.uid,
        priority=priority,
        priority_label_ar=label_ar,
        status=CaseStatus.SUBMITTED,
        rule_score=score,
        is_emergency=is_emergency,
        emergency_instructions_ar=emergency_instructions,
        triggered_rules=triggered,
        submitted_at=now_str
    )

@router.get(
    "/patient/{patient_id}/latest",
    response_model=TriageEvaluationResponse,
    summary="استعلام آخر تقييم سريري للمريض (Get Patient's Latest Assessment)",
    description="استرجاع تفاصيل آخر تقييم سريري مع فرض قيود ساندبوكس المريض ومنع التعدي بين العيادات."
)
async def get_latest_patient_assessment(
    patient_id: str,
    current_user: UserProfileResponse = Depends(get_current_user)
):
    # Patient sandbox isolation check (Enforces Patient A != Patient B)
    verify_patient_sandbox(current_user, patient_id)
        
    patient_cases = [c for c in _CASES_DB.values() if c["patient_id"] == patient_id]
    if not patient_cases:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={
                "code": "NO_ASSESSMENTS_FOUND",
                "message": f"No assessments recorded for patient '{patient_id}'.",
                "messageAr": "لا توجد أي تقييمات سريرية مسجلة لهذا المريض حتى الآن."
            }
        )
        
    latest = patient_cases[-1]
    
    # Cross-clinic tenant boundary verification for doctors / staff
    verify_clinic_tenant_access(current_user, latest.get("clinic_id"))

    return TriageEvaluationResponse(
        case_id=latest["case_id"],
        patient_id=latest["patient_id"],
        priority=latest["priority"],
        priority_label_ar="أولوية سريرية موثقة",
        status=latest["status"],
        rule_score=latest.get("rule_score", 0),
        is_emergency=latest.get("is_emergency", False),
        emergency_instructions_ar=None,
        triggered_rules=[],
        submitted_at=latest["submitted_at"]
    )

@router.get(
    "/patient/{patient_id}/compare",
    response_model=AssessmentComparisonResponse,
    summary="مقارنة التطور السريري التراكمي (Longitudinal Vitals Comparison)",
    description="مقارنة مؤشرات الأكسجين الحالية بالسابقة لقياس مسار التعافي مع التحقق من الصلاحيات السريرية."
)
async def compare_patient_assessments(
    patient_id: str,
    current_user: UserProfileResponse = Depends(get_current_user)
):
    # Enforce patient sandbox isolation
    verify_patient_sandbox(current_user, patient_id)

    patient_cases = [c for c in _CASES_DB.values() if c["patient_id"] == patient_id]
    if not patient_cases:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "messageAr": "لا توجد سجلات للمقارنة."}
        )
        
    # Verify clinic tenant isolation
    verify_clinic_tenant_access(current_user, patient_cases[-1].get("clinic_id"))

    current = patient_cases[-1]["vitals"]["spo2"]
    prev = patient_cases[-2]["vitals"]["spo2"] if len(patient_cases) > 1 else None
    
    delta = round(current - prev, 1) if prev is not None else 0.0
    if delta > 1.0:
        trend = "تحسن سريري ملحوظ في مستوى الأكسجين"
    elif delta < -2.0:
        trend = "تراجع يستلزم مراجعة الطبيب الفاحص"
    else:
        trend = "استقرار سريري ثابت"
        
    return AssessmentComparisonResponse(
        patient_id=patient_id,
        current_spo2=current,
        previous_spo2=prev,
        spo2_delta=delta,
        trend_ar=trend,
        evaluations_count=len(patient_cases)
    )
