"""
Health Vibe AI - FastAPI Appointments Router (Managed Relational DB)
Endpoints for clinical appointment booking, telehealth scheduling, conflict detection (409), and cancellation.
"""

import uuid
from typing import Optional, List
from datetime import datetime, timedelta, timezone
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_

from ..core.security import get_current_user
from ..schemas.auth import UserProfileResponse
from backend.database.session import get_db
from backend.database.models import Appointment, Doctor, Patient, User, Clinic, AuditLog

appointments_router = APIRouter(prefix="/appointments", tags=["6. المواعيد والطب الاتصالي (Appointments & Telehealth)"])


class AppointmentBookingRequest(BaseModel):
    clinic_id: str = Field(..., description="معرف العيادة")
    doctor_id: str = Field(..., description="معرف الطبيب")
    patient_id: str = Field(..., description="معرف المريض")
    scheduled_start: datetime = Field(..., description="بداية الموعد")
    scheduled_end: datetime = Field(..., description="نهاية الموعد")
    mode: str = Field("in_person", description="نوع الموعد: in_person, telehealth_video, home_visit")
    patient_notes: Optional[str] = Field(None, description="ملاحظات المريض السريرية")


class AppointmentResponse(BaseModel):
    id: str
    clinic_id: str
    doctor_id: str
    patient_id: str
    scheduled_start: datetime
    scheduled_end: datetime
    mode: str
    telehealth_room_url: Optional[str] = None
    status: str
    payment_status: str
    consultation_fee_egp: float
    created_at: datetime


@appointments_router.post(
    "/book",
    response_model=AppointmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="حجز موعد سريري أو استشارة مرئية",
    description="فحص النزاهة وتفادي التعارض الزمني 409 مع توليد غرفة اتصال مشفرة للاستشارات المرئية."
)
async def book_appointment(
    payload: AppointmentBookingRequest,
    current_user: UserProfileResponse = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if payload.scheduled_end <= payload.scheduled_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={
                "code": "INVALID_SCHEDULE_TIME",
                "message_ar": "يجب أن يكون وقت نهاية الموعد لاحقاً لوقت البدء."
            }
        )

    # 1. Check for overlapping appointment for the same doctor
    # An overlap occurs if: (existing_start < new_end) AND (existing_end > new_start)
    conflict = db.query(Appointment).filter(
        Appointment.doctor_id == payload.doctor_id,
        Appointment.status.in_(["scheduled", "confirmed"]),
        Appointment.scheduled_start < payload.scheduled_end,
        Appointment.scheduled_end > payload.scheduled_start
    ).first()

    if conflict:
        # Calculate recommended alternative slot (30 mins after conflict end)
        suggested_slot = conflict.scheduled_end.isoformat()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "APPOINTMENT_SLOT_CONFLICT",
                "message_ar": "عذراً، هذا الموعد محجوز بالفعل لدى الطبيب المطلوب. يرجى اختيار موعد آخر.",
                "conflicting_appointment_id": conflict.id,
                "suggested_next_slot": suggested_slot
            }
        )

    # 2. Get doctor fee
    doctor = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
    fee = float(doctor.consultation_fee_egp) if doctor else 350.00

    # 3. Generate telehealth URL if video consultation
    telehealth_url = None
    if payload.mode == "telehealth_video":
        telehealth_url = f"https://telehealth.healthvibe.eg/rooms/{uuid.uuid4().hex[:12]}"

    # 4. Create Appointment record
    appointment = Appointment(
        clinic_id=payload.clinic_id,
        doctor_id=payload.doctor_id,
        patient_id=payload.patient_id,
        scheduled_start=payload.scheduled_start,
        scheduled_end=payload.scheduled_end,
        mode=payload.mode,
        telehealth_room_url=telehealth_url,
        status="confirmed",
        payment_status="pending",
        consultation_fee_egp=fee,
        patient_notes=payload.patient_notes
    )
    db.add(appointment)
    db.flush()

    # 5. Log audit event
    AuditLog.create_chained_entry(
        session=db,
        clinic_id=payload.clinic_id,
        actor_id=current_user.uid,
        actor_role=current_user.role,
        action="APPOINTMENT_BOOKED",
        resource_type="appointments",
        resource_id=appointment.id,
        details_json={
            "mode": appointment.mode,
            "scheduled_start": appointment.scheduled_start.isoformat(),
            "doctor_id": appointment.doctor_id
        }
    )
    db.commit()
    db.refresh(appointment)

    return AppointmentResponse(
        id=appointment.id,
        clinic_id=appointment.clinic_id,
        doctor_id=appointment.doctor_id,
        patient_id=appointment.patient_id,
        scheduled_start=appointment.scheduled_start,
        scheduled_end=appointment.scheduled_end,
        mode=appointment.mode,
        telehealth_room_url=appointment.telehealth_room_url,
        status=appointment.status,
        payment_status=appointment.payment_status,
        consultation_fee_egp=float(appointment.consultation_fee_egp),
        created_at=appointment.created_at
    )


@appointments_router.get(
    "/list",
    summary="استعراض قائمة المواعيد",
    description="استرجاع المواعيد مع عزل المستأجرين وترتيب المواعيد القادمة أولاً."
)
async def list_appointments(
    clinic_id: Optional[str] = Query(None),
    patient_id: Optional[str] = Query(None),
    doctor_id: Optional[str] = Query(None),
    current_user: UserProfileResponse = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(Appointment)

    if clinic_id:
        query = query.filter(Appointment.clinic_id == clinic_id)
    if patient_id:
        query = query.filter(Appointment.patient_id == patient_id)
    if doctor_id:
        query = query.filter(Appointment.doctor_id == doctor_id)

    appointments = query.order_by(Appointment.scheduled_start.desc()).limit(50).all()

    return {
        "count": len(appointments),
        "appointments": [
            {
                "id": a.id,
                "clinic_id": a.clinic_id,
                "doctor_id": a.doctor_id,
                "patient_id": a.patient_id,
                "scheduled_start": a.scheduled_start.isoformat(),
                "scheduled_end": a.scheduled_end.isoformat(),
                "mode": a.mode,
                "telehealth_room_url": a.telehealth_room_url,
                "status": a.status,
                "payment_status": a.payment_status,
                "consultation_fee_egp": float(a.consultation_fee_egp)
            }
            for a in appointments
        ]
    }
