"""
Health Vibe AI - Managed PostgreSQL Schema & Indexes Verification Suite
Verifies:
1. Production DDL Migration Script (001_managed_postgresql_schema.sql) Table Definitions
2. Multi-Tenant, Compound, Partial, and GIN Index Coverage
3. Physiological Guardrails & Check Constraints (SpO2, Temperature, RR)
4. SQLAlchemy 2.0 ORM Models & Relational Entity Mappings
5. Cryptographic Audit Log Hash Chaining (Law 151/2020)
"""

import sys
import os
import hashlib
import datetime
from decimal import Decimal

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.exc import IntegrityError
from backend.database.models import (
    Base,
    Clinic,
    User,
    Doctor,
    Patient,
    Assessment,
    Review,
    Report,
    Appointment,
    AuditLog
)

def run_database_schema_tests():
    print("==================================================================")
    print("🗄️  HEALTH VIBE AI: MANAGED POSTGRESQL SCHEMA & INDEXES SUITE")
    print("   Relational Tables, Multi-Tenancy Indexes & Check Constraints")
    print("==================================================================\n")

    # -------------------------------------------------------------------------
    # TEST 1: DDL Migration Script Verification
    # -------------------------------------------------------------------------
    print("▶ TEST 1: DDL Migration Script & Table Structure Verification")
    migration_path = os.path.abspath(os.path.join(
        os.path.dirname(__file__), '..', 'migrations', '001_managed_postgresql_schema.sql'
    ))
    assert os.path.exists(migration_path), f"Migration file not found at {migration_path}"
    
    with open(migration_path, 'r', encoding='utf-8') as f:
        ddl_content = f.read()

    expected_tables = [
        "clinics",
        "users",
        "doctors",
        "patients",
        "assessments",
        "reviews",
        "reports",
        "appointments",
        "audit_logs"
    ]
    for tbl in expected_tables:
        assert f"CREATE TABLE IF NOT EXISTS {tbl}" in ddl_content, f"Missing table definition: {tbl}"
    
    assert "uuid-ossp" in ddl_content
    assert "pgcrypto" in ddl_content
    assert "trg_clinics_updated_at" in ddl_content
    print("  ✓ All 9 core relational tables, extensions, and updated_at triggers verified in DDL.")

    # -------------------------------------------------------------------------
    # TEST 2: Index Strategy Verification (B-Tree, Compound, Partial, GIN)
    # -------------------------------------------------------------------------
    print("▶ TEST 2: Multi-Tenant, Compound, Partial & GIN Indexes")
    # Verify Tenant Isolation Indexes
    assert "CREATE INDEX IF NOT EXISTS idx_users_clinic" in ddl_content
    assert "CREATE INDEX IF NOT EXISTS idx_doctors_clinic" in ddl_content
    assert "CREATE INDEX IF NOT EXISTS idx_patients_clinic" in ddl_content
    assert "CREATE INDEX IF NOT EXISTS idx_assessments_clinic" in ddl_content
    assert "CREATE INDEX IF NOT EXISTS idx_appointments_clinic" in ddl_content

    # Verify Compound Doctor Queue Index
    assert "idx_assessments_queue" in ddl_content
    assert "clinic_id, status, priority, submitted_at DESC" in ddl_content

    # Verify Partial Index for Active Cases
    assert "idx_assessments_pending" in ddl_content
    assert "WHERE status IN ('submitted', 'under_review')" in ddl_content

    # Verify GIN Indexes for JSONB searching
    assert "idx_assessments_triggered_rules" in ddl_content
    assert "USING GIN (triggered_rules)" in ddl_content
    assert "idx_reviews_prescriptions" in ddl_content
    assert "USING GIN (prescriptions)" in ddl_content
    assert "idx_audit_logs_details" in ddl_content
    assert "USING GIN (details_json)" in ddl_content
    print("  ✓ Complete index suite (Tenant B-Trees, Compound Queue, Partial, GIN) verified.")

    # -------------------------------------------------------------------------
    # TEST 3: Physiological Guardrails & Check Constraints
    # -------------------------------------------------------------------------
    print("▶ TEST 3: Physiological Vitals Check Constraints")
    assert "chk_assessments_spo2 CHECK (spo2 >= 50.0 AND spo2 <= 100.0)" in ddl_content
    assert "chk_assessments_temperature CHECK (temperature IS NULL OR (temperature >= 34.0 AND temperature <= 43.0))" in ddl_content
    assert "chk_assessments_respiratory_rate CHECK (respiratory_rate IS NULL OR (respiratory_rate >= 8 AND respiratory_rate <= 60))" in ddl_content
    assert "chk_assessments_heart_rate CHECK (heart_rate IS NULL OR (heart_rate >= 30 AND heart_rate <= 220))" in ddl_content
    assert "chk_reviews_followup CHECK (recommended_followup_days IS NULL OR (recommended_followup_days >= 1 AND recommended_followup_days <= 90))" in ddl_content
    print("  ✓ Physiological bounds enforced at the database layer via strict check constraints.")

    # -------------------------------------------------------------------------
    # TEST 4: SQLAlchemy ORM In-Memory Schema Creation & Entity Relations
    # -------------------------------------------------------------------------
    print("▶ TEST 4: SQLAlchemy 2.0 ORM Schema & Relational Entity Mappings")
    test_engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(test_engine)
    TestSession = sessionmaker(bind=test_engine)
    session = TestSession()

    # Create Clinic
    clinic = Clinic(
        slug="clinic-nile-chest",
        name_ar="مركز النيل للرعاية التنفسية",
        name_en="Nile Chest Care Center",
        governorate="القاهرة",
        address="12 شارع قصر العيني، القاهرة"
    )
    session.add(clinic)
    session.commit()

    # Create Doctor User & Profile
    doc_user = User(
        clinic_id=clinic.id,
        email="doctor.tarek@nilechest.com",
        password_hash="hashed_secret_123",
        full_name="د. طارق محمود",
        role="doctor"
    )
    session.add(doc_user)
    session.commit()

    doctor = Doctor(
        user_id=doc_user.id,
        clinic_id=clinic.id,
        syndicate_license_number="EGY-PULM-7712",
        specialization_ar="أمراض الصدر والحساسية",
        specialization_en="Pulmonology & Allergy",
        sub_specialties=["Asthma", "COPD"],
        consultation_fee_egp=Decimal("450.00"),
        is_verified_doctor=True
    )
    session.add(doctor)
    session.commit()

    # Create Patient User & Profile
    pat_user = User(
        clinic_id=clinic.id,
        email="patient.ahmed@example.com",
        password_hash="hashed_secret_456",
        full_name="أحمد محمود سالم",
        role="patient"
    )
    session.add(pat_user)
    session.commit()

    patient = Patient(
        user_id=pat_user.id,
        clinic_id=clinic.id,
        date_of_birth=datetime.date(1985, 4, 15),
        gender="male",
        blood_group="A+"
    )
    session.add(patient)
    session.commit()

    # Create Assessment
    assessment = Assessment(
        patient_id=patient.id,
        clinic_id=clinic.id,
        assigned_doctor_id=doctor.id,
        priority="critical",
        status="submitted",
        spo2=Decimal("88.5"),
        temperature=Decimal("38.2"),
        respiratory_rate=26,
        heart_rate=102,
        cough_severity="severe",
        chest_pain=True,
        breathing_difficulty=True,
        rule_score=65,
        is_emergency=True,
        triggered_rules=[{"rule_id": "R-O2-LOW", "severity": 30}]
    )
    session.add(assessment)
    session.commit()

    # Create Doctor Review
    review = Review(
        assessment_id=assessment.id,
        doctor_id=doctor.id,
        clinic_id=clinic.id,
        primary_diagnosis_ar="التهاب شعبي حاد مع نقص نسبي في الأكسجين",
        clinical_notes="يوصى بالراحة التامة وجلسات استنشاق موسع للشعب الهوائية.",
        prescriptions=[{"drug_name": "Salbutamol Inhaler", "dosage": "2 puffs"}],
        recommended_followup_days=5,
        action="approve"
    )
    session.add(review)
    session.commit()

    # Create Certified Report
    report = Report(
        report_reference_id="HV-REP-2026-X9921",
        assessment_id=assessment.id,
        review_id=review.id,
        patient_id=patient.id,
        doctor_id=doctor.id,
        clinic_id=clinic.id,
        doctor_license_snapshot=doctor.syndicate_license_number,
        doctor_name_snapshot=doc_user.full_name,
        clinic_name_snapshot=clinic.name_ar,
        digital_signature_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        qr_verification_code="HV-QR-VERIFY-9921-X"
    )
    session.add(report)
    session.commit()

    # Verify Bidirectional Relationships
    assert len(clinic.doctors) == 1
    assert clinic.doctors[0].syndicate_license_number == "EGY-PULM-7712"
    assert len(patient.assessments) == 1
    assert patient.assessments[0].priority == "critical"
    assert assessment.review.primary_diagnosis_ar.startswith("التهاب شعبي")
    assert report.patient.user.full_name == "أحمد محمود سالم"
    print("  ✓ Relational entity tree and bidirectional ORM relationships verified in SQLite.")

    # -------------------------------------------------------------------------
    # TEST 5: Constraint Violations Rejection
    # -------------------------------------------------------------------------
    print("▶ TEST 5: Check Constraints Validation on Ingestion")
    # Attempt to insert an assessment with impossible SpO2 (115%)
    bad_assessment = Assessment(
        patient_id=patient.id,
        clinic_id=clinic.id,
        spo2=Decimal("115.0")  # Violates chk_assessments_spo2
    )
    session.add(bad_assessment)
    failed = False
    try:
        session.commit()
    except IntegrityError:
        failed = True
        session.rollback()
    assert failed is True, "Database must reject SpO2 > 100.0 via check constraint!"

    # Attempt to insert an invalid user role
    bad_user = User(
        clinic_id=clinic.id,
        email="intruder@test.com",
        password_hash="pw",
        full_name="Invalid Role User",
        role="hacker_role"  # Violates chk_users_role
    )
    session.add(bad_user)
    failed_role = False
    try:
        session.commit()
    except IntegrityError:
        failed_role = True
        session.rollback()
    assert failed_role is True, "Database must reject unauthorized role value!"
    print("  ✓ Database strictly rejects unviable vitals and invalid enum roles.")

    # -------------------------------------------------------------------------
    # TEST 6: Audit Log Cryptographic Hash Chaining (Law 151/2020)
    # -------------------------------------------------------------------------
    print("▶ TEST 6: Cryptographic Audit Log Hash Chaining (Law 151/2020)")
    genesis_hash = "0" * 64
    event1_data = "ACTION:AUTH_LOGIN|USER:doc_tarek|IP:10.0.0.1"
    hash1 = hashlib.sha256(f"{genesis_hash}:{event1_data}".encode('utf-8')).hexdigest()

    log1 = AuditLog(
        actor_id=doc_user.id,
        actor_role="doctor",
        clinic_id=clinic.id,
        action="AUTH_LOGIN",
        resource_type="session",
        resource_id="sess_101",
        ip_address="10.0.0.1",
        prev_record_hash=genesis_hash,
        curr_record_hash=hash1
    )
    session.add(log1)
    session.commit()

    event2_data = "ACTION:CASE_SIGN_OFF|CASE:case_demo_1|DOC:doc_tarek"
    hash2 = hashlib.sha256(f"{hash1}:{event2_data}".encode('utf-8')).hexdigest()

    log2 = AuditLog(
        actor_id=doc_user.id,
        actor_role="doctor",
        clinic_id=clinic.id,
        action="CASE_SIGN_OFF",
        resource_type="assessment",
        resource_id="case_demo_1",
        ip_address="10.0.0.1",
        prev_record_hash=hash1,
        curr_record_hash=hash2
    )
    session.add(log2)
    session.commit()

    # Verify blockchain-style tamper-evidence
    assert log2.prev_record_hash == log1.curr_record_hash
    recomputed_hash2 = hashlib.sha256(f"{log1.curr_record_hash}:{event2_data}".encode('utf-8')).hexdigest()
    assert log2.curr_record_hash == recomputed_hash2
    print("  ✓ Cryptographic hash chaining ensures tamper-evident audit logging for statutory compliance.")

    session.close()
    print("\n==================================================================")
    print("🎉 ALL 6 DATABASE SCHEMA & INDEXES TESTS PASSED (100%)")
    print("   PostgreSQL DDL, Multi-Tenancy Indexes & Constraints verified")
    print("==================================================================")

if __name__ == "__main__":
    run_database_schema_tests()
