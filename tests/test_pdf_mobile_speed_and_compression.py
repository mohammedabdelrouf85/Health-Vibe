"""
Health Vibe AI - PDF Mobile Generation Speed & Compression Test Suite
Version: 2.1.0 | High-Assurance Weak Network Simulation & Quota Budget Enforcement

Tests:
  1. PDF FlateDecode stream compression ratio and strict < 300KB mobile budget compliance.
  2. Large clinical diagnostic stress test verifying < 300KB SLA enforcement with multiple prescriptions.
  3. Generation latency benchmark ensuring p95 generation time < 50ms (well under 800ms SLA).
  4. Weak mobile network speed simulation across 2G EDGE, Slow 3G, Regular 3G, and Throttled 4G.
  5. Cryptographic SHA-256 integrity and bit-level tamper resistance on compressed streams.
  6. FastAPI download endpoint integration with mobile query parameter and Save-Data headers.
  7. Mobile benchmark API endpoint providing multi-profile network telemetry.
"""

import time
import hashlib
import pytest
from fastapi.testclient import TestClient

from backend.fastapi_service.main import app
from backend.fastapi_service.core.pdf_engine import ClinicalPdfEngine
from backend.fastapi_service.core.mobile_pdf_benchmark import (
    MobilePdfBenchmark,
    MAX_MOBILE_PDF_BUDGET_BYTES,
    RECOMMENDED_TARGET_BYTES,
    MOBILE_PROFILES
)


client = TestClient(app)


# Mock doctor auth token for FastAPI tests
def get_auth_headers(role: str = "doctor", clinic_id: str = "clinic-nile-chest") -> dict:
    from backend.fastapi_service.core.security import create_access_token
    token = create_access_token({
        "sub": "doc_tarek_101",
        "role": role,
        "clinic_id": clinic_id,
        "email": "dr.tarek@healthvibe.eg"
    })
    return {"Authorization": f"Bearer {token}"}


class TestPdfMobileSpeedAndCompression:
    """Verifies PDF report compression, generation latency, and weak mobile delivery."""

    def test_pdf_compression_and_strict_300kb_budget_compliance(self):
        """Verifies stream compression with FlateDecode and strict < 300KB mobile SLA."""
        pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
            case_id="case-mobile-001",
            patient_id="pat-mob-11",
            doctor_id="doc-101",
            doctor_name="د. طارق محمود",
            license_number="EGY-PULM-7712",
            clinic_name="مركز النيل للرعاية التنفسية",
            primary_diagnosis="حساسية صدرية مزمنة مع انخفاض طفيف في تشبع الأكسجين",
            vitals={"spo2": 94.5, "temperature": 37.1, "respiratory_rate": 20, "heart_rate": 84},
            mobile_optimized=True
        )

        assert isinstance(pdf_bytes, bytes)
        assert pdf_bytes.startswith(b"%PDF-1.4")
        assert b"%%EOF" in pdf_bytes
        assert b"/Filter /FlateDecode" in pdf_bytes

        # Strict mobile size budget check: Must be well under 300KB (307,200 bytes)
        assert len(pdf_bytes) < MAX_MOBILE_PDF_BUDGET_BYTES, f"PDF ({len(pdf_bytes)} bytes) exceeded 300KB budget"
        # In fact, compressed text PDF report is compact (< 10KB)
        assert len(pdf_bytes) < RECOMMENDED_TARGET_BYTES

        assert meta["mobile_optimized"] is True
        assert meta["sla_mobile_budget_passed"] is True
        assert meta["compression_applied"] == "FlateDecode"
        assert meta["compression_ratio"] >= 1.0

    def test_heavy_clinical_data_stress_test_enforces_300kb_budget(self):
        """Even with extensive clinical history and multiple prescriptions, size remains < 300KB."""
        heavy_prescriptions = [
            {"drug_name": f"Compound Inhaler {i} 250mcg", "dosage": "2 puffs bid", "frequency_ar": "مرتين يومياً"}
            for i in range(15)
        ]
        long_diagnosis = "التهاب رئوي متكرر مصحوب بانسداد مجرى الهواء ومتابعة سريرية دقيقة " * 10

        pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
            case_id="case-heavy-stress",
            patient_id="pat-heavy-99",
            doctor_id="doc-101",
            doctor_name="د. طارق محمود",
            license_number="EGY-PULM-7712",
            clinic_name="مركز النيل للرعاية التنفسية التخصصي المعتمد",
            primary_diagnosis=long_diagnosis,
            vitals={"spo2": 93.0, "temperature": 38.2, "respiratory_rate": 22, "heart_rate": 95},
            prescriptions=heavy_prescriptions,
            mobile_optimized=True
        )

        assert len(pdf_bytes) < MAX_MOBILE_PDF_BUDGET_BYTES
        assert meta["sla_mobile_budget_passed"] is True
        assert ClinicalPdfEngine.verify_mobile_budget_compliance(pdf_bytes, max_budget_kb=300) is True

    def test_pdf_generation_speed_latency_benchmark(self):
        """Verifies PDF report generation completes in < 50ms (well within the 800ms SLA)."""
        latencies = []
        for i in range(10):
            t0 = time.perf_counter()
            pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
                case_id=f"case-bench-{i}",
                patient_id="pat-bench",
                doctor_id="doc-101",
                doctor_name="د. طارق محمود",
                license_number="EGY-PULM-7712",
                clinic_name="مركز النيل",
                primary_diagnosis="فحص قياس التنفس الدوري",
                vitals={"spo2": 97.0},
                mobile_optimized=True
            )
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            latencies.append(elapsed_ms)

        latencies.sort()
        p95 = latencies[int(len(latencies) * 0.95)]
        avg = sum(latencies) / len(latencies)

        # PDF generation should be lightning fast (< 50ms)
        assert p95 < 50.0, f"p95 generation latency ({p95}ms) exceeded 50ms target"
        assert avg < 30.0

    def test_weak_mobile_network_speed_simulation(self):
        """Simulates download speed over 2G, Slow 3G, Good 3G, and Throttled 4G connections."""
        pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
            case_id="case-sim-net",
            patient_id="pat-net-01",
            doctor_id="doc-101",
            doctor_name="د. طارق محمود",
            license_number="EGY-PULM-7712",
            clinic_name="عيادة الصدر",
            primary_diagnosis="متابعة ربو شعبي",
            vitals={"spo2": 96.0},
            mobile_optimized=True
        )

        bench = ClinicalPdfEngine.benchmark_mobile_download(pdf_bytes, generation_time_ms=10.0)

        assert bench["is_under_300kb_sla"] is True
        assert bench["all_mobile_slas_compliant"] is True
        assert bench["mobile_readiness_level"] == "OPTIMAL_INSTANT_LOAD"

        sims = bench["simulations"]

        # 1. Weak 2G EDGE (100 kbps, 650ms RTT)
        edge = sims["2g_edge"]
        assert edge["total_e2e_download_time_s"] <= 3.5  # Under 3.5 seconds on 2G
        assert edge["sla_overall_compliant"] is True
        assert edge["mobile_bundle_percentage_500mb"] < 0.01  # Consumes negligible quota (< 0.01% of 500MB)

        # 2. Slow 3G UMTS (384 kbps, 320ms RTT)
        umts = sims["3g_slow"]
        assert umts["total_e2e_download_time_s"] <= 1.5  # Under 1.5 seconds on slow 3G
        assert umts["sla_overall_compliant"] is True

        # 3. Good 3G HSPA (1.5 Mbps, 120ms RTT)
        hspa = sims["3g_good"]
        assert hspa["total_e2e_download_time_s"] <= 0.6  # Near instantaneous (~0.5s)
        assert hspa["sla_overall_compliant"] is True

        # 4. 4G Throttled
        lte = sims["4g_throttled"]
        assert lte["total_e2e_download_time_s"] <= 0.3  # Instantaneous (< 300ms)

    def test_sha256_integrity_and_tamper_detection_on_compressed_stream(self):
        """Compressed stream must maintain strict SHA-256 integrity and detect any alteration."""
        pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
            case_id="case-tamper-compressed",
            patient_id="pat-tamper",
            doctor_id="doc-101",
            doctor_name="د. طارق محمود",
            license_number="EGY-PULM-7712",
            clinic_name="مركز النيل",
            primary_diagnosis="حالة مستقرة",
            vitals={"spo2": 98.0},
            mobile_optimized=True
        )

        assert ClinicalPdfEngine.verify_pdf_checksum(pdf_bytes, meta["sha256_checksum"]) is True

        # Single-bit flip must fail verification
        corrupted = bytearray(pdf_bytes)
        corrupted[100] = (corrupted[100] ^ 0xFF)
        assert ClinicalPdfEngine.verify_pdf_checksum(bytes(corrupted), meta["sha256_checksum"]) is False

    def test_fastapi_download_pdf_with_mobile_optimization_query_and_headers(self):
        """FastAPI GET /download-pdf supports mobile_optimized query param and Save-Data headers."""
        headers = get_auth_headers(role="doctor")
        headers["Save-Data"] = "on"

        resp = client.get(
            "/api/v1/reports/HV-REP-CAIRO-101/download-pdf?mobile_optimized=true",
            headers=headers
        )

        assert resp.status_code == 200
        assert resp.headers["content-type"] == "application/pdf"
        assert resp.headers["x-pdf-mobile-sla-passed"] == "true"
        assert resp.headers["x-pdf-compression-applied"] == "FlateDecode"
        assert int(resp.headers["x-pdf-size-bytes"]) < MAX_MOBILE_PDF_BUDGET_BYTES
        assert int(resp.headers["x-pdf-size-bytes"]) == len(resp.content)
        assert resp.content.startswith(b"%PDF-1.4")

    def test_fastapi_mobile_benchmark_endpoint(self):
        """FastAPI GET /mobile-benchmark returns multi-profile performance simulation."""
        headers = get_auth_headers(role="doctor")

        resp = client.get(
            "/api/v1/reports/HV-REP-CAIRO-101/mobile-benchmark",
            headers=headers
        )

        assert resp.status_code == 200
        data = resp.json()

        assert "benchmark" in data
        assert data["benchmark"]["is_under_300kb_sla"] is True
        assert data["benchmark"]["all_mobile_slas_compliant"] is True
        assert "2g_edge" in data["benchmark"]["simulations"]
        assert "3g_slow" in data["benchmark"]["simulations"]
        assert data["benchmark"]["simulations"]["2g_edge"]["sla_under_300kb_budget"] is True

    def test_mobile_pdf_injection_defense_and_law151_phi_redaction(self):
        """Injection operators are neutralized and Egyptian National ID/phone are redacted in compressed PDF."""
        malicious_diagnosis = "تقرير طبي ) /JS (app.alert('pwned')) /Launch /Action endobj endstream stream"
        phi_notes = "المريض يحمل رقم قومي 29805121401234 وهاتف محمول 01012345678"

        pdf_bytes, meta = ClinicalPdfEngine.generate_certified_report_pdf(
            case_id="case-sec-injection",
            patient_id="pat-sec-01",
            doctor_id="doc-101",
            doctor_name="د. طارق محمود",
            license_number="EGY-PULM-7712",
            clinic_name="عيادة الصدر (الشريرة) /JavaScript",
            primary_diagnosis=f"{malicious_diagnosis} | {phi_notes}",
            vitals={"spo2": 95.0},
            mobile_optimized=True
        )

        assert pdf_bytes.startswith(b"%PDF-1.4")
        assert b"%%EOF" in pdf_bytes

        # Extract and decompress stream object 5 to verify zero unredacted PHI and neutralized injection
        start_stream = pdf_bytes.find(b"stream\n") + len(b"stream\n")
        end_stream = pdf_bytes.find(b"\nendstream")
        compressed_stream = pdf_bytes[start_stream:end_stream]
        decompressed_stream = ClinicalPdfEngine.decompress_stream_data(compressed_stream).decode("utf-8", errors="ignore")

        # Dangerous operators neutralized
        assert "/JS" not in decompressed_stream
        assert "/Launch" not in decompressed_stream
        assert "/Action" not in decompressed_stream
        assert "[BLOCKED_PDF_OP]" in decompressed_stream

        # Egyptian Law 151/2020: Zero direct PHI leakage
        assert "29805121401234" not in decompressed_stream
        assert "01012345678" not in decompressed_stream
        assert "[محمي: رقم قومي محجوب Law-151]" in decompressed_stream
        assert "[محمي: هاتف مشفر]" in decompressed_stream

    def test_mobile_pdf_multi_tenant_clinic_isolation_boundary(self):
        """Cross-tenant doctor cannot download or benchmark PDF from another clinic (403 CROSS_TENANT_BREACH)."""
        from backend.fastapi_service.routers.doctor_reviews import _CERTIFIED_REPORTS_DB
        ref_id = "HV-REP-TENANT-TEST-1"
        _CERTIFIED_REPORTS_DB[ref_id] = {
            "report_reference_id": ref_id,
            "case_id": "case-cairo-tenant",
            "patient_id": "pat_cairo_1",
            "doctor_id": "doc_cairo_1",
            "doctor_name": "د. طارق محمود",
            "license_number": "EGY-PULM-7712",
            "clinic_name_ar": "مركز النيل للصدر",
            "clinic_id": "clinic-cairo-chest",
            "primary_diagnosis_ar": "تشخيص عيادة القاهرة",
            "vitals_recorded": {"spo2": 96.0},
            "prescriptions": [],
            "signed_at": "2026-10-15T12:00:00Z",
            "is_valid": True
        }

        alex_doctor_headers = get_auth_headers(role="doctor", clinic_id="clinic-alex-chest")

        # 1. Download attempt on Cairo clinic report
        resp_dl = client.get(
            f"/api/v1/reports/{ref_id}/download-pdf?mobile_optimized=true",
            headers=alex_doctor_headers
        )
        assert resp_dl.status_code == 403
        assert resp_dl.json()["detail"]["code"] == "CROSS_TENANT_BREACH"

        # 2. Benchmark attempt on Cairo clinic report
        resp_bm = client.get(
            f"/api/v1/reports/{ref_id}/mobile-benchmark",
            headers=alex_doctor_headers
        )
        assert resp_bm.status_code == 403
        assert resp_bm.json()["detail"]["code"] == "CROSS_TENANT_BREACH"

    def test_mobile_pdf_patient_sandbox_isolation_boundary(self):
        """Patient cannot download or benchmark another patient's medical PDF (403 PATIENT_SANDBOX_VIOLATION)."""
        from backend.fastapi_service.routers.doctor_reviews import _CERTIFIED_REPORTS_DB
        ref_id = "HV-REP-SANDBOX-TEST-2"
        _CERTIFIED_REPORTS_DB[ref_id] = {
            "report_reference_id": ref_id,
            "case_id": "case-patient-sandbox",
            "patient_id": "pat_actual_owner_1",
            "doctor_id": "doc_101",
            "doctor_name": "د. طارق محمود",
            "license_number": "EGY-PULM-7712",
            "clinic_name_ar": "مركز النيل",
            "clinic_id": "clinic-nile-chest",
            "primary_diagnosis_ar": "سجلات طبية خاصة",
            "vitals_recorded": {"spo2": 97.0},
            "prescriptions": [],
            "signed_at": "2026-10-15T12:00:00Z",
            "is_valid": True
        }

        from backend.fastapi_service.core.security import create_access_token
        patient_token = create_access_token({
            "sub": "pat_unauthorized_999",
            "role": "patient",
            "clinic_id": "clinic-nile-chest",
            "email": "intruder@patient.test"
        })
        patient_headers = {"Authorization": f"Bearer {patient_token}"}

        # 1. Download attempt on actual owner's report
        resp_dl = client.get(
            f"/api/v1/reports/{ref_id}/download-pdf?mobile_optimized=true",
            headers=patient_headers
        )
        assert resp_dl.status_code == 403
        assert resp_dl.json()["detail"]["code"] == "PATIENT_SANDBOX_VIOLATION"

        # 2. Benchmark attempt on actual owner's report
        resp_bm = client.get(
            f"/api/v1/reports/{ref_id}/mobile-benchmark",
            headers=patient_headers
        )
        assert resp_bm.status_code == 403
        assert resp_bm.json()["detail"]["code"] == "PATIENT_SANDBOX_VIOLATION"

    def test_mobile_pdf_security_and_transport_headers(self):
        """Verifies security headers (HSTS, nosniff, DENY, private cache-control) for mobile safety."""
        headers = get_auth_headers(role="doctor")
        resp = client.get(
            "/api/v1/reports/HV-REP-CAIRO-101/download-pdf?mobile_optimized=true",
            headers=headers
        )

        assert resp.status_code == 200
        assert resp.headers["x-content-type-options"] == "nosniff"
        assert resp.headers["x-frame-options"] == "DENY"
        assert "private" in resp.headers["cache-control"]
        assert "max-age=31536000" in resp.headers["strict-transport-security"]
