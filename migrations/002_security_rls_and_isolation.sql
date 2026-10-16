-- ============================================================================
-- Health Vibe AI - Managed PostgreSQL Security, RLS & Isolation Controls
-- Migration: 002_security_rls_and_isolation.sql
-- Compliance: Egyptian Personal Data Protection Law No. 151/2020 & HIPAA Safe Harbor
-- Features:
--   1. Row-Level Security (RLS) on all multi-tenant and PHI tables
--   2. Multi-tenant and RBAC security policies
--   3. Audit Log Immutability & Anti-Mutation Triggers
--   4. Cryptographic Hash-Chaining for Audit Logs
--   5. Least-Privilege Database Roles & Column-Level Access Control
-- ============================================================================

-- Ensure pgcrypto extension is active for hashing
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. SESSION CONTEXT HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION current_clinic_id() 
RETURNS UUID AS $$
BEGIN
    RETURN NULLIF(current_setting('app.current_clinic_id', true), '')::UUID;
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION current_user_id() 
RETURNS UUID AS $$
BEGIN
    RETURN NULLIF(current_setting('app.current_user_id', true), '')::UUID;
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION current_user_role() 
RETURNS VARCHAR AS $$
BEGIN
    RETURN NULLIF(current_setting('app.current_user_role', true), '');
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION is_super_admin() 
RETURNS BOOLEAN AS $$
BEGIN
    RETURN current_user_role() = 'super_admin';
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================================
-- 2. ENABLE ROW LEVEL SECURITY (RLS) ON ALL CORE TABLES
-- ============================================================================

ALTER TABLE clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. MULTI-TENANT & RBAC POLICIES
-- ============================================================================

-- ---- CLINICS POLICIES ----
DROP POLICY IF EXISTS p_clinics_tenant_isolation ON clinics;
CREATE POLICY p_clinics_tenant_isolation ON clinics
    FOR ALL
    USING (
        is_super_admin() OR id = current_clinic_id()
    );

-- ---- USERS POLICIES ----
DROP POLICY IF EXISTS p_users_tenant_isolation ON users;
CREATE POLICY p_users_tenant_isolation ON users
    FOR ALL
    USING (
        is_super_admin() 
        OR (clinic_id = current_clinic_id() AND current_user_role() IN ('clinic_admin', 'doctor'))
        OR id = current_user_id()
    );

-- ---- DOCTORS POLICIES ----
DROP POLICY IF EXISTS p_doctors_tenant_isolation ON doctors;
CREATE POLICY p_doctors_tenant_isolation ON doctors
    FOR ALL
    USING (
        is_super_admin()
        OR clinic_id = current_clinic_id()
        OR user_id = current_user_id()
    );

-- ---- PATIENTS POLICIES ----
DROP POLICY IF EXISTS p_patients_tenant_isolation ON patients;
CREATE POLICY p_patients_tenant_isolation ON patients
    FOR ALL
    USING (
        is_super_admin()
        OR (clinic_id = current_clinic_id() AND current_user_role() IN ('clinic_admin', 'doctor'))
        OR user_id = current_user_id()
    );

-- ---- ASSESSMENTS POLICIES (Clinical Triage & PHI) ----
DROP POLICY IF EXISTS p_assessments_tenant_isolation ON assessments;
CREATE POLICY p_assessments_tenant_isolation ON assessments
    FOR ALL
    USING (
        is_super_admin()
        OR (
            clinic_id = current_clinic_id() 
            AND current_user_role() IN ('clinic_admin', 'doctor')
        )
        OR (
            current_user_role() = 'patient' 
            AND patient_id IN (SELECT id FROM patients WHERE user_id = current_user_id())
        )
    );

-- ---- REVIEWS POLICIES (Physician Sign-Off) ----
DROP POLICY IF EXISTS p_reviews_tenant_isolation ON reviews;
CREATE POLICY p_reviews_tenant_isolation ON reviews
    FOR ALL
    USING (
        is_super_admin()
        OR (
            clinic_id = current_clinic_id() 
            AND current_user_role() IN ('clinic_admin', 'doctor')
        )
        OR (
            current_user_role() = 'patient'
            AND assessment_id IN (
                SELECT a.id FROM assessments a
                JOIN patients p ON a.patient_id = p.id
                WHERE p.user_id = current_user_id()
            )
        )
    );

-- ---- REPORTS POLICIES (Certified Medical Documents) ----
DROP POLICY IF EXISTS p_reports_tenant_isolation ON reports;
CREATE POLICY p_reports_tenant_isolation ON reports
    FOR ALL
    USING (
        is_super_admin()
        OR (
            clinic_id = current_clinic_id()
            AND current_user_role() IN ('clinic_admin', 'doctor')
        )
        OR (
            current_user_role() = 'patient'
            AND patient_id IN (SELECT id FROM patients WHERE user_id = current_user_id())
        )
        -- Allow public or external verification via QR reference code without auth context
        OR current_setting('app.is_public_verification', true) = 'true'
    );

-- ---- APPOINTMENTS POLICIES ----
DROP POLICY IF EXISTS p_appointments_tenant_isolation ON appointments;
CREATE POLICY p_appointments_tenant_isolation ON appointments
    FOR ALL
    USING (
        is_super_admin()
        OR (
            clinic_id = current_clinic_id()
            AND current_user_role() IN ('clinic_admin', 'doctor')
        )
        OR (
            current_user_role() = 'patient'
            AND patient_id IN (SELECT id FROM patients WHERE user_id = current_user_id())
        )
    );

-- ---- AUDIT LOGS POLICIES ----
DROP POLICY IF EXISTS p_audit_logs_select ON audit_logs;
CREATE POLICY p_audit_logs_select ON audit_logs
    FOR SELECT
    USING (
        is_super_admin() 
        OR (clinic_id = current_clinic_id() AND current_user_role() IN ('clinic_admin'))
    );

DROP POLICY IF EXISTS p_audit_logs_insert ON audit_logs;
CREATE POLICY p_audit_logs_insert ON audit_logs
    FOR INSERT
    WITH CHECK (
        is_super_admin() OR clinic_id = current_clinic_id() OR clinic_id IS NULL
    );

DROP POLICY IF EXISTS p_audit_logs_prevent_update ON audit_logs;
CREATE POLICY p_audit_logs_prevent_update ON audit_logs
    FOR UPDATE
    USING (false);

DROP POLICY IF EXISTS p_audit_logs_prevent_delete ON audit_logs;
CREATE POLICY p_audit_logs_prevent_delete ON audit_logs
    FOR DELETE
    USING (false);

-- ============================================================================
-- 4. AUDIT LOGS IMMUTABILITY & ANTI-MUTATION TRIGGER (LAW 151/2020)
-- ============================================================================

CREATE OR REPLACE FUNCTION trg_prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'SECURITY VIOLATION: Audit logs in Health Vibe AI are immutable. UPDATE or DELETE operations are strictly prohibited under Egyptian Personal Data Protection Law No. 151/2020 Article 12.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW
EXECUTE FUNCTION trg_prevent_audit_log_mutation();

-- ============================================================================
-- 5. CRYPTOGRAPHIC HASH CHAINING TRIGGER (AUDIT LEDGER)
-- ============================================================================

CREATE OR REPLACE FUNCTION trg_generate_audit_log_hash()
RETURNS TRIGGER AS $$
DECLARE
    last_hash VARCHAR(64);
BEGIN
    -- Query the previous record hash in this clinic ledger
    SELECT curr_record_hash INTO last_hash
    FROM audit_logs
    WHERE clinic_id = NEW.clinic_id
    ORDER BY id DESC
    LIMIT 1;

    -- If no previous record exists, use genesis seed
    IF last_hash IS NULL THEN
        NEW.prev_record_hash := 'GENESIS_RECORD_000000000000000000000000000000000000000000000000';
    ELSE
        NEW.prev_record_hash := last_hash;
    END IF;

    -- Compute SHA-256 hash chaining current record content
    NEW.curr_record_hash := encode(digest(
        NEW.prev_record_hash ||
        COALESCE(NEW.clinic_id::text, 'GLOBAL_TENANT') ||
        NEW.action ||
        NEW.entity_name ||
        NEW.entity_id::text ||
        COALESCE(NEW.user_id::text, 'SYSTEM_OR_ANONYMOUS') ||
        NEW.timestamp::text ||
        COALESCE(NEW.details_json::text, '{}'),
        'sha256'
    ), 'hex');

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_chaining ON audit_logs;
CREATE TRIGGER trg_audit_logs_chaining
BEFORE INSERT ON audit_logs
FOR EACH ROW
EXECUTE FUNCTION trg_generate_audit_log_hash();

-- ============================================================================
-- 6. DATABASE ROLES & LEAST PRIVILEGE SEPARATION
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'healthvibe_app_role') THEN
        CREATE ROLE healthvibe_app_role;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'healthvibe_analytics_role') THEN
        CREATE ROLE healthvibe_analytics_role;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'healthvibe_auditor_role') THEN
        CREATE ROLE healthvibe_auditor_role;
    END IF;
END
$$;

-- Operational Application Role Privileges
GRANT SELECT, INSERT, UPDATE, DELETE ON clinics, users, doctors, patients, assessments, reviews, reports, appointments TO healthvibe_app_role;
GRANT SELECT, INSERT ON audit_logs TO healthvibe_app_role;

-- Analytics Role: De-identified reporting (Revoke direct access to encrypted PHI vaults)
GRANT SELECT ON clinics, assessments, reviews, reports, appointments TO healthvibe_analytics_role;
REVOKE SELECT (encrypted_national_id_vault) ON patients FROM healthvibe_analytics_role;
REVOKE SELECT (phi_vault) ON assessments FROM healthvibe_analytics_role;

-- Auditor Role: Read-only access to audit logs and reports for forensic review
GRANT SELECT ON audit_logs, reports, clinics TO healthvibe_auditor_role;
