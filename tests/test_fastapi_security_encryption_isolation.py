"""
Health Vibe AI - FastAPI Security, Encryption & Isolation Test Suite
Verifies:
1. NIST SP 800-38D AES-256-GCM Field-Level PHI Encryption & Tamper Detection
2. Enterprise Security Response Headers (CSP, HSTS, X-Frame-Options, Cache-Control)
3. Sliding-Window Anti-Brute-Force Rate Limiting (HTTP 429)
4. Patient Sandbox Isolation (Strict cross-patient blocking)
5. Multi-Tenant Clinic Isolation (Strict cross-clinic blocking)
6. Immediate Token Revocation & Blacklisting on Logout (HTTP 401)
7. Statutory PII/PHI Redaction under Egyptian Law 151/2020
"""

import sys
import os

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Ensure project root is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

import base64
from fastapi.testclient import TestClient
from backend.fastapi_service.main import app
from backend.fastapi_service.core.crypto_vault import (
    encrypt_phi,
    decrypt_phi,
    redact_sensitive_identifiers,
    HAS_AESGCM
)
from backend.fastapi_service.core.security import create_access_token, _USERS_DB
from backend.fastapi_service.routers.assessments import _CASES_DB
from backend.fastapi_service.schemas.assessments import PriorityLevel, CaseStatus

client = TestClient(app)

def run_all_security_tests():
    print("==================================================================")
    print("🛡️  HEALTH VIBE AI: FASTAPI SECURITY, ENCRYPTION & ISOLATION SUITE")
    print("   AES-256-GCM Vault, Tenant Isolation, Sandbox & Rate Limiting")
    print("==================================================================\n")

    # -------------------------------------------------------------------------
    # TEST 1: Field-Level AES-256-GCM Encryption & Tamper Detection
    # -------------------------------------------------------------------------
    print("▶ TEST 1: Field-Level AES-256-GCM PHI Vault & Cryptographic Integrity")
    sensitive_clinical_data = {
        "symptoms": ["cough", "wheezing", "dyspnea"],
        "history": "Chronic Asthma since 2018",
        "egyptian_national_id": "29804150102934",
        "doctor_notes_secret": "Suspected acute exacerbation, prescribe bronchodilator"
    }
    
    context_tag = "case_sec_eval_001"
    envelope = encrypt_phi(sensitive_clinical_data, associated_data=context_tag)
    
    assert envelope["status"] == "ENCRYPTED"
    assert envelope["algorithm"] in ["AES-256-GCM", "AES-256-GCM-COMPAT"]
    assert envelope["version"] == "Law-151-2020-v1.0"
    assert "ciphertext" in envelope and "tag" in envelope and "iv" in envelope
    assert envelope["ciphertext"] != str(sensitive_clinical_data)
    
    # Decrypt with correct associated context
    decrypted = decrypt_phi(envelope, associated_data=context_tag)
    assert decrypted["egyptian_national_id"] == "29804150102934"
    assert decrypted["symptoms"] == ["cough", "wheezing", "dyspnea"]
    
    # Tamper detection: modify 1 byte of the ciphertext
    tampered_raw = bytearray(base64.b64decode(envelope["ciphertext"]))
    tampered_raw[0] ^= 0xFF  # Flip bits
    tampered_envelope = dict(envelope)
    tampered_envelope["ciphertext"] = base64.b64encode(tampered_raw).decode('utf-8')
    
    tamper_detected = False
    try:
        decrypt_phi(tampered_envelope, associated_data=context_tag)
    except ValueError:
        tamper_detected = True
        
    assert tamper_detected is True, "Tampered ciphertext MUST fail cryptographic authentication!"
    print(f"  ✓ AES-256-GCM (Hardware/Aead={HAS_AESGCM}) verified: Confidentiality & Tamper-resistance confirmed.")

    # -------------------------------------------------------------------------
    # TEST 2: Hardened Security Response Headers & Anti-Caching
    # -------------------------------------------------------------------------
    print("▶ TEST 2: Enterprise Defensive Headers & Downstream Cache Prevention")
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    headers = resp.headers
    
    assert "Content-Security-Policy" in headers
    assert "frame-ancestors 'none'" in headers["Content-Security-Policy"]
    assert "Strict-Transport-Security" in headers
    assert "max-age=31536000" in headers["Strict-Transport-Security"]
    assert headers.get("X-Content-Type-Options") == "nosniff"
    assert headers.get("X-Frame-Options") == "DENY"
    assert headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    
    # Clinical endpoints must mandate no-cache / no-store
    login_resp = client.post("/api/v1/auth/login", json={
        "email": "doctor.tarek@nilechest.com",
        "password": "StrongPassword123!"
    })
    assert login_resp.status_code == 200
    assert "no-store" in login_resp.headers.get("Cache-Control", "")
    assert "private" in login_resp.headers.get("Cache-Control", "")
    print("  ✓ CSP, HSTS, X-Frame-Options, and Clinical Cache-Control policies verified.")

    # -------------------------------------------------------------------------
    # TEST 3: Anti-Brute-Force Sliding-Window Rate Limiting (429)
    # -------------------------------------------------------------------------
    print("▶ TEST 3: Sliding-Window Rate Limiter & Anti-Brute-Force Throttling")
    # Rate limit on /api/v1/auth/login is 5 requests per 60 seconds
    # Send repeated requests from a simulated client
    blocked_with_429 = False
    retry_header_present = False
    
    # We already did 1 login request above, so 5 more will exceed the limit of 5
    for i in range(6):
        r = client.post("/api/v1/auth/login", json={
            "email": "doctor.tarek@nilechest.com",
            "password": "WrongPasswordAttempt!"
        }, headers={"X-Forwarded-For": "198.51.100.42"})
        
        if r.status_code == 429:
            blocked_with_429 = True
            retry_header_present = "Retry-After" in r.headers
            assert r.json()["code"] == "RATE_LIMIT_EXCEEDED"
            break
            
    assert blocked_with_429 is True, "Rate limiter did not block excessive login attempts!"
    assert retry_header_present is True, "HTTP 429 response missing 'Retry-After' header!"
    print("  ✓ Rate limiter effectively throttles brute-force attempts with HTTP 429 & Retry-After.")

    # -------------------------------------------------------------------------
    # TEST 4: Patient Sandbox Isolation (Strict Cross-Patient Access Blocked)
    # -------------------------------------------------------------------------
    print("▶ TEST 4: Patient Sandbox Isolation Enforcement")
    # Patient Ahmed logs in
    p_login = client.post("/api/v1/auth/login", json={
        "email": "patient.ahmed@example.com",
        "password": "PatientPass123!"
    }, headers={"X-Forwarded-For": "192.168.1.10"})
    assert p_login.status_code == 200
    ahmed_token = p_login.json()["access_token"]
    ahmed_headers = {"Authorization": f"Bearer {ahmed_token}"}
    
    # Ahmed accesses his own latest assessment -> 200 OK
    own_resp = client.get("/api/v1/assessments/patient/pat_ahmed_202/latest", headers=ahmed_headers)
    assert own_resp.status_code == 200
    
    # Ahmed attempts to access Patient Khaled's records -> 403 Forbidden
    cross_resp = client.get("/api/v1/assessments/patient/pat_khaled_999/latest", headers=ahmed_headers)
    assert cross_resp.status_code == 403
    assert cross_resp.json()["detail"]["code"] == "PATIENT_SANDBOX_VIOLATION"
    
    # Ahmed attempts to compare Patient Khaled's records -> 403 Forbidden
    cross_comp = client.get("/api/v1/assessments/patient/pat_khaled_999/compare", headers=ahmed_headers)
    assert cross_comp.status_code == 403
    assert cross_comp.json()["detail"]["code"] == "PATIENT_SANDBOX_VIOLATION"
    print("  ✓ Patient Sandbox strictly prohibits access to other patients' charts (403 Forbidden).")

    # -------------------------------------------------------------------------
    # TEST 5: Strict Multi-Tenant Clinic Isolation (Cross-Clinic Access Blocked)
    # -------------------------------------------------------------------------
    print("▶ TEST 5: Strict Multi-Tenant Clinic Isolation (Cross-Clinic Boundary)")
    # Doctor Tarek belongs to 'clinic-nile-chest'
    d_login = client.post("/api/v1/auth/login", json={
        "email": "doctor.tarek@nilechest.com",
        "password": "StrongPassword123!"
    }, headers={"X-Forwarded-For": "10.0.0.5"})
    assert d_login.status_code == 200
    tarek_token = d_login.json()["access_token"]
    tarek_headers = {"Authorization": f"Bearer {tarek_token}"}
    
    # Inject a foreign clinic case belonging to 'clinic-giza-specialty'
    foreign_case_id = "case_foreign_giza_99"
    _CASES_DB[foreign_case_id] = {
        "case_id": foreign_case_id,
        "patient_id": "pat_foreign_user",
        "clinic_id": "clinic-giza-specialty",
        "priority": PriorityLevel.HIGH,
        "status": CaseStatus.SUBMITTED,
        "vitals": {"spo2": 91.0, "temperature": 38.0, "respiratory_rate": 22},
        "symptoms": {"cough_severity": "severe", "chest_pain": False},
        "submitted_at": "2026-10-16T10:00:00Z"
    }
    
    # Doctor Tarek attempts to review the foreign case from Giza clinic -> 403 Forbidden
    cross_review_resp = client.post(
        f"/api/v1/doctor/cases/{foreign_case_id}/review",
        json={
            "action": "approve",
            "primary_diagnosis_ar": "التهاب شعبي حاد",
            "clinical_notes": "Cross-clinic attempt",
            "prescriptions": []
        },
        headers=tarek_headers
    )
    assert cross_review_resp.status_code == 403
    assert cross_review_resp.json()["detail"]["code"] == "CROSS_TENANT_BREACH"
    
    # Verify doctor cases queue only lists cases from 'clinic-nile-chest'
    queue_resp = client.get("/api/v1/doctor/cases", headers=tarek_headers)
    assert queue_resp.status_code == 200
    for item in queue_resp.json():
        assert item["clinic_id"] == "clinic-nile-chest"
        assert item["case_id"] != foreign_case_id
    print("  ✓ Multi-Tenant clinic boundary strictly enforced (Cross-tenant 403 Forbidden).")

    # -------------------------------------------------------------------------
    # TEST 6: Immediate Token Revocation on Logout
    # -------------------------------------------------------------------------
    print("▶ TEST 6: Token Invalidation & Blacklisting on Logout")
    # Fresh token for logout test
    temp_login = client.post("/api/v1/auth/login", json={
        "email": "patient.ahmed@example.com",
        "password": "PatientPass123!"
    }, headers={"X-Forwarded-For": "172.16.0.22"})
    assert temp_login.status_code == 200
    temp_token = temp_login.json()["access_token"]
    temp_headers = {"Authorization": f"Bearer {temp_token}"}
    
    # Profile check before logout succeeds
    before_logout = client.get("/api/v1/auth/profile", headers=temp_headers)
    assert before_logout.status_code == 200
    
    # Perform Logout
    logout_resp = client.post("/api/v1/auth/logout", headers=temp_headers)
    assert logout_resp.status_code == 200
    assert logout_resp.json()["success"] is True
    
    # Subsequent request using the same token MUST be rejected with 401
    after_logout = client.get("/api/v1/auth/profile", headers=temp_headers)
    assert after_logout.status_code == 401
    assert after_logout.json()["detail"]["code"] == "REVOKED_TOKEN"
    print("  ✓ Token immediately blacklisted; subsequent requests rejected with HTTP 401.")

    # -------------------------------------------------------------------------
    # TEST 7: Egyptian Law 151/2020 Statutory Redaction
    # -------------------------------------------------------------------------
    print("▶ TEST 7: Statutory PII/PHI Redaction Compliance (Law 151/2020)")
    raw_log = "Patient national ID 29804150102934 and mobile 01012345678 presented with symptoms."
    sanitized = redact_sensitive_identifiers(raw_log)
    assert "29804150102934" not in sanitized
    assert "01012345678" not in sanitized
    assert "Law-151" in sanitized
    print("  ✓ Statutory redaction masks National IDs and contact numbers according to Law 151/2020.")

    print("\n==================================================================")
    print("🎉 ALL 7 SECURITY, ENCRYPTION & ISOLATION TESTS PASSED (100%)")
    print("   NIST AES-256-GCM, Sandbox, Multi-Tenancy & Rate Limiting verified")
    print("==================================================================")

if __name__ == "__main__":
    run_all_security_tests()
