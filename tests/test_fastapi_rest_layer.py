"""
Health Vibe AI - FastAPI REST Layer Test Suite
Comprehensive testing for OpenAPI contracts, Authentication, Triage, Doctor Workspace, and Verification.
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

client = TestClient(app)

def run_all_tests():
    print("==================================================================")
    print("⚡ HEALTH VIBE AI: FASTAPI REST LAYER ACCEPTANCE SUITE")
    print("   OpenAPI Contracts, JWT Auth, Triage, Doctor Review & Verification")
    print("==================================================================\n")
    
    # -------------------------------------------------------------------------
    # TEST 1: Health Check & Documentation Endpoints
    # -------------------------------------------------------------------------
    print("▶ TEST 1: Health Check & Swagger/OpenAPI Availability")
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200, f"Expected 200, got {resp.status_code}"
    data = resp.json()
    assert data["status"] == "healthy"
    assert data["version"] == "2.0.0"
    assert data["documentation_urls"]["swagger_ui"] == "/docs"
    
    # Verify OpenAPI JSON spec route
    openapi_resp = client.get("/api/v1/openapi.json")
    assert openapi_resp.status_code == 200
    schema = openapi_resp.json()
    assert "paths" in schema
    assert "/api/v1/auth/login" in schema["paths"]
    assert "/api/v1/assessments/new" in schema["paths"]
    assert "/api/v1/doctor/cases/{case_id}/review" in schema["paths"]
    assert "/api/v1/reports/verify/{ref_or_id}" in schema["paths"]
    print("  ✓ System health check passed and OpenAPI schema correctly exposes all clinical endpoints.")
    
    # -------------------------------------------------------------------------
    # TEST 2: Authentication Lifecycle (Login, Profile, Logout)
    # -------------------------------------------------------------------------
    print("\n▶ TEST 2: Authentication Lifecycle & JWT Token Minting")
    # 1. Successful doctor login
    login_resp = client.post("/api/v1/auth/login", json={
        "email": "doctor.tarek@nilechest.com",
        "password": "StrongPassword123!"
    })
    assert login_resp.status_code == 200, f"Login failed: {login_resp.text}"
    auth_data = login_resp.json()
    assert "access_token" in auth_data
    assert auth_data["user"]["role"] == "doctor"
    doctor_token = auth_data["access_token"]
    
    # 2. Authenticated profile call
    profile_resp = client.get("/api/v1/auth/profile", headers={"Authorization": f"Bearer {doctor_token}"})
    assert profile_resp.status_code == 200
    assert profile_resp.json()["email"] == "doctor.tarek@nilechest.com"
    
    # 3. Invalid credentials rejection
    bad_login = client.post("/api/v1/auth/login", json={
        "email": "doctor.tarek@nilechest.com",
        "password": "WrongPassword!"
    })
    assert bad_login.status_code == 401
    
    # 4. Unauthenticated call rejection
    unauth = client.get("/api/v1/auth/profile")
    assert unauth.status_code == 401
    print("  ✓ JWT token generation, bearer authentication, and 401 rejection verified.")
    
    # Login as patient
    patient_login = client.post("/api/v1/auth/login", json={
        "email": "patient.ahmed@example.com",
        "password": "PatientPass123!"
    })
    assert patient_login.status_code == 200
    patient_token = patient_login.json()["access_token"]
    
    # -------------------------------------------------------------------------
    # TEST 3: Clinical Assessment & Rule Engine Triage
    # -------------------------------------------------------------------------
    print("\n▶ TEST 3: Clinical Assessment Submission & Rule Engine Triage")
    # 1. Normal assessment submission
    normal_sub = client.post(
        "/api/v1/assessments/new",
        headers={"Authorization": f"Bearer {patient_token}"},
        json={
            "vitals": {"spo2": 96.0, "temperature": 37.0, "respiratory_rate": 16},
            "symptoms": {"cough_severity": "mild", "chest_pain": False}
        }
    )
    assert normal_sub.status_code == 201, f"Expected 201, got {normal_sub.text}"
    normal_data = normal_sub.json()
    assert normal_data["priority"] == "low"
    assert normal_data["is_emergency"] is False
    created_case_id = normal_data["case_id"]
    
    # 2. Critical red flag assessment (SpO2 < 88%)
    critical_sub = client.post(
        "/api/v1/assessments/new",
        headers={"Authorization": f"Bearer {patient_token}"},
        json={
            "vitals": {"spo2": 84.0, "temperature": 38.5, "respiratory_rate": 28},
            "symptoms": {"cough_severity": "severe", "chest_pain": True}
        }
    )
    assert critical_sub.status_code == 201
    critical_data = critical_sub.json()
    assert critical_data["priority"] == "critical"
    assert critical_data["is_emergency"] is True
    assert "تحذير سريري حرج" in critical_data["emergency_instructions_ar"]
    assert len(critical_data["triggered_rules"]) >= 2
    
    # 3. Physiological bounds validation error (SpO2 > 100%)
    invalid_sub = client.post(
        "/api/v1/assessments/new",
        headers={"Authorization": f"Bearer {patient_token}"},
        json={"vitals": {"spo2": 115.0}}
    )
    assert invalid_sub.status_code == 422, "Out of bounds SpO2 must trigger 422 Unprocessable Entity"
    print("  ✓ Clinical rules engine stratifies priority accurately and enforces physiological guardrails.")
    
    # -------------------------------------------------------------------------
    # TEST 4: Doctor Queue & RBAC Permission Gate
    # -------------------------------------------------------------------------
    print("\n▶ TEST 4: Doctor Clinical Queue & RBAC Role Enforcement")
    # 1. Doctor retrieves clinic cases
    doc_cases = client.get("/api/v1/doctor/cases", headers={"Authorization": f"Bearer {doctor_token}"})
    assert doc_cases.status_code == 200
    cases_list = doc_cases.json()
    assert len(cases_list) >= 1
    # Verify critical case is prioritized at the top of the queue
    assert cases_list[0]["priority"] == "critical"
    
    # 2. Patient attempting to access doctor queue is blocked with 403
    patient_blocked = client.get("/api/v1/doctor/cases", headers={"Authorization": f"Bearer {patient_token}"})
    assert patient_blocked.status_code == 403, "Patients must be blocked from doctor queue"
    assert patient_blocked.json()["detail"]["code"] == "FORBIDDEN_ROLE"
    print("  ✓ Zero-Trust RBAC strictly prevents patients from accessing doctor clinical workspace.")
    
    # -------------------------------------------------------------------------
    # TEST 5: Doctor Review & Certified Sign-off
    # -------------------------------------------------------------------------
    print("\n▶ TEST 5: Doctor Clinical Review & Digital Certification")
    review_resp = client.post(
        f"/api/v1/doctor/cases/{created_case_id}/review",
        headers={"Authorization": f"Bearer {doctor_token}"},
        json={
            "primary_diagnosis_ar": "التهاب شعبي حاد مع استقرار العلامات الحيوية",
            "clinical_notes": "تم فحص المريض والتأكد من انتظام أصوات الرئتين وعدم وجود علامات أزمة ربوية.",
            "prescriptions": [
                {
                    "drug_name": "Ventolin Inhaler",
                    "dosage": "بختان",
                    "frequency_ar": "عند اللزوم",
                    "duration_days": 10
                }
            ],
            "action": "approve"
        }
    )
    assert review_resp.status_code == 200, f"Doctor review failed: {review_resp.text}"
    rev_data = review_resp.json()
    assert rev_data["status"] == "approved"
    assert rev_data["report_reference_id"].startswith("HV-REP-")
    assert len(rev_data["integrity_signature"]) == 64  # SHA-256 hex string
    report_ref_id = rev_data["report_reference_id"]
    print(f"  ✓ Doctor clinical review successfully certifies case and signs report ({report_ref_id}).")
    
    # -------------------------------------------------------------------------
    # TEST 6: Public Report Verification
    # -------------------------------------------------------------------------
    print("\n▶ TEST 6: Public Report Verification by Reference / QR")
    verify_resp = client.get(f"/api/v1/reports/verify/{report_ref_id}")
    assert verify_resp.status_code == 200, f"Verification failed: {verify_resp.text}"
    verify_data = verify_resp.json()
    assert verify_data["is_valid"] is True
    assert verify_data["tamper_check_passed"] is True
    assert verify_data["attending_doctor_name"] == "د. طارق محمود"
    assert verify_data["license_number"] == "EGY-PULM-7712"
    
    # Missing reference returns 404
    missing_verify = client.get("/api/v1/reports/verify/NON-EXISTENT-REF")
    assert missing_verify.status_code == 404
    print("  ✓ Public report verification validates cryptographic provenance and tamper-resistance.")
    
    print("\n==================================================================")
    print("🎉 ALL 6 FASTAPI REST LAYER ACCEPTANCE TESTS PASSED (100%)")
    print("   OpenAPI / Swagger documentation, JWT Auth, Triage & Sign-off verified")
    print("==================================================================\n")

if __name__ == "__main__":
    run_all_tests()
