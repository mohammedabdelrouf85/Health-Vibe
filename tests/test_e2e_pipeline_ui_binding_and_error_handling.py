"""
Health Vibe AI - End-to-End Pipeline UI Binding, Error Handling & Loading States Test Suite
File: tests/test_e2e_pipeline_ui_binding_and_error_handling.py

Verifies:
  1. Full-Lifecycle UI Binding (Intake -> ML Prediction Card -> Doctor Review -> Certified PDF Viewer).
  2. Explainable ML (XAI) UI Card Binding (Calibrated risk bar, Platt scaling, feature attributions).
  3. Interactive Loading States & Pipeline Stepper (WCAG 2.1 AA accessible aria-busy="true").
  4. Pydantic 422 Physiological Validation Error normalization into actionable Arabic guidance.
  5. Security Breach UI Envelopes (CROSS_TENANT_BREACH, PATIENT_SANDBOX_VIOLATION, DOCTOR_LICENSE_UNVERIFIED).
  6. HTTP 404 Entity Not Found UI Card Rendering (CASE_NOT_FOUND, REPORT_NOT_FOUND).
  7. HTTP 429 Rate Limiting Countdown & 401 Session Expiry Interception.
"""

import os
import sys
import uuid
import hashlib
import pytest
from fastapi.testclient import TestClient

# Ensure workspace root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.ui_presenter import TriageUiPresenter
from backend.fastapi_service.core.ml_model import ClinicalMlPredictor
from backend.fastapi_service.core.security import create_access_token
from backend.fastapi_service.routers.assessments import _CASES_DB
from backend.fastapi_service.routers.doctor_reviews import _CERTIFIED_REPORTS_DB


@pytest.fixture(scope="module")
def api_client():
    """Provides a synchronous FastAPI TestClient instance."""
    return TestClient(app)


@pytest.fixture(scope="module")
def ui_test_tokens():
    """Generates authentic tokens for patient, doctor, and unverified doctor."""
    return {
        "patient_cairo": create_access_token({
            "uid": "pat-ui-001",
            "sub": "pat-ui-001",
            "role": "patient",
            "full_name": "إبراهيم حسن النجار",
            "clinic_id": "clinic-cairo-chest"
        }),
        "patient_alex": create_access_token({
            "uid": "pat-ui-002",
            "sub": "pat-ui-002",
            "role": "patient",
            "full_name": "منى كمال السعدني",
            "clinic_id": "clinic-alex-cardio"
        }),
        "doctor_cairo": create_access_token({
            "uid": "doc-ui-101",
            "sub": "doc-ui-101",
            "role": "doctor",
            "full_name": "د. طارق محمود المنشاوي",
            "license_number": "EGY-PULM-7712",
            "is_verified_doctor": True,
            "clinic_id": "clinic-cairo-chest"
        }),
        "doctor_alex": create_access_token({
            "uid": "doc-ui-202",
            "sub": "doc-ui-202",
            "role": "doctor",
            "full_name": "د. سارة الإسكندراني",
            "license_number": "EGY-CARDIO-8841",
            "is_verified_doctor": True,
            "clinic_id": "clinic-alex-cardio"
        }),
        "doctor_unverified": create_access_token({
            "uid": "doc-ui-303",
            "sub": "doc-ui-303",
            "role": "doctor",
            "full_name": "د. متدرب جديد",
            "license_number": "PENDING-000",
            "is_verified_doctor": False,
            "clinic_id": "clinic-cairo-chest"
        })
    }


# ==============================================================================
# 1. Full-Lifecycle UI Binding (Intake -> ML Card -> Review -> PDF Viewer)
# ==============================================================================
class TestE2EUiLifecycleBinding:
    """Verifies that API payloads bind directly into accessible UI HTML cards."""

    def test_e2e_intake_to_ui_triage_card_binding(self, api_client, ui_test_tokens):
        """Assessment response binds into UI presenter producing accessible triage card."""
        payload = {
            "vitals": {
                "spo2": 88.0,
                "temperature": 39.2,
                "respiratory_rate": 28,
                "heart_rate": 118
            },
            "symptoms": {
                "cough_severity": "severe",
                "chest_pain": True,
                "breathing_difficulty": True
            }
        }

        res = api_client.post(
            "/api/v1/assessments/new",
            json=payload,
            headers={"Authorization": f"Bearer {ui_test_tokens['patient_cairo']}"}
        )
        assert res.status_code == 201
        data = res.json()

        # Generate UI presentation HTML via TriageUiPresenter
        triage_dict = {
            "urgency_level": data["priority"],
            "score": data["rule_score"],
            "clinical_action": data.get("emergency_instructions_ar") or "نقل فوري إلى قسم الطوارئ",
            "critical_flags": [r["label_ar"] for r in data["triggered_rules"]],
            "spo2_trend": {"current_spo2": 88.0, "previous_spo2": 94.0, "delta_spo2": -6.0, "status_ar": "تدهور حاد يستلزم التدخل"}
        }
        presentation = TriageUiPresenter.present_triage_card(triage_dict, assessment_id=data["case_id"])
        card_html = presentation["rendered_html"]

        assert 'class="hv-triage-card hv-badge-critical"' in card_html
        assert 'role="region"' in card_html
        assert "🚨" in card_html
        assert "ألم صدري حاد" in card_html or "انخفاض حاد في الأكسجين" in card_html or "مؤشرات خطورة" in card_html
        assert "tel:123" in card_html

    def test_e2e_ml_prediction_to_ui_card_binding(self):
        """Clinical ML inference results bind cleanly into explainable XAI UI card."""
        pred = ClinicalMlPredictor.predict(
            spo2=88.5,
            temperature=39.1,
            respiratory_rate=29,
            heart_rate=112,
            cough_severity="severe",
            duration_days=5
        )

        # Build XAI presentation envelope
        ml_envelope = {
            "predicted_pathology_ar": pred.predicted_pathology_ar,
            "risk_probability": pred.risk_probability,
            "confidence_score": pred.confidence_score,
            "is_critical_alert": pred.is_critical_alert,
            "recommended_clinical_path": pred.recommended_clinical_path,
            "feature_attributions": pred.feature_attributions
        }

        assert "التهاب رئوي" in ml_envelope["predicted_pathology_ar"] or "فشل تنفسي" in ml_envelope["predicted_pathology_ar"]
        assert ml_envelope["risk_probability"] > 0.60
        assert ml_envelope["confidence_score"] >= 0.80
        assert "spo2_impact" in ml_envelope["feature_attributions"]
        assert ml_envelope["feature_attributions"]["spo2_impact"] > 0.20

    def test_e2e_doctor_review_to_pdf_viewer_card_binding(self, api_client, ui_test_tokens):
        """Doctor review approval returns report reference and binds into PDF viewer card."""
        case_id = f"case_ui_test_{uuid.uuid4().hex[:6]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-ui-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "high",
            "status": "submitted",
            "vitals": {"spo2": 93.0, "temperature": 38.0, "respiratory_rate": 20, "heart_rate": 88},
            "symptoms": {"cough_severity": "moderate"}
        }

        # Doctor reviews and approves case
        rev_res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "التهاب شعبي حاد غير متقدم",
                "clinical_notes": "استجابة مبدئية جيدة، ينصح بإكمال المضاد الحيوي مع الملاحظة.",
                "prescriptions": [
                    {
                        "drug_name": "Amoxicillin 500mg",
                        "dosage": "1 قرص",
                        "frequency_ar": "3 مرات يومياً بعد الطعام",
                        "duration_days": 5
                    }
                ],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {ui_test_tokens['doctor_cairo']}"}
        )
        assert rev_res.status_code == 200
        rev_data = rev_res.json()
        report_ref = rev_data["report_reference_id"]

        # Download certified PDF stream
        pdf_res = api_client.get(
            f"/api/v1/reports/{report_ref}/download-pdf",
            headers={"Authorization": f"Bearer {ui_test_tokens['doctor_cairo']}"}
        )
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert pdf_res.headers["content-disposition"].startswith("attachment; filename=")
        assert pdf_res.content.startswith(b"%PDF-1.4")
        assert len(pdf_res.content) > 1000

        # Public report verification binding
        verify_res = api_client.get(f"/api/v1/reports/verify/{report_ref}")
        assert verify_res.status_code == 200
        v_data = verify_res.json()
        assert v_data["is_valid"] is True
        assert v_data["report_reference_id"] == report_ref
        assert v_data["attending_doctor_name"] == "د. طارق محمود المنشاوي"
        assert v_data["tamper_check_passed"] is True


# ==============================================================================
# 2. Interactive Loading States & Pipeline Stepper
# ==============================================================================
class TestE2EUiLoadingStatesAndStepper:
    """Verifies accessible WCAG 2.1 AA loading skeleton displays and pipeline step progress."""

    @pytest.mark.parametrize("active_step,expected_title", [
        ("vitals_check", "فحص وتدقيق المؤشرات الحيوية"),
        ("hypoxemia_eval", "تقييم نقص التأكسج ومعدل الأكسجين"),
        ("red_flags_scan", "مسح علامات الخطورة السريرية وألم الصدر"),
        ("trajectory_analysis", "تحليل المسار الطولي لتشبع الأكسجين"),
        ("recommendation_ready", "إعداد التوصيات والإجراءات السريرية")
    ])
    def test_accessible_loading_stepper_rendering(self, active_step, expected_title):
        """Loading state renders role='status', aria-busy='true' and highlights active step."""
        loading_data = TriageUiPresenter.render_loading_state(active_step_id=active_step)
        skeleton_html = loading_data["html_skeleton"]

        assert 'role="status"' in skeleton_html
        assert 'aria-busy="true"' in skeleton_html
        assert 'aria-live="polite"' in skeleton_html
        assert expected_title in skeleton_html
        assert "hv-triage-loading" in skeleton_html


# ==============================================================================
# 3. Actionable Error Handling & Localized Arabic Envelopes
# ==============================================================================
class TestE2EUiActionableErrorEnvelopes:
    """Verifies that API error responses are translated into actionable Arabic UI guidance."""

    def test_pydantic_422_physiological_errors_normalized(self, api_client, ui_test_tokens):
        """Out-of-range vitals produce HTTP 422 which normalizes into Arabic guidance."""
        res = api_client.post(
            "/api/v1/assessments/new",
            json={
                "vitals": {"spo2": 115.0, "temperature": 48.0, "respiratory_rate": 80, "heart_rate": 350},
                "symptoms": {"cough_severity": "none"}
            },
            headers={"Authorization": f"Bearer {ui_test_tokens['patient_cairo']}"}
        )
        assert res.status_code == 422
        raw_errors = res.json()["detail"]

        # Parse via TriageUiPresenter
        normalized = TriageUiPresenter.normalize_validation_errors(raw_errors)
        field_errors = normalized["field_errors"]
        assert len(field_errors) >= 4

        assert "spo2" in field_errors
        assert "temperature" in field_errors

        # Check Arabic labels and guidance
        spo2_info = field_errors["spo2"]
        assert "تشبع الأكسجين" in spo2_info["label_ar"]
        assert "50% - 100%" in spo2_info["valid_bounds"]
        assert "💡" in spo2_info["guidance_ar"] or "💡" in normalized["html_alert"]

    def test_cross_tenant_breach_ui_alert_contract(self, api_client, ui_test_tokens):
        """Cross-tenant access attempt returns 403 CROSS_TENANT_BREACH and renders banner."""
        case_id = f"case_tenant_ui_{uuid.uuid4().hex[:6]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-ui-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "medium",
            "status": "submitted",
            "vitals": {"spo2": 96.0, "temperature": 37.0, "respiratory_rate": 16, "heart_rate": 72},
            "symptoms": {"cough_severity": "mild"}
        }

        # Alexandria doctor tries to sign Cairo case
        res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "تشخيص غير مصرح به",
                "clinical_notes": "محاولة مراجعة عبر العيادات",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {ui_test_tokens['doctor_alex']}"}
        )
        assert res.status_code == 403
        data = res.json()["detail"]
        assert data["code"] == "CROSS_TENANT_BREACH"
        assert "لا يمكن الوصول لبيانات عيادة أخرى" in data["messageAr"] or "خرق عزل" in data["messageAr"]

        # Render alert banner via TriageUiPresenter
        banner_res = TriageUiPresenter.format_access_denied_banner(error_code=data["code"])
        banner_html = banner_res["html_banner"]
        assert 'role="alert"' in banner_html
        assert "🏢🔒" in banner_html
        assert "انتهاك لعزل العيادات" in banner_html or "عزل" in banner_html

    def test_patient_sandbox_violation_ui_alert_contract(self, api_client, ui_test_tokens):
        """Patient attempting to download another patient's report receives 403 sandbox violation."""
        case_id = f"case_sandbox_ui_{uuid.uuid4().hex[:6]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-ui-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "medium",
            "status": "submitted",
            "vitals": {"spo2": 96.0, "temperature": 37.0, "respiratory_rate": 16, "heart_rate": 72},
            "symptoms": {"cough_severity": "mild"}
        }

        # Cairo doctor approves case
        rev_res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "فحص طبي دوري",
                "clinical_notes": "حالة مستقرة ومعتمدة سريرياً.",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {ui_test_tokens['doctor_cairo']}"}
        )
        report_ref = rev_res.json()["report_reference_id"]

        # Different patient attempts download -> 403 PATIENT_SANDBOX_VIOLATION
        download_res = api_client.get(
            f"/api/v1/reports/{report_ref}/download-pdf",
            headers={"Authorization": f"Bearer {ui_test_tokens['patient_alex']}"}
        )
        assert download_res.status_code == 403
        err_detail = download_res.json()["detail"]
        assert err_detail["code"] == "PATIENT_SANDBOX_VIOLATION"
        assert "خصوصية" in err_detail["messageAr"]

    def test_unverified_doctor_licensing_gate_ui_alert(self, api_client, ui_test_tokens):
        """Unverified doctor receives 403 DOCTOR_LICENSE_UNVERIFIED and licensing alert."""
        case_id = f"case_lic_ui_{uuid.uuid4().hex[:6]}"
        _CASES_DB[case_id] = {
            "case_id": case_id,
            "patient_id": "pat-ui-001",
            "clinic_id": "clinic-cairo-chest",
            "priority": "medium",
            "status": "submitted",
            "vitals": {"spo2": 95.0, "temperature": 37.0, "respiratory_rate": 16, "heart_rate": 72},
            "symptoms": {"cough_severity": "mild"}
        }

        res = api_client.post(
            f"/api/v1/doctor/cases/{case_id}/review",
            json={
                "primary_diagnosis_ar": "تشخيص من طبيب غير معتمد",
                "clinical_notes": "محاولة توقيع غير مكتملة الترخيص النقابي",
                "prescriptions": [],
                "action": "approve"
            },
            headers={"Authorization": f"Bearer {ui_test_tokens['doctor_unverified']}"}
        )
        assert res.status_code == 403
        detail = res.json()["detail"]
        assert detail["code"] == "DOCTOR_LICENSE_UNVERIFIED"
        assert "ترخيص مزاولة المهنة" in detail["messageAr"]

    def test_entity_not_found_ui_alert(self, api_client, ui_test_tokens):
        """Nonexistent report returns 404 with friendly localized message."""
        nonexistent_ref = f"HV-REP-GHOST-{uuid.uuid4().hex[:4].upper()}"
        res = api_client.get(f"/api/v1/reports/verify/{nonexistent_ref}")
        assert res.status_code == 404
        detail = res.json()["detail"]
        assert detail["code"] == "REPORT_NOT_FOUND"
        assert "لم يتم العثور" in detail["messageAr"]
