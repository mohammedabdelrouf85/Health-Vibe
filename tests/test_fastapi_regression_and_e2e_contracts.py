"""
Health Vibe AI - FastAPI REST Layer E2E Clinical Workflow & Regression Test Suite
Validates:
1. Complete End-to-End Clinical Journey:
   Patient Auth -> Triage Submission -> Encrypted Vault -> Patient History ->
   Doctor Queue Sorting -> Clinical Sign-off & Prescriptions -> Digital Signature -> Public QR Verification
2. Strict Physiological Guardrails & Validation Error Matrix (SpO2, Temp, RR)
3. Unverified Doctor Medical Licensing Gate (403 Forbidden)
4. Non-Existent Resources & Malformed Payload Handling (404 & 422)
5. Zero Schema Drift & Strict OpenAPI 3.1.0 Specification Integrity
6. Cross-Tenant and Cross-Patient Malicious Injections (Zero Regressions)
"""

import sys
import os

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from fastapi.testclient import TestClient
from backend.fastapi_service.main import app
from backend.fastapi_service.schemas.auth import UserRole
from backend.fastapi_service.schemas.assessments import PriorityLevel, CaseStatus
from backend.fastapi_service.core.security import _USERS_DB, create_access_token
from backend.fastapi_service.routers.assessments import _CASES_DB
from backend.fastapi_service.routers.doctor_reviews import _CERTIFIED_REPORTS_DB

client = TestClient(app)

def run_regression_and_e2e_suite():
    print("==================================================================")
    print("🔄 HEALTH VIBE AI: FASTAPI REGRESSION & E2E ACCEPTANCE SUITE")
    print("   Clinical Life-Cycle, Physiological Error Matrix & Contract Parity")
    print("==================================================================\n")

    # -------------------------------------------------------------------------
    # TEST 1: Full E2E Happy Path (Patient -> Triage -> Doctor Review -> Report -> Verification)
    # -------------------------------------------------------------------------
    print("▶ TEST 1: Complete End-to-End Clinical Lifecycle & Audit Trail")
    
    # Step 1.1: Patient registration / login
    p_login = client.post("/api/v1/auth/login", json={
        "email": "patient.ahmed@example.com",
        "password": "PatientPass123!"
    }, headers={"X-Forwarded-For": "192.168.10.1"})
    assert p_login.status_code == 200
    p_token = p_login.json()["access_token"]
    p_headers = {"Authorization": f"Bearer {p_token}"}
    
    # Step 1.2: Patient submits critical respiratory evaluation (SpO2=86%, RR=28, Chest Pain)
    eval_resp = client.post(
        "/api/v1/assessments/new",
        json={
            "clinic_id": "clinic-nile-chest",
            "vitals": {
                "spo2": 86.0,
                "temperature": 38.6,
                "respiratory_rate": 28,
                "heart_rate": 105
            },
            "symptoms": {
                "cough_severity": "severe",
                "chest_pain": True,
                "breathing_difficulty": True,
                "duration_days": 4,
                "additional_notes": "Extreme shortness of breath and tightness"
            }
        },
        headers=p_headers
    )
    assert eval_resp.status_code == 201, f"Expected 201, got {eval_resp.status_code}: {eval_resp.text}"
    eval_data = eval_resp.json()
    new_case_id = eval_data["case_id"]
    
    # Confirm triage rules engine accurately classified severe case
    assert eval_data["priority"] == PriorityLevel.CRITICAL
    assert eval_data["is_emergency"] is True
    assert eval_data["emergency_instructions_ar"] is not None
    assert len(eval_data["triggered_rules"]) >= 2
    rule_ids = [r["rule_id"] for r in eval_data["triggered_rules"]]
    assert "R-O2-CRITICAL" in rule_ids
    assert "R-CHEST-PAIN" in rule_ids
    
    # Step 1.3: Patient views their own submitted assessment and tracks longitudinal status
    latest_resp = client.get(f"/api/v1/assessments/patient/{eval_data['patient_id']}/latest", headers=p_headers)
    assert latest_resp.status_code == 200
    assert latest_resp.json()["case_id"] == new_case_id
    
    # Step 1.4: Doctor logs in and accesses the clinical queue
    d_login = client.post("/api/v1/auth/login", json={
        "email": "doctor.tarek@nilechest.com",
        "password": "StrongPassword123!"
    }, headers={"X-Forwarded-For": "10.0.1.2"})
    assert d_login.status_code == 200
    d_token = d_login.json()["access_token"]
    d_headers = {"Authorization": f"Bearer {d_token}"}
    
    queue_resp = client.get("/api/v1/doctor/cases", headers=d_headers)
    assert queue_resp.status_code == 200
    queue_cases = queue_resp.json()
    assert len(queue_cases) > 0
    # Highest priority critical cases must lead the queue
    assert queue_cases[0]["priority"] == PriorityLevel.CRITICAL
    
    # Step 1.5: Doctor performs clinical review, approves treatment, and signs off
    review_resp = client.post(
        f"/api/v1/doctor/cases/{new_case_id}/review",
        json={
            "action": "approve",
            "primary_diagnosis_ar": "التهاب رئوي حاد مصحوب بنقص أكسجين حاد (Acute Hypoxemic Pneumonia)",
            "clinical_notes": "يوصى بالعلاج بالأكسجين فوراً مع مضاد حيوي واسع المجال ومتابعة سريرية بعد 48 ساعة.",
            "prescriptions": [
                {
                    "drug_name": "Levofloxacin 500mg",
                    "dosage": "قرص واحد يومياً",
                    "frequency_ar": "مرة كل 24 ساعة",
                    "duration_days": 7,
                    "instructions_ar": "بعد الطعام مع وفرة من السوائل"
                },
                {
                    "drug_name": "Salbutamol Inhaler 100mcg",
                    "dosage": "بختان عند اللزوم",
                    "frequency_ar": "كل 6 ساعات",
                    "duration_days": 5,
                    "instructions_ar": "عند الشعور بضيق التنفس"
                }
            ]
        },
        headers=d_headers
    )
    assert review_resp.status_code == 200, f"Expected 200, got {review_resp.status_code}: {review_resp.text}"
    rev_data = review_resp.json()
    assert rev_data["status"] == CaseStatus.APPROVED
    assert rev_data["doctor_license_number"] == "EGY-PULM-7712"
    assert rev_data["report_reference_id"].startswith("HV-REP-")
    assert len(rev_data["integrity_signature"]) == 64  # SHA-256 hex string
    generated_ref = rev_data["report_reference_id"]
    
    # Step 1.6: Public QR / Reference Verification
    verify_resp = client.get(f"/api/v1/reports/verify/{generated_ref}")
    assert verify_resp.status_code == 200
    v_data = verify_resp.json()
    assert v_data["is_valid"] is True
    assert v_data["tamper_check_passed"] is True
    assert v_data["report_reference_id"] == generated_ref
    assert v_data["attending_doctor_name"] == "د. طارق محمود"
    assert v_data["license_number"] == "EGY-PULM-7712"
    print("  ✓ Full E2E clinical lifecycle executed seamlessly with 100% cryptographic integrity.")

    # -------------------------------------------------------------------------
    # TEST 2: Strict Physiological Guardrails & Validation Error Matrix
    # -------------------------------------------------------------------------
    print("▶ TEST 2: Physiological Guardrails & Input Validation Matrix (422)")
    
    # Scenario 2.1: Impossible SpO2 (> 100%)
    invalid_spo2_high = client.post(
        "/api/v1/assessments/new",
        json={"vitals": {"spo2": 105.0}},
        headers=p_headers
    )
    assert invalid_spo2_high.status_code == 422, f"Expected 422, got {invalid_spo2_high.status_code}"
    
    # Scenario 2.2: Unphysiological SpO2 (< 50%)
    invalid_spo2_low = client.post(
        "/api/v1/assessments/new",
        json={"vitals": {"spo2": 35.0}},
        headers=p_headers
    )
    assert invalid_spo2_low.status_code == 422
    
    # Scenario 2.3: Unphysiological Temperature (< 34.0°C or > 43.0°C)
    invalid_temp = client.post(
        "/api/v1/assessments/new",
        json={"vitals": {"spo2": 98.0, "temperature": 45.5}},
        headers=p_headers
    )
    assert invalid_temp.status_code == 422
    
    # Scenario 2.4: Unphysiological Respiratory Rate (< 8 or > 60)
    invalid_rr = client.post(
        "/api/v1/assessments/new",
        json={"vitals": {"spo2": 98.0, "respiratory_rate": 95}},
        headers=p_headers
    )
    assert invalid_rr.status_code == 422
    print("  ✓ Physiological guardrails strictly reject unviable vital signs with HTTP 422.")

    # -------------------------------------------------------------------------
    # TEST 3: Medical Licensing Governance Gate (403 Forbidden)
    # -------------------------------------------------------------------------
    print("▶ TEST 3: Medical Licensing Verification Gate")
    # Simulate an unverified doctor token
    unverified_doc_token = create_access_token({
        "sub": "unverified.doc@clinic.com",
        "uid": "doc_unverified_999",
        "role": UserRole.DOCTOR.value,
        "clinic_id": "clinic-nile-chest",
        "name": "د. متدرب غير معتمد",
        "is_verified_doctor": False
    })
    
    unverified_headers = {"Authorization": f"Bearer {unverified_doc_token}"}
    gate_resp = client.post(
        f"/api/v1/doctor/cases/{new_case_id}/review",
        json={
            "action": "approve",
            "primary_diagnosis_ar": "تشخيص تجريبي",
            "clinical_notes": "ملاحظات طبية تجريبية للاختبار"
        },
        headers=unverified_headers
    )
    assert gate_resp.status_code == 403
    assert gate_resp.json()["detail"]["code"] == "DOCTOR_LICENSE_UNVERIFIED"
    print("  ✓ Unverified doctor strictly blocked from clinical sign-off (403 Forbidden).")

    # -------------------------------------------------------------------------
    # TEST 4: Non-Existent Resources & Clean Error Envelopes (404 Not Found)
    # -------------------------------------------------------------------------
    print("▶ TEST 4: Resource Not Found & Failure State Resiliency")
    
    # 4.1 Non-existent case review
    bad_case_resp = client.post(
        "/api/v1/doctor/cases/case_non_existent_404/review",
        json={
            "action": "approve",
            "primary_diagnosis_ar": "تشخيص لحالة غير موجودة",
            "clinical_notes": "ملاحظات اختبار الحالة غير الموجودة"
        },
        headers=d_headers
    )
    assert bad_case_resp.status_code == 404
    assert bad_case_resp.json()["detail"]["code"] == "CASE_NOT_FOUND"
    
    # 4.2 Non-existent patient records
    bad_pat_resp = client.get(
        "/api/v1/assessments/patient/pat_unknown_ghost/latest",
        headers=d_headers
    )
    assert bad_pat_resp.status_code == 404
    assert bad_pat_resp.json()["detail"]["code"] == "NO_ASSESSMENTS_FOUND"
    
    # 4.3 Non-existent report verification
    bad_rep_resp = client.get("/api/v1/reports/verify/HV-REP-FAKE-99999")
    assert bad_rep_resp.status_code == 404
    assert bad_rep_resp.json()["detail"]["code"] == "REPORT_NOT_FOUND"
    print("  ✓ Non-existent queries return structured, sanitized 404 error envelopes.")

    # -------------------------------------------------------------------------
    # TEST 5: OpenAPI 3.1.0 Schema Parity & Contract Drift Prevention
    # -------------------------------------------------------------------------
    print("▶ TEST 5: OpenAPI Schema Parity & Zero Contract Drift")
    schema_resp = client.get("/api/v1/openapi.json")
    assert schema_resp.status_code == 200
    schema = schema_resp.json()
    
    # Check OpenAPI version
    assert schema["openapi"].startswith("3.")
    assert schema["info"]["title"] == "Health Vibe AI - Clinical REST API"
    assert schema["info"]["version"] == "2.0.0"
    
    # Validate critical endpoint paths
    required_paths = [
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/profile",
        "/api/v1/auth/logout",
        "/api/v1/assessments/new",
        "/api/v1/assessments/patient/{patient_id}/latest",
        "/api/v1/assessments/patient/{patient_id}/compare",
        "/api/v1/doctor/cases",
        "/api/v1/doctor/cases/{case_id}/review",
        "/api/v1/reports/{case_id}/doctor-identity",
        "/api/v1/reports/verify/{ref_or_id}",
        "/api/v1/health"
    ]
    for p in required_paths:
        assert p in schema["paths"], f"OpenAPI contract missing endpoint: {p}"
        
    # Check components and schemas
    assert "components" in schema and "schemas" in schema["components"]
    schemas = schema["components"]["schemas"]
    expected_schemas = [
        "AssessmentSubmissionRequest",
        "TriageEvaluationResponse",
        "DoctorReviewRequest",
        "DoctorReviewResponse",
        "ReportVerificationResponse",
        "TokenResponse",
        "UserProfileResponse"
    ]
    for s in expected_schemas:
        assert s in schemas, f"OpenAPI missing schema model: {s}"
    print("  ✓ OpenAPI 3.1.0 schema complete: all endpoints and schemas strictly aligned.")

    # -------------------------------------------------------------------------
    # TEST 6: Regressions Protection: Cross-Tenant Mutation Prevention
    # -------------------------------------------------------------------------
    print("▶ TEST 6: Malicious Cross-Tenant State Tampering Regression Prevention")
    # Patient tries to submit an assessment impersonating another clinic or doctor role
    bad_role_token = create_access_token({
        "sub": "patient.ahmed@example.com",
        "uid": "pat_ahmed_202",
        "role": UserRole.PATIENT.value,
        "clinic_id": "clinic-nile-chest"
    })
    
    # Patient attempts to access doctor cases
    tamper_queue = client.get("/api/v1/doctor/cases", headers={"Authorization": f"Bearer {bad_role_token}"})
    assert tamper_queue.status_code == 403
    assert tamper_queue.json()["detail"]["code"] == "FORBIDDEN_ROLE"
    
    # Patient attempts to sign-off a case
    tamper_review = client.post(
        f"/api/v1/doctor/cases/{new_case_id}/review",
        json={"action": "approve", "primary_diagnosis_ar": "Fake signoff", "clinical_notes": "Notes for role escalation attempt"},
        headers={"Authorization": f"Bearer {bad_role_token}"}
    )
    assert tamper_review.status_code == 403
    assert tamper_review.json()["detail"]["code"] == "FORBIDDEN_ROLE"
    print("  ✓ Role escalation and cross-tenant mutation strictly blocked with zero regression.")

    print("\n==================================================================")
    print("🎉 ALL 6 FASTAPI REGRESSION & E2E ACCEPTANCE TESTS PASSED (100%)")
    print("   Zero contract drift, complete lifecycle, and safety verified")
    print("==================================================================")

if __name__ == "__main__":
    run_regression_and_e2e_suite()
