"""
Health Vibe AI - SQLAlchemy 2.0 ORM Models
Defines relational tables: clinics, users, doctors, patients, assessments, reviews, reports, appointments, audit_logs.
Implements check constraints, multi-tenant foreign keys, and indexes.
"""

import uuid
import datetime
import hashlib
from typing import List, Optional, Dict, Any
from sqlalchemy import (
    Column,
    String,
    Boolean,
    Integer,
    Numeric,
    Date,
    DateTime,
    Text,
    ForeignKey,
    CheckConstraint,
    Index,
    BigInteger
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()

def generate_uuid_str() -> str:
    return str(uuid.uuid4())

# =============================================================================
# 1. CLINIC (Tenant Entity)
# =============================================================================
class Clinic(Base):
    __tablename__ = "clinics"

    id = Column(String(36), primary_key=True, default=generate_uuid_str)
    slug = Column(String(64), unique=True, nullable=False, index=True)
    name_ar = Column(String(255), nullable=False)
    name_en = Column(String(255), nullable=False)
    governorate = Column(String(64), nullable=False)
    address = Column(Text, nullable=True)
    phone = Column(String(32), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    # Relationships
    users = relationship("User", back_populates="clinic")
    doctors = relationship("Doctor", back_populates="clinic")
    patients = relationship("Patient", back_populates="clinic")
    assessments = relationship("Assessment", back_populates="clinic")
    appointments = relationship("Appointment", back_populates="clinic")


# =============================================================================
# 2. USER (Core Identity & RBAC)
# =============================================================================
class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid_str)
    clinic_id = Column(String(36), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False)
    phone_number = Column(String(32), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    email_verified = Column(Boolean, default=False, nullable=False)
    mfa_enabled = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        CheckConstraint(
            "role IN ('patient', 'doctor', 'clinic_admin', 'super_admin')",
            name="chk_users_role"
        ),
        Index("idx_users_clinic_id", "clinic_id"),
        Index("idx_users_role", "role"),
    )

    # Relationships
    clinic = relationship("Clinic", back_populates="users")
    doctor_profile = relationship("Doctor", back_populates="user", uselist=False, cascade="all, delete-orphan")
    patient_profile = relationship("Patient", back_populates="user", uselist=False, cascade="all, delete-orphan")


# =============================================================================
# 3. DOCTOR (Practitioners & Medical Licensing)
# =============================================================================
class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(String(36), primary_key=True, default=generate_uuid_str)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    clinic_id = Column(String(36), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    syndicate_license_number = Column(String(64), unique=True, nullable=False, index=True)
    specialization_ar = Column(String(128), nullable=False)
    specialization_en = Column(String(128), nullable=False)
    sub_specialties = Column(JSONB, default=list, nullable=False)
    clinical_bio = Column(Text, nullable=True)
    consultation_fee_egp = Column(Numeric(10, 2), default=0.00, nullable=False)
    is_verified_doctor = Column(Boolean, default=False, nullable=False)
    license_verified_at = Column(DateTime(timezone=True), nullable=True)
    license_verifier_notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("consultation_fee_egp >= 0.00", name="chk_doctors_fee"),
        Index("idx_doctors_clinic_verified", "clinic_id", "is_verified_doctor"),
    )

    # Relationships
    user = relationship("User", back_populates="doctor_profile")
    clinic = relationship("Clinic", back_populates="doctors")
    reviews = relationship("Review", back_populates="doctor")
    appointments = relationship("Appointment", back_populates="doctor")


# =============================================================================
# 4. PATIENT (Demographics & Encrypted PHI)
# =============================================================================
class Patient(Base):
    __tablename__ = "patients"

    id = Column(String(36), primary_key=True, default=generate_uuid_str)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    clinic_id = Column(String(36), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    national_id_hash = Column(String(64), nullable=True, index=True)
    encrypted_national_id_vault = Column(JSONB, nullable=True)
    date_of_birth = Column(Date, nullable=True)
    gender = Column(String(16), nullable=True)
    blood_group = Column(String(8), nullable=True)
    emergency_contact_name = Column(String(255), nullable=True)
    emergency_contact_phone = Column(String(32), nullable=True)
    encrypted_chronic_conditions = Column(JSONB, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("gender IS NULL OR gender IN ('male', 'female', 'other')", name="chk_patients_gender"),
        CheckConstraint("blood_group IS NULL OR blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')", name="chk_patients_blood_group"),
        Index("idx_patients_clinic_id", "clinic_id"),
    )

    # Relationships
    user = relationship("User", back_populates="patient_profile")
    clinic = relationship("Clinic", back_populates="patients")
    assessments = relationship("Assessment", back_populates="patient")
    appointments = relationship("Appointment", back_populates="patient")
    reports = relationship("Report", back_populates="patient")

    def set_national_id(self, national_id: str, service=None):
        """Encrypts national ID into AES-256-GCM vault and sets deterministic search hash."""
        from .security import default_vault_service
        svc = service or default_vault_service
        clean_id = national_id.strip()
        self.national_id_hash = hashlib.sha256(clean_id.encode("utf-8")).hexdigest()
        self.encrypted_national_id_vault = svc.encrypt_vault({"national_id": clean_id})

    def get_national_id(self, service=None) -> Optional[str]:
        """Decrypts and returns national ID from vault, verifying AEAD authentication tag."""
        if not self.encrypted_national_id_vault:
            return None
        from .security import default_vault_service
        svc = service or default_vault_service
        decrypted = svc.decrypt_vault(self.encrypted_national_id_vault)
        return decrypted.get("national_id")


# =============================================================================
# 5. ASSESSMENT (Clinical Triage & Respiratory Metrics)
# =============================================================================
class Assessment(Base):
    __tablename__ = "assessments"

    id = Column(String(36), primary_key=True, default=generate_uuid_str)
    patient_id = Column(String(36), ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    clinic_id = Column(String(36), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    assigned_doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="SET NULL"), nullable=True)
    priority = Column(String(16), default="medium", nullable=False)
    status = Column(String(32), default="submitted", nullable=False)
    spo2 = Column(Numeric(4, 1), nullable=False)
    temperature = Column(Numeric(4, 1), nullable=True)
    respiratory_rate = Column(Integer, nullable=True)
    heart_rate = Column(Integer, nullable=True)
    cough_severity = Column(String(32), default="none", nullable=False)
    chest_pain = Column(Boolean, default=False, nullable=False)
    breathing_difficulty = Column(Boolean, default=False, nullable=False)
    rule_score = Column(Integer, default=0, nullable=False)
    is_emergency = Column(Boolean, default=False, nullable=False)
    emergency_instructions_ar = Column(Text, nullable=True)
    triggered_rules = Column(JSONB, default=list, nullable=False)
    encrypted_phi_vault = Column(JSONB, nullable=True)
    submitted_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("priority IN ('critical', 'high', 'medium', 'low')", name="chk_assessments_priority"),
        CheckConstraint("status IN ('submitted', 'under_review', 'approved', 'needs_followup', 'archived')", name="chk_assessments_status"),
        CheckConstraint("spo2 >= 50.0 AND spo2 <= 100.0", name="chk_assessments_spo2"),
        CheckConstraint("temperature IS NULL OR (temperature >= 34.0 AND temperature <= 43.0)", name="chk_assessments_temperature"),
        CheckConstraint("respiratory_rate IS NULL OR (respiratory_rate >= 8 AND respiratory_rate <= 60)", name="chk_assessments_respiratory_rate"),
        CheckConstraint("heart_rate IS NULL OR (heart_rate >= 30 AND heart_rate <= 220)", name="chk_assessments_heart_rate"),
        Index("idx_assessments_queue", "clinic_id", "status", "priority", "submitted_at"),
        Index("idx_assessments_patient_timeline", "patient_id", "submitted_at"),
    )

    # Relationships
    patient = relationship("Patient", back_populates="assessments")
    clinic = relationship("Clinic", back_populates="assessments")
    review = relationship("Review", back_populates="assessment", uselist=False, cascade="all, delete-orphan")
    report = relationship("Report", back_populates="assessment", uselist=False)

    def set_phi(self, phi_payload: Dict[str, Any], service=None):
        """Encrypts clinical notes and patient identifiers into AES-256-GCM PHI vault."""
        from .security import default_vault_service
        svc = service or default_vault_service
        self.encrypted_phi_vault = svc.encrypt_vault(phi_payload)

    def get_phi(self, service=None) -> Optional[Dict[str, Any]]:
        """Decrypts PHI vault with cryptographic tag verification."""
        if not self.encrypted_phi_vault:
            return None
        from .security import default_vault_service
        svc = service or default_vault_service
        return svc.decrypt_vault(self.encrypted_phi_vault)


# =============================================================================
# 6. REVIEW (Physician Review & Clinical Sign-off)
# =============================================================================
class Review(Base):
    __tablename__ = "reviews"

    id = Column(String(36), primary_key=True, default=generate_uuid_str)
    assessment_id = Column(String(36), ForeignKey("assessments.id", ondelete="CASCADE"), unique=True, nullable=False)
    doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=False, index=True)
    clinic_id = Column(String(36), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    primary_diagnosis_ar = Column(Text, nullable=False)
    clinical_notes = Column(Text, nullable=False)
    prescriptions = Column(JSONB, default=list, nullable=False)
    recommended_followup_days = Column(Integer, nullable=True)
    action = Column(String(32), default="approve", nullable=False)
    reviewed_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("action IN ('approve', 'request_followup', 'refer_emergency')", name="chk_reviews_action"),
        CheckConstraint("recommended_followup_days IS NULL OR (recommended_followup_days >= 1 AND recommended_followup_days <= 90)", name="chk_reviews_followup"),
        Index("idx_reviews_clinic_doctor", "clinic_id", "doctor_id"),
    )

    # Relationships
    assessment = relationship("Assessment", back_populates="review")
    doctor = relationship("Doctor", back_populates="reviews")
    report = relationship("Report", back_populates="review", uselist=False)


# =============================================================================
# 7. REPORT (Certified Medical Reports & Digital Provenance)
# =============================================================================
class Report(Base):
    __tablename__ = "reports"

    id = Column(String(36), primary_key=True, default=generate_uuid_str)
    report_reference_id = Column(String(64), unique=True, nullable=False, index=True)
    assessment_id = Column(String(36), ForeignKey("assessments.id", ondelete="RESTRICT"), unique=True, nullable=False)
    review_id = Column(String(36), ForeignKey("reviews.id", ondelete="RESTRICT"), unique=True, nullable=False)
    patient_id = Column(String(36), ForeignKey("patients.id", ondelete="RESTRICT"), nullable=False, index=True)
    doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=False, index=True)
    clinic_id = Column(String(36), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    doctor_license_snapshot = Column(String(64), nullable=False)
    doctor_name_snapshot = Column(String(255), nullable=False)
    clinic_name_snapshot = Column(String(255), nullable=False)
    digital_signature_hash = Column(String(128), nullable=False)
    qr_verification_code = Column(String(255), unique=True, nullable=False, index=True)
    is_valid = Column(Boolean, default=True, nullable=False)
    revocation_reason = Column(Text, nullable=True)
    certified_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    __table_args__ = (
        Index("idx_reports_patient_date", "patient_id", "certified_at"),
        Index("idx_reports_clinic_reference", "clinic_id", "report_reference_id"),
    )

    # Relationships
    assessment = relationship("Assessment", back_populates="report")
    review = relationship("Review", back_populates="report")
    patient = relationship("Patient", back_populates="reports")


# =============================================================================
# 8. APPOINTMENT (Clinical Scheduling & Telehealth)
# =============================================================================
class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(String(36), primary_key=True, default=generate_uuid_str)
    clinic_id = Column(String(36), ForeignKey("clinics.id", ondelete="RESTRICT"), nullable=False, index=True)
    patient_id = Column(String(36), ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = Column(String(36), ForeignKey("doctors.id", ondelete="RESTRICT"), nullable=False, index=True)
    assessment_id = Column(String(36), ForeignKey("assessments.id", ondelete="SET NULL"), nullable=True)
    scheduled_start = Column(DateTime(timezone=True), nullable=False)
    scheduled_end = Column(DateTime(timezone=True), nullable=False)
    status = Column(String(32), default="scheduled", nullable=False)
    mode = Column(String(32), default="in_person", nullable=False)
    telehealth_room_url = Column(String(512), nullable=True)
    telehealth_provider = Column(String(64), default="webrtc_e2ee", nullable=False)
    payment_status = Column(String(32), default="pending", nullable=False)
    consultation_fee_egp = Column(Numeric(10, 2), default=0.00, nullable=False)
    patient_notes = Column(Text, nullable=True)
    cancellation_reason = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("scheduled_end > scheduled_start", name="chk_appointments_time"),
        CheckConstraint("status IN ('scheduled', 'confirmed', 'completed', 'cancelled', 'no_show')", name="chk_appointments_status"),
        CheckConstraint("mode IN ('in_person', 'telehealth_video', 'home_visit')", name="chk_appointments_mode"),
        CheckConstraint("payment_status IN ('pending', 'paid', 'refunded', 'waived')", name="chk_appointments_payment"),
        Index("idx_appointments_doctor_schedule", "doctor_id", "scheduled_start"),
        Index("idx_appointments_patient_schedule", "patient_id", "scheduled_start"),
        Index("idx_appointments_clinic_date", "clinic_id", "scheduled_start"),
    )

    # Relationships
    clinic = relationship("Clinic", back_populates="appointments")
    patient = relationship("Patient", back_populates="appointments")
    doctor = relationship("Doctor", back_populates="appointments")


# =============================================================================
# 9. AUDIT_LOG (Statutory Tamper-Evident Ledger - Law 151/2020)
# =============================================================================
class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer().with_variant(BigInteger, "postgresql"), primary_key=True, autoincrement=True)
    event_uuid = Column(String(36), unique=True, default=generate_uuid_str, nullable=False)
    actor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_role = Column(String(32), nullable=True)
    clinic_id = Column(String(36), ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(64), nullable=False)
    resource_type = Column(String(64), nullable=False)
    resource_id = Column(String(128), nullable=True)
    ip_address = Column(String(45), nullable=True)
    user_agent = Column(Text, nullable=True)
    details_json = Column(JSONB, default=dict, nullable=False)
    prev_record_hash = Column(String(64), nullable=False)
    curr_record_hash = Column(String(64), nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.datetime.utcnow, nullable=False)

    __table_args__ = (
        Index("idx_audit_logs_action", "action"),
        Index("idx_audit_logs_created", "created_at"),
        Index("idx_audit_logs_chain_verification", "id", "prev_record_hash", "curr_record_hash"),
    )

    @classmethod
    def create_chained_entry(
        cls,
        session,
        clinic_id: Optional[str],
        actor_id: Optional[str],
        actor_role: Optional[str],
        action: str,
        resource_type: str,
        resource_id: str,
        details_json: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None
    ) -> "AuditLog":
        """
        Creates an immutable, cryptographically chained audit log entry for statutory compliance.
        """
        from .security import AuditLogChainService
        last_log = (
            session.query(cls)
            .filter(cls.clinic_id == clinic_id)
            .order_by(cls.id.desc())
            .first()
        )
        prev_hash = last_log.curr_record_hash if last_log else AuditLogChainService.GENESIS_HASH
        timestamp = datetime.datetime.utcnow()
        timestamp_str = timestamp.isoformat()
        curr_hash = AuditLogChainService.calculate_record_hash(
            prev_record_hash=prev_hash,
            clinic_id=clinic_id,
            action=action,
            entity_name=resource_type,
            entity_id=resource_id,
            user_id=actor_id,
            timestamp_str=timestamp_str,
            details_json=details_json or {}
        )
        entry = cls(
            clinic_id=clinic_id,
            actor_id=actor_id,
            actor_role=actor_role,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            details_json=details_json or {},
            ip_address=ip_address,
            user_agent=user_agent,
            prev_record_hash=prev_hash,
            curr_record_hash=curr_hash,
            created_at=timestamp
        )
        session.add(entry)
        return entry
