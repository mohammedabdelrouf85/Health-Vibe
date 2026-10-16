"""
Health Vibe AI - Doctor Clinical Review & Triage Workspace Router (OpenAPI / Swagger)
"""

import hmac
import hashlib
import datetime
from typing import List, Optional
from fastapi import APIRouter, HTTPException, status, Depends, Query
from ..schemas.doctor_reviews import (
    DoctorReviewRequest,
    DoctorReviewResponse,
    CaseListItemResponse
)
from ..schemas.assessments import CaseStatus, PriorityLevel, VitalSignsInput
from ..schemas.auth import UserProfileResponse, UserRole
from ..core.security import (
    get_current_user,
    require_roles,
    verify_clinic_tenant_access
)
from .assessments import _CASES_DB

router = APIRouter(prefix="/doctor", tags=["3. مراجعات الأطباء والفرز السريري (Doctor Reviews & Triage Workspace)"])

# In-memory certified reports repository
_CERTIFIED_REPORTS_DB = {}

@router.get(
    "/cases",
    response_model=List[CaseListItemResponse],
    summary="استعلام طابور الحالات السريرية للعيادة (Get Doctor Clinical Queue)",
    description=(
        "استرجاع الحالات السريرية المسندة لعيادة الطبيب مع ترتيبها حسب الأولوية السريرية "
        "(الحالات الحرجة تتصدر الطابور) وتطبيق عزل العيادات والمستأجرين."
    )
)
async def list_doctor_cases(
    status_filter: Optional[CaseStatus] = Query(None, description="فلترة حسب حالة المراجعة"),
    priority_filter: Optional[PriorityLevel] = Query(None, description="فلترة حسب درجة الأولوية"),
    current_user: UserProfileResponse = Depends(require_roles(UserRole.DOCTOR, UserRole.CLINIC_ADMIN, UserRole.SUPER_ADMIN))
):
    results: List[CaseListItemResponse] = []
    
    for c in _CASES_DB.values():
        # Tenant isolation
        if current_user.role != UserRole.SUPER_ADMIN:
            if c.get("clinic_id") and c["clinic_id"] != current_user.clinic_id:
                continue
                
        if status_filter and c["status"] != status_filter:
            continue
        if priority_filter and c["priority"] != priority_filter:
            continue
            
        results.append(CaseListItemResponse(
            case_id=c["case_id"],
            patient_id=c["patient_id"],
            priority=c["priority"],
            status=c["status"],
            clinic_id=c.get("clinic_id"),
            vitals_summary=VitalSignsInput(**c["vitals"]),
            submitted_at=c["submitted_at"],
            assigned_doctor_name=c.get("assigned_doctor_name")
        ))
        
    # Sort critical cases first
    priority_weights = {
        PriorityLevel.CRITICAL: 4,
        PriorityLevel.HIGH: 3,
        PriorityLevel.MEDIUM: 2,
        PriorityLevel.LOW: 1
    }
    results.sort(key=lambda x: priority_weights.get(x.priority, 0), reverse=True)
    return results

@router.post(
    "/cases/{case_id}/review",
    response_model=DoctorReviewResponse,
    summary="اعتماد الفحص والتشخيص السريري (Doctor Clinical Review & Sign-off)",
    description=(
        "اعتماد الطبيب المرخص للتشخيص، كتابة الملاحظات الطبية، وإصدار الوصفة العلاجية. "
        "يتم إنشاء رقم مرجعي رسمي وبصمة رقمية مشفرة غير قابلة للتلاعب."
    )
)
async def review_case(
    case_id: str,
    payload: DoctorReviewRequest,
    current_user: UserProfileResponse = Depends(require_roles(UserRole.DOCTOR))
):
    # Verify doctor licensing gate
    if not current_user.is_verified_doctor:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "DOCTOR_LICENSE_UNVERIFIED",
                "message": "Doctor medical license is pending administrative verification.",
                "messageAr": "عفواً، لا يمكن اعتماد الحالات إلا بعد اكتمال التحقق من ترخيص مزاولة المهنة."
            }
        )
        
    case_record = _CASES_DB.get(case_id)
    if not case_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "CASE_NOT_FOUND", "messageAr": f"الحالة رقم '{case_id}' غير موجودة."}
        )
        
    # Cross-tenant boundary check
    verify_clinic_tenant_access(current_user, case_record.get("clinic_id"))
    
    new_status = CaseStatus.APPROVED if payload.action == "approve" else CaseStatus.NEEDS_FOLLOWUP
    case_record["status"] = new_status
    case_record["reviewed_by"] = current_user.uid
    case_record["doctor_name"] = current_user.full_name
    
    now_str = datetime.datetime.now(datetime.timezone.utc).isoformat()
    report_ref = f"HV-REP-{case_id[-6:].upper()}"
    
    # Generate HMAC cryptographic integrity signature
    signing_data = f"{report_ref}:{case_id}:{current_user.uid}:{payload.primary_diagnosis_ar}:{now_str}"
    signature = hmac.new("healthvibe_report_salt_2026".encode(), signing_data.encode(), hashlib.sha256).hexdigest()
    
    report_data = {
        "report_reference_id": report_ref,
        "case_id": case_id,
        "patient_id": case_record["patient_id"],
        "patient_name": "أحمد محمود سالم",
        "doctor_id": current_user.uid,
        "doctor_name": current_user.full_name,
        "license_number": "EGY-PULM-7712",
        "specialty_ar": "أمراض الصدر والحساسية",
        "clinic_name_ar": "مركز النيل للرعاية التنفسية",
        "clinic_id": case_record.get("clinic_id", "clinic-nile-chest"),
        "primary_diagnosis_ar": payload.primary_diagnosis_ar,
        "clinical_notes": payload.clinical_notes,
        "vitals_recorded": case_record["vitals"],
        "ml_prediction": case_record.get("ml_inference"),
        "prescriptions": [p.dict() for p in payload.prescriptions],
        "signed_at": now_str,
        "digital_signature_hash": signature,
        "is_valid": True
    }
    _CERTIFIED_REPORTS_DB[report_ref] = report_data
    _CERTIFIED_REPORTS_DB[case_id] = report_data
    
    return DoctorReviewResponse(
        case_id=case_id,
        status=new_status,
        reviewed_by_doctor_id=current_user.uid,
        doctor_name=current_user.full_name,
        doctor_license_number="EGY-PULM-7712",
        reviewed_at=now_str,
        report_reference_id=report_ref,
        integrity_signature=signature
    )
