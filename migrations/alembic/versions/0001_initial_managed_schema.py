"""Initial managed relational schema for Health Vibe AI

Revision ID: 0001_initial_schema
Revises: None
Create Date: 2026-10-17 22:30:00

Creates the 9 core clinical tables:
1. clinics
2. users
3. doctors
4. patients
5. assessments
6. reviews
7. reports
8. appointments
9. audit_logs

Compliance: Egyptian Personal Data Protection Law 151/2020 & HIPAA Safe Harbor.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = '0001_initial_schema'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. CLINICS
    op.create_table(
        'clinics',
        sa.Column('id', sa.String(length=36), primary_key=True),
        sa.Column('slug', sa.String(length=64), unique=True, nullable=False),
        sa.Column('name_ar', sa.String(length=255), nullable=False),
        sa.Column('name_en', sa.String(length=255), nullable=False),
        sa.Column('governorate', sa.String(length=64), nullable=False),
        sa.Column('address', sa.Text(), nullable=True),
        sa.Column('phone', sa.String(length=32), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default='1', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False)
    )
    op.create_index('idx_clinics_slug', 'clinics', ['slug'], unique=True)
    op.create_index('idx_clinics_governorate', 'clinics', ['governorate'])

    # 2. USERS
    op.create_table(
        'users',
        sa.Column('id', sa.String(length=36), primary_key=True),
        sa.Column('clinic_id', sa.String(length=36), sa.ForeignKey('clinics.id', ondelete='RESTRICT'), nullable=True),
        sa.Column('email', sa.String(length=255), unique=True, nullable=False),
        sa.Column('password_hash', sa.String(length=255), nullable=False),
        sa.Column('full_name', sa.String(length=255), nullable=False),
        sa.Column('role', sa.String(length=32), nullable=False),
        sa.Column('phone_number', sa.String(length=32), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default='1', nullable=False),
        sa.Column('email_verified', sa.Boolean(), server_default='0', nullable=False),
        sa.Column('mfa_enabled', sa.Boolean(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("role IN ('patient', 'doctor', 'clinic_admin', 'super_admin')", name='chk_users_role')
    )
    op.create_index('idx_users_email', 'users', ['email'], unique=True)
    op.create_index('idx_users_clinic_id', 'users', ['clinic_id'])
    op.create_index('idx_users_role', 'users', ['role'])

    # 3. DOCTORS
    op.create_table(
        'doctors',
        sa.Column('id', sa.String(length=36), primary_key=True),
        sa.Column('user_id', sa.String(length=36), sa.ForeignKey('users.id', ondelete='CASCADE'), unique=True, nullable=False),
        sa.Column('clinic_id', sa.String(length=36), sa.ForeignKey('clinics.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('syndicate_license_number', sa.String(length=64), unique=True, nullable=False),
        sa.Column('syndicate_id', sa.String(length=64), unique=True, nullable=True),
        sa.Column('specialization_ar', sa.String(length=128), server_default='أمراض الصدر والجهاز التنفسي', nullable=False),
        sa.Column('specialization_en', sa.String(length=128), server_default='Pulmonology & Respiratory Medicine', nullable=False),
        sa.Column('specialty', sa.String(length=128), server_default='Pulmonology', nullable=False),
        sa.Column('sub_specialties', sa.JSON(), server_default='[]', nullable=False),
        sa.Column('clinical_bio', sa.Text(), nullable=True),
        sa.Column('license_number', sa.String(length=64), nullable=True),
        sa.Column('consultation_fee_egp', sa.Numeric(precision=10, scale=2), server_default='0.00', nullable=False),
        sa.Column('consultation_fee', sa.Numeric(precision=10, scale=2), server_default='0.00', nullable=False),
        sa.Column('is_verified_doctor', sa.Boolean(), server_default='0', nullable=False),
        sa.Column('license_verified_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('license_verifier_notes', sa.Text(), nullable=True),
        sa.Column('is_available', sa.Boolean(), server_default='1', nullable=False),
        sa.Column('is_verified', sa.Boolean(), server_default='0', nullable=False),
        sa.Column('max_daily_patients', sa.Integer(), server_default='30', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.CheckConstraint("consultation_fee_egp >= 0.00", name='chk_doctors_fee')
    )
    op.create_index('idx_doctors_user_id', 'doctors', ['user_id'], unique=True)
    op.create_index('idx_doctors_clinic_id', 'doctors', ['clinic_id'])
    op.create_index('idx_doctors_syndicate_id', 'doctors', ['syndicate_id'], unique=True)
    op.create_index('idx_doctors_specialty', 'doctors', ['specialty'])

    # 4. PATIENTS
    op.create_table(
        'patients',
        sa.Column('id', sa.String(length=36), primary_key=True),
        sa.Column('user_id', sa.String(length=36), sa.ForeignKey('users.id', ondelete='SET NULL'), unique=True, nullable=True),
        sa.Column('clinic_id', sa.String(length=36), sa.ForeignKey('clinics.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('mrn', sa.String(length=32), unique=True, nullable=True),
        sa.Column('encrypted_national_id', sa.Text(), nullable=True),
        sa.Column('encrypted_national_id_vault', sa.JSON(), nullable=True),
        sa.Column('date_of_birth', sa.Date(), nullable=True),
        sa.Column('gender', sa.String(length=16), nullable=True),
        sa.Column('blood_group', sa.String(length=8), nullable=True),
        sa.Column('emergency_contact_name', sa.String(length=255), nullable=True),
        sa.Column('emergency_contact_phone', sa.String(length=32), nullable=True),
        sa.Column('encrypted_chronic_conditions', sa.JSON(), nullable=True),
        sa.Column('medical_history_vault', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.CheckConstraint("gender IS NULL OR gender IN ('male', 'female', 'other')", name='chk_patients_gender'),
        sa.CheckConstraint("blood_group IS NULL OR blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')", name='chk_patients_blood_group')
    )
    op.create_index('idx_patients_clinic_id', 'patients', ['clinic_id'])
    op.create_index('idx_patients_gender', 'patients', ['gender'])

    # 5. ASSESSMENTS
    op.create_table(
        'assessments',
        sa.Column('id', sa.String(length=36), primary_key=True),
        sa.Column('clinic_id', sa.String(length=36), sa.ForeignKey('clinics.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('patient_id', sa.String(length=36), sa.ForeignKey('patients.id', ondelete='CASCADE'), nullable=False),
        sa.Column('assigned_doctor_id', sa.String(length=36), sa.ForeignKey('doctors.id', ondelete='SET NULL'), nullable=True),
        sa.Column('priority', sa.String(length=16), server_default='medium', nullable=False),
        sa.Column('status', sa.String(length=32), server_default='submitted', nullable=False),
        sa.Column('triage_level', sa.String(length=32), server_default='routine', nullable=False),
        sa.Column('urgency_score', sa.Integer(), server_default='0', nullable=False),
        sa.Column('chief_complaint', sa.Text(), server_default='', nullable=False),
        sa.Column('symptoms_payload', sa.Text(), nullable=True),
        sa.Column('spo2', sa.Numeric(precision=4, scale=1), server_default='98.0', nullable=False),
        sa.Column('temperature', sa.Numeric(precision=4, scale=1), nullable=True),
        sa.Column('temperature_c', sa.Numeric(precision=4, scale=1), nullable=True),
        sa.Column('respiratory_rate', sa.Integer(), nullable=True),
        sa.Column('heart_rate', sa.Integer(), nullable=True),
        sa.Column('blood_pressure_systolic', sa.Integer(), nullable=True),
        sa.Column('blood_pressure_diastolic', sa.Integer(), nullable=True),
        sa.Column('cough_severity', sa.String(length=32), server_default='none', nullable=False),
        sa.Column('chest_pain', sa.Boolean(), server_default='0', nullable=False),
        sa.Column('breathing_difficulty', sa.Boolean(), server_default='0', nullable=False),
        sa.Column('rule_score', sa.Integer(), server_default='0', nullable=False),
        sa.Column('is_emergency', sa.Boolean(), server_default='0', nullable=False),
        sa.Column('emergency_instructions_ar', sa.Text(), nullable=True),
        sa.Column('triggered_rules', sa.JSON(), server_default='[]', nullable=False),
        sa.Column('encrypted_phi_vault', sa.JSON(), nullable=True),
        sa.Column('ai_model_version', sa.String(length=32), server_default='v2.4-egypt', nullable=False),
        sa.Column('ai_differential_dx', sa.Text(), nullable=True),
        sa.Column('submitted_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.CheckConstraint("priority IN ('critical', 'high', 'medium', 'low')", name='chk_assessments_priority'),
        sa.CheckConstraint("status IN ('submitted', 'under_review', 'approved', 'needs_followup', 'archived', 'draft', 'pending_review', 'reviewed', 'escalated', 'closed')", name='chk_assessments_status'),
        sa.CheckConstraint("spo2 >= 50.0 AND spo2 <= 100.0", name='chk_assessments_spo2'),
        sa.CheckConstraint("temperature IS NULL OR (temperature >= 34.0 AND temperature <= 43.0)", name='chk_assessments_temperature'),
        sa.CheckConstraint("temperature_c IS NULL OR (temperature_c >= 34.0 AND temperature_c <= 43.0)", name='chk_assessments_temp'),
        sa.CheckConstraint("respiratory_rate IS NULL OR (respiratory_rate >= 8 AND respiratory_rate <= 60)", name='chk_assessments_respiratory_rate'),
        sa.CheckConstraint("heart_rate IS NULL OR (heart_rate >= 30 AND heart_rate <= 220)", name='chk_assessments_heart_rate')
    )
    op.create_index('idx_assessments_clinic_id', 'assessments', ['clinic_id'])
    op.create_index('idx_assessments_patient_id', 'assessments', ['patient_id'])
    op.create_index('idx_assessments_status', 'assessments', ['status'])
    op.create_index('idx_assessments_queue', 'assessments', ['clinic_id', 'status', 'priority', 'submitted_at'])

    # 6. REVIEWS
    op.create_table(
        'reviews',
        sa.Column('id', sa.String(length=36), primary_key=True),
        sa.Column('assessment_id', sa.String(length=36), sa.ForeignKey('assessments.id', ondelete='CASCADE'), unique=True, nullable=False),
        sa.Column('doctor_id', sa.String(length=36), sa.ForeignKey('doctors.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('clinic_id', sa.String(length=36), sa.ForeignKey('clinics.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('primary_diagnosis_ar', sa.Text(), server_default='', nullable=False),
        sa.Column('confirmed_diagnosis', sa.Text(), server_default='', nullable=False),
        sa.Column('clinical_notes', sa.Text(), server_default='', nullable=False),
        sa.Column('management_plan', sa.Text(), nullable=True),
        sa.Column('prescriptions', sa.JSON(), server_default='[]', nullable=False),
        sa.Column('recommended_followup_days', sa.Integer(), nullable=True),
        sa.Column('action', sa.String(length=32), server_default='approve', nullable=False),
        sa.Column('status', sa.String(length=32), server_default='approved', nullable=False),
        sa.Column('reviewed_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.CheckConstraint("action IN ('approve', 'request_followup', 'refer_emergency')", name='chk_reviews_action'),
        sa.CheckConstraint("recommended_followup_days IS NULL OR (recommended_followup_days >= 1 AND recommended_followup_days <= 90)", name='chk_reviews_followup')
    )
    op.create_index('idx_reviews_assessment_id', 'reviews', ['assessment_id'], unique=True)
    op.create_index('idx_reviews_doctor_id', 'reviews', ['doctor_id'])
    op.create_index('idx_reviews_clinic_id', 'reviews', ['clinic_id'])

    # 7. REPORTS
    op.create_table(
        'reports',
        sa.Column('id', sa.String(length=36), primary_key=True),
        sa.Column('report_reference_id', sa.String(length=64), unique=True, nullable=False),
        sa.Column('reference_id', sa.String(length=64), unique=True, nullable=True),
        sa.Column('assessment_id', sa.String(length=36), sa.ForeignKey('assessments.id', ondelete='RESTRICT'), unique=True, nullable=False),
        sa.Column('review_id', sa.String(length=36), sa.ForeignKey('reviews.id', ondelete='RESTRICT'), unique=True, nullable=False),
        sa.Column('patient_id', sa.String(length=36), sa.ForeignKey('patients.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('doctor_id', sa.String(length=36), sa.ForeignKey('doctors.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('clinic_id', sa.String(length=36), sa.ForeignKey('clinics.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('doctor_license_snapshot', sa.String(length=64), server_default='', nullable=False),
        sa.Column('doctor_name_snapshot', sa.String(length=255), server_default='', nullable=False),
        sa.Column('clinic_name_snapshot', sa.String(length=255), server_default='', nullable=False),
        sa.Column('digital_signature_hash', sa.String(length=128), server_default='', nullable=False),
        sa.Column('qr_verification_code', sa.String(length=255), unique=True, nullable=False),
        sa.Column('qr_code_verification_url', sa.Text(), nullable=True),
        sa.Column('pdf_storage_uri', sa.Text(), nullable=True),
        sa.Column('content_hash', sa.String(length=64), nullable=True),
        sa.Column('is_valid', sa.Boolean(), server_default='1', nullable=False),
        sa.Column('is_amended', sa.Boolean(), server_default='0', nullable=False),
        sa.Column('revocation_reason', sa.Text(), nullable=True),
        sa.Column('original_report_id', sa.String(length=36), nullable=True),
        sa.Column('certified_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False)
    )
    op.create_index('idx_reports_reference_id', 'reports', ['report_reference_id'], unique=True)
    op.create_index('idx_reports_clinic_id', 'reports', ['clinic_id'])

    # 8. APPOINTMENTS
    op.create_table(
        'appointments',
        sa.Column('id', sa.String(length=36), primary_key=True),
        sa.Column('clinic_id', sa.String(length=36), sa.ForeignKey('clinics.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('doctor_id', sa.String(length=36), sa.ForeignKey('doctors.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('patient_id', sa.String(length=36), sa.ForeignKey('patients.id', ondelete='CASCADE'), nullable=False),
        sa.Column('assessment_id', sa.String(length=36), sa.ForeignKey('assessments.id', ondelete='SET NULL'), nullable=True),
        sa.Column('scheduled_start', sa.DateTime(timezone=True), nullable=False),
        sa.Column('scheduled_end', sa.DateTime(timezone=True), nullable=False),
        sa.Column('status', sa.String(length=32), server_default='scheduled', nullable=False),
        sa.Column('mode', sa.String(length=32), server_default='in_person', nullable=False),
        sa.Column('telehealth_room_url', sa.String(length=512), nullable=True),
        sa.Column('telehealth_provider', sa.String(length=64), server_default='webrtc_e2ee', nullable=False),
        sa.Column('payment_status', sa.String(length=32), server_default='pending', nullable=False),
        sa.Column('consultation_fee_egp', sa.Numeric(precision=10, scale=2), server_default='0.00', nullable=False),
        sa.Column('booking_channel', sa.String(length=32), server_default='web', nullable=False),
        sa.Column('patient_notes', sa.Text(), nullable=True),
        sa.Column('cancellation_reason', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.CheckConstraint("scheduled_end > scheduled_start", name='chk_appointments_time'),
        sa.CheckConstraint(
            "status IN ('scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show')",
            name='chk_appointments_status'
        ),
        sa.CheckConstraint("mode IN ('in_person', 'telehealth_video', 'home_visit')", name='chk_appointments_mode'),
        sa.CheckConstraint("payment_status IN ('pending', 'paid', 'refunded', 'waived')", name='chk_appointments_payment')
    )
    op.create_index('idx_appointments_clinic_doctor_time', 'appointments', ['clinic_id', 'doctor_id', 'scheduled_start'])
    op.create_index('idx_appointments_patient_id', 'appointments', ['patient_id'])
    op.create_index('idx_appointments_status', 'appointments', ['status'])

    # 9. AUDIT LOGS (Law 151/2020 Cryptographic Ledger)
    op.create_table(
        'audit_logs',
        sa.Column('id', sa.BigInteger().with_variant(sa.Integer(), "sqlite"), primary_key=True, autoincrement=True),
        sa.Column('event_uuid', sa.String(length=36), nullable=True),
        sa.Column('clinic_id', sa.String(length=36), nullable=True),
        sa.Column('actor_id', sa.String(length=36), nullable=True),
        sa.Column('actor_role', sa.String(length=32), nullable=True),
        sa.Column('user_id', sa.String(length=36), nullable=True),
        sa.Column('action', sa.String(length=64), nullable=False),
        sa.Column('resource_type', sa.String(length=64), nullable=True),
        sa.Column('entity_type', sa.String(length=64), nullable=True),
        sa.Column('resource_id', sa.String(length=128), nullable=True),
        sa.Column('entity_id', sa.String(length=128), nullable=True),
        sa.Column('ip_address', sa.String(length=45), nullable=True),
        sa.Column('user_agent', sa.Text(), nullable=True),
        sa.Column('details_json', sa.JSON(), nullable=True),
        sa.Column('encrypted_diff', sa.Text(), nullable=True),
        sa.Column('previous_hash', sa.String(length=64), nullable=True),
        sa.Column('prev_record_hash', sa.String(length=64), nullable=True),
        sa.Column('current_hash', sa.String(length=64), nullable=True),
        sa.Column('curr_record_hash', sa.String(length=64), nullable=True),
        sa.Column('timestamp', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False)
    )
    op.create_index('idx_audit_logs_clinic_timestamp', 'audit_logs', ['clinic_id', 'created_at'])
    op.create_index('idx_audit_logs_action', 'audit_logs', ['action'])


def downgrade() -> None:
    # Drop in reverse foreign key order
    op.drop_table('audit_logs')
    op.drop_table('appointments')
    op.drop_table('reports')
    op.drop_table('reviews')
    op.drop_table('assessments')
    op.drop_table('patients')
    op.drop_table('doctors')
    op.drop_table('users')
    op.drop_table('clinics')
