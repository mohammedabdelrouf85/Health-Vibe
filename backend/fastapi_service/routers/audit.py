"""
Health Vibe AI - FastAPI Audit Router (Statutory Law 151/2020 Compliance)
Endpoints for viewing immutable audit logs and forensic cryptographic chain verification.
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from ..core.security import get_current_user
from ..schemas.auth import UserProfileResponse
from backend.database.session import get_db
from backend.database.models import AuditLog
from backend.database.security import AuditLogChainService

audit_router = APIRouter(prefix="/audit", tags=["7. سجل التدقيق الجنائي الموثق (Audit Ledger - Law 151)"])


@audit_router.get(
    "/logs",
    summary="استرجاع سجلات التدقيق المشفرة مع فحص النزاهة الجنائية",
    description="استعراض سجلات التدقيق الخاصة بالمستأجر والتحقق من عدم انقطاع سلسلة التجزئة المشفرة SHA-256."
)
async def get_clinic_audit_logs(
    clinic_id: str = Query(..., description="معرف العيادة المطلوب فحص سجلها"),
    limit: int = Query(50, ge=1, le=200),
    current_user: UserProfileResponse = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Only clinic_admin or super_admin may inspect audit logs
    if current_user.role not in ["clinic_admin", "super_admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "AUDIT_ACCESS_FORBIDDEN",
                "message_ar": "سجلات التدقيق الجنائي مقصورة على مسؤولي العيادات والمشرفين القانونيين فقط."
            }
        )

    # Fetch audit logs ordered chronologically to verify chain
    logs = (
        db.query(AuditLog)
        .filter(AuditLog.clinic_id == clinic_id)
        .order_by(AuditLog.id.asc())
        .limit(limit)
        .all()
    )

    # Convert to dictionaries for integrity verification
    log_dicts = [
        {
            "id": l.id,
            "clinic_id": l.clinic_id,
            "action": l.action,
            "entity_name": l.resource_type,
            "entity_id": l.resource_id,
            "user_id": l.actor_id,
            "timestamp": l.created_at.isoformat(),
            "details_json": l.details_json,
            "prev_record_hash": l.prev_record_hash,
            "curr_record_hash": l.curr_record_hash
        }
        for l in logs
    ]

    # Verify cryptographic continuity
    chain_intact, forensic_reason = AuditLogChainService.verify_chain_integrity(log_dicts)

    return {
        "clinic_id": clinic_id,
        "count": len(logs),
        "chain_intact": chain_intact,
        "forensic_status": "VERIFIED_TAMPER_PROOF" if chain_intact else "INTEGRITY_VIOLATION_DETECTED",
        "forensic_error": forensic_reason,
        "records": [
            {
                "id": l.id,
                "event_uuid": l.event_uuid,
                "actor_id": l.actor_id,
                "actor_role": l.actor_role,
                "action": l.action,
                "resource_type": l.resource_type,
                "resource_id": l.resource_id,
                "details": l.details_json,
                "prev_record_hash": l.prev_record_hash,
                "curr_record_hash": l.curr_record_hash,
                "created_at": l.created_at.isoformat()
            }
            for l in logs
        ]
    }
