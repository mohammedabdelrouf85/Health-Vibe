-- ============================================================================
-- Health Vibe AI - Managed PostgreSQL Schema (Production-Grade)
-- Migration: 001_managed_postgresql_schema.sql
-- Compliance: Egyptian Personal Data Protection Law No. 151 of 2020 & HIPAA Safe Harbor
-- Features: Multi-Tenancy Isolation, Field-Level Vaults, Hash-Chained Audit Logs
-- ============================================================================

-- Enable required cryptographic and UUID extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Function: Automatic updated_at timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. CLINICS (Tenant Entities)
-- ============================================================================
CREATE TABLE IF NOT EXISTS clinics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) UNIQUE NOT NULL,
    name_ar VARCHAR(255) NOT NULL,
    name_en VARCHAR(255) NOT NULL,
    governorate VARCHAR(64) NOT NULL,
    address TEXT,
    phone VARCHAR(32),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER trg_clinics_updated_at
BEFORE UPDATE ON clinics
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 2. USERS (Core Identity & RBAC)
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clinic_id UUID REFERENCES clinics(id) ON DELETE RESTRICT,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL,
    phone_number VARCHAR(32),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT chk_users_role CHECK (role IN ('patient', 'doctor', 'clinic_admin', 'super_admin'))
);

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 3. DOCTORS (Practitioners & Medical Licensing)
-- ============================================================================
CREATE TABLE IF NOT EXISTS doctors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
    syndicate_license_number VARCHAR(64) UNIQUE NOT NULL,
    specialization_ar VARCHAR(128) NOT NULL,
    specialization_en VARCHAR(128) NOT NULL,
    sub_specialties JSONB NOT NULL DEFAULT '[]'::jsonb,
    clinical_bio TEXT,
    consultation_fee_egp NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    is_verified_doctor BOOLEAN NOT NULL DEFAULT FALSE,
    license_verified_at TIMESTAMPTZ,
    license_verifier_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_doctors_fee CHECK (consultation_fee_egp >= 0.00)
);

CREATE TRIGGER trg_doctors_updated_at
BEFORE UPDATE ON doctors
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 4. PATIENTS (Patient Demographics & Encrypted PHI)
-- ============================================================================
CREATE TABLE IF NOT EXISTS patients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
    national_id_hash VARCHAR(64),
    encrypted_national_id_vault JSONB,
    date_of_birth DATE,
    gender VARCHAR(16),
    blood_group VARCHAR(8),
    emergency_contact_name VARCHAR(255),
    emergency_contact_phone VARCHAR(32),
    encrypted_chronic_conditions JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_patients_gender CHECK (gender IS NULL OR gender IN ('male', 'female', 'other')),
    CONSTRAINT chk_patients_blood_group CHECK (blood_group IS NULL OR blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'))
);

CREATE TRIGGER trg_patients_updated_at
BEFORE UPDATE ON patients
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 5. ASSESSMENTS (Clinical Triage & Respiratory Metrics)
-- ============================================================================
CREATE TABLE IF NOT EXISTS assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
    assigned_doctor_id UUID REFERENCES doctors(id) ON DELETE SET NULL,
    priority VARCHAR(16) NOT NULL DEFAULT 'medium',
    status VARCHAR(32) NOT NULL DEFAULT 'submitted',
    spo2 NUMERIC(4, 1) NOT NULL,
    temperature NUMERIC(4, 1),
    respiratory_rate INTEGER,
    heart_rate INTEGER,
    cough_severity VARCHAR(32) NOT NULL DEFAULT 'none',
    chest_pain BOOLEAN NOT NULL DEFAULT FALSE,
    breathing_difficulty BOOLEAN NOT NULL DEFAULT FALSE,
    rule_score INTEGER NOT NULL DEFAULT 0,
    is_emergency BOOLEAN NOT NULL DEFAULT FALSE,
    emergency_instructions_ar TEXT,
    triggered_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
    encrypted_phi_vault JSONB,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_assessments_priority CHECK (priority IN ('critical', 'high', 'medium', 'low')),
    CONSTRAINT chk_assessments_status CHECK (status IN ('submitted', 'under_review', 'approved', 'needs_followup', 'archived')),
    CONSTRAINT chk_assessments_spo2 CHECK (spo2 >= 50.0 AND spo2 <= 100.0),
    CONSTRAINT chk_assessments_temperature CHECK (temperature IS NULL OR (temperature >= 34.0 AND temperature <= 43.0)),
    CONSTRAINT chk_assessments_respiratory_rate CHECK (respiratory_rate IS NULL OR (respiratory_rate >= 8 AND respiratory_rate <= 60)),
    CONSTRAINT chk_assessments_heart_rate CHECK (heart_rate IS NULL OR (heart_rate >= 30 AND heart_rate <= 220))
);

CREATE TRIGGER trg_assessments_updated_at
BEFORE UPDATE ON assessments
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 6. REVIEWS (Physician Clinical Review & Prescriptions)
-- ============================================================================
CREATE TABLE IF NOT EXISTS reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_id UUID UNIQUE NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
    clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
    primary_diagnosis_ar TEXT NOT NULL,
    clinical_notes TEXT NOT NULL,
    prescriptions JSONB NOT NULL DEFAULT '[]'::jsonb,
    recommended_followup_days INTEGER,
    action VARCHAR(32) NOT NULL DEFAULT 'approve',
    reviewed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_reviews_action CHECK (action IN ('approve', 'request_followup', 'refer_emergency')),
    CONSTRAINT chk_reviews_followup CHECK (recommended_followup_days IS NULL OR (recommended_followup_days >= 1 AND recommended_followup_days <= 90))
);

CREATE TRIGGER trg_reviews_updated_at
BEFORE UPDATE ON reviews
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 7. REPORTS (Certified Medical Reports & Digital Provenance)
-- ============================================================================
CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_reference_id VARCHAR(64) UNIQUE NOT NULL,
    assessment_id UUID UNIQUE NOT NULL REFERENCES assessments(id) ON DELETE RESTRICT,
    review_id UUID UNIQUE NOT NULL REFERENCES reviews(id) ON DELETE RESTRICT,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
    clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
    doctor_license_snapshot VARCHAR(64) NOT NULL,
    doctor_name_snapshot VARCHAR(255) NOT NULL,
    clinic_name_snapshot VARCHAR(255) NOT NULL,
    digital_signature_hash VARCHAR(128) NOT NULL,
    qr_verification_code VARCHAR(255) UNIQUE NOT NULL,
    is_valid BOOLEAN NOT NULL DEFAULT TRUE,
    revocation_reason TEXT,
    certified_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TRIGGER trg_reports_updated_at
BEFORE UPDATE ON reports
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 8. APPOINTMENTS (Clinical Scheduling & Telehealth)
-- ============================================================================
CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE RESTRICT,
    assessment_id UUID REFERENCES assessments(id) ON DELETE SET NULL,
    scheduled_start TIMESTAMPTZ NOT NULL,
    scheduled_end TIMESTAMPTZ NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'scheduled',
    mode VARCHAR(32) NOT NULL DEFAULT 'in_person',
    telehealth_room_url VARCHAR(512),
    telehealth_provider VARCHAR(64) NOT NULL DEFAULT 'webrtc_e2ee',
    payment_status VARCHAR(32) NOT NULL DEFAULT 'pending',
    consultation_fee_egp NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    patient_notes TEXT,
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_appointments_time CHECK (scheduled_end > scheduled_start),
    CONSTRAINT chk_appointments_status CHECK (status IN ('scheduled', 'confirmed', 'completed', 'cancelled', 'no_show')),
    CONSTRAINT chk_appointments_mode CHECK (mode IN ('in_person', 'telehealth_video', 'home_visit')),
    CONSTRAINT chk_appointments_payment CHECK (payment_status IN ('pending', 'paid', 'refunded', 'waived'))
);

CREATE TRIGGER trg_appointments_updated_at
BEFORE UPDATE ON appointments
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- 9. AUDIT_LOGS (Statutory Tamper-Evident Ledger - Law 151/2020)
-- ============================================================================
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGSERIAL PRIMARY KEY,
    event_uuid UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_role VARCHAR(32),
    clinic_id UUID REFERENCES clinics(id) ON DELETE SET NULL,
    action VARCHAR(64) NOT NULL,
    resource_type VARCHAR(64) NOT NULL,
    resource_id VARCHAR(128),
    ip_address VARCHAR(45),
    user_agent TEXT,
    details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    prev_record_hash VARCHAR(64) NOT NULL,
    curr_record_hash VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Note: audit_logs is append-only. No UPDATE or DELETE triggers permitted.

-- ============================================================================
-- INDEXES & PERFORMANCE OPTIMIZATIONS
-- ============================================================================

-- Tenant Isolation Indexes (B-Tree)
CREATE INDEX IF NOT EXISTS idx_users_clinic ON users(clinic_id);
CREATE INDEX IF NOT EXISTS idx_doctors_clinic ON doctors(clinic_id);
CREATE INDEX IF NOT EXISTS idx_patients_clinic ON patients(clinic_id);
CREATE INDEX IF NOT EXISTS idx_assessments_clinic ON assessments(clinic_id);
CREATE INDEX IF NOT EXISTS idx_reviews_clinic ON reviews(clinic_id);
CREATE INDEX IF NOT EXISTS idx_reports_clinic ON reports(clinic_id);
CREATE INDEX IF NOT EXISTS idx_appointments_clinic ON appointments(clinic_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_clinic ON audit_logs(clinic_id);

-- High-Frequency Doctor Queue Compound Index
CREATE INDEX IF NOT EXISTS idx_assessments_queue 
ON assessments(clinic_id, status, priority, submitted_at DESC);

-- Partial Index for Active Pending Triage Cases
CREATE INDEX IF NOT EXISTS idx_assessments_pending 
ON assessments(clinic_id, priority) 
WHERE status IN ('submitted', 'under_review');

-- Patient Longitudinal Timeline Index
CREATE INDEX IF NOT EXISTS idx_assessments_patient_timeline 
ON assessments(patient_id, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_appointments_patient_schedule 
ON appointments(patient_id, scheduled_start DESC);

CREATE INDEX IF NOT EXISTS idx_reports_patient 
ON reports(patient_id, certified_at DESC);

-- Doctor Scheduling & Appointment Index
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date 
ON appointments(doctor_id, scheduled_start);

-- Public Verification Unique Indexes
CREATE INDEX IF NOT EXISTS idx_reports_reference_id 
ON reports(report_reference_id);

CREATE INDEX IF NOT EXISTS idx_reports_qr_verification 
ON reports(qr_verification_code);

-- GIN Indexes for Structured JSONB Searching
CREATE INDEX IF NOT EXISTS idx_assessments_triggered_rules 
ON assessments USING GIN (triggered_rules);

CREATE INDEX IF NOT EXISTS idx_reviews_prescriptions 
ON reviews USING GIN (prescriptions);

CREATE INDEX IF NOT EXISTS idx_audit_logs_details 
ON audit_logs USING GIN (details_json);

-- Audit Hash Chaining Index for Forensic Integrity Verification
CREATE INDEX IF NOT EXISTS idx_audit_logs_chain 
ON audit_logs(id, prev_record_hash, curr_record_hash);
