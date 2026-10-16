"""
Health Vibe AI - Critical Logic UI Binding, Error Handling & Loading States Unit Tests Suite
File: tests/test_unit_critical_logic_ui_binding.py
Pytest suite verifying:
  1. TriageUiPresenter rendering for all 4 clinical urgency levels (critical, urgent, moderate, low).
  2. Critical Red Flag warning banner with emergency call triggers (123).
  3. Longitudinal SpO2 Trajectory badge and trend arrows (deteriorating, improving, stable, baseline).
  4. Accessible Loading States with WCAG 2.1 AA compliance (role="status", aria-busy="true", active step pipeline).
  5. Pydantic 422 Physiological Validation Error normalization into actionable Arabic clinical guidance.
  6. Multi-Tenant isolation & RBAC security breach UI alert banners (CROSS_TENANT_BREACH, PATIENT_SANDBOX_VIOLATION).
  7. Live FastAPI TestClient endpoint integration verifying UI envelope contracts and error boundaries.
"""

import os
import sys
import uuid
import pytest
from fastapi.testclient import TestClient

# Ensure workspace root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.fastapi_service.main import app
from backend.fastapi_service.core.ui_presenter import TriageUiPresenter
from backend.fastapi_service.core.triage_engine import TriageEngine
from backend.fastapi_service.core.security import create_access_token


@pytest.fixture(scope="module")
def api_client():
    """Provides a synchronous FastAPI TestClient instance."""
    return TestClient(app)


@pytest.fixture(scope="module")
def auth_tokens():
    """Generates authentic test tokens for patient, doctor, and cross-clinic entities."""
    clinic_cairo = "clinic-cairo-chest"
    clinic_alex = "clinic-alexandria"

    tokens = {
        "patient_cairo": create_access_token({
            "sub": "pat-cairo-001",
            "email": "patient.cairo@healthvibe.eg",
            "role": "patient",
            "clinic_id": clinic_cairo
        }),
        "patient_cairo_other": create_access_token({
            "sub": "pat-cairo-002",
            "email": "other.cairo@healthvibe.eg",
            "role": "patient",
            "clinic_id": clinic_cairo
        }),
        "doctor_cairo": create_access_token({
            "sub": "doc-cairo-101",
            "email": "dr.ahmed@cairochest.eg",
            "role": "doctor",
            "clinic_id": clinic_cairo
        }),
        "doctor_alex": create_access_token({
            "sub": "doc-alex-201",
            "email": "dr.mona@alexchest.eg",
            "role": "doctor",
            "clinic_id": clinic_alex
        })
    }
    return tokens


# ==============================================================================
# 1. Triage Result Card Presentation & Urgency Tiers
# ==============================================================================
class TestTriageCardPresentation:
    """Tests UI rendering of triage results across clinical urgency categories."""

    def test_critical_urgency_card_rendering_with_emergency_button(self):
        """Verifies critical tier presentation: red banner, 123 emergency link, and accessibility attributes."""
        triage_data = {
            "score": 85,
            "urgency_level": "critical",
            "clinical_action": "التوجه فوراً إلى أقرب قسم طوارئ صدرية أو استدعاء الإسعاف 123",
            "critical_flags": ["نقص حاد في تشبع الأكسجين (SpO2 < 90%)", "ألم ضاغط بالصدر"],
            "spo2_trend": {
                "current_spo2": 88.0,
                "previous_spo2": 93.0,
                "delta_spo2": -5.0,
                "status_ar": "تراجع سريري يستلزم التدخل العاجل"
            }
        }

        presented = TriageUiPresenter.present_triage_card(triage_data, assessment_id="ASM-CRIT-999")

        assert presented["urgency_level"] == "critical"
        assert presented["meta"]["is_emergency"] is True
        assert presented["emergency_phone"] == "123"
        assert presented["has_critical_flags"] is True
        assert len(presented["critical_flags"]) == 2

        html = presented["rendered_html"]
        assert 'role="region"' in html
        assert 'aria-label="تصنيف الخطورة: حرج للغاية، يتطلب تدخلاً طبياً عاجلاً"' in html
        assert 'href="tel:123"' in html
        assert "📞 الاتصال بالطوارئ فوراً (123)" in html
        assert "ASM-CRIT-999" in html
        assert "85" in html
        assert "#fef2f2" in html  # Light red background

    def test_urgent_urgency_card_rendering_without_emergency_button(self):
        """Verifies urgent tier presentation: orange badge, fast review recommendation, no emergency dial."""
        triage_data = {
            "score": 55,
            "urgency_level": "urgent",
            "clinical_action": "مراجعة الطبيب المختص خلال ساعتين لتقييم الحاجة للعلاج الداعم",
            "critical_flags": ["نقص أكسجين متوسط (SpO2: 92%)"],
            "spo2_trend": None
        }

        presented = TriageUiPresenter.present_triage_card(triage_data, assessment_id="ASM-URG-123")

        assert presented["urgency_level"] == "urgent"
        assert presented["meta"]["is_emergency"] is False
        assert presented["emergency_phone"] is None
        assert 'href="tel:123"' not in presented["rendered_html"]
        assert "hv-badge-urgent" in presented["rendered_html"]
        assert "#fff7ed" in presented["rendered_html"]

    def test_moderate_urgency_card_rendering(self):
        """Verifies moderate tier presentation: yellow badge with 24-hour clinic appointment guidance."""
        triage_data = {
            "score": 35,
            "urgency_level": "moderate",
            "clinical_action": "حجز موعد سريري أو استشارة مرئية خلال 24 ساعة",
            "critical_flags": [],
            "spo2_trend": None
        }

        presented = TriageUiPresenter.present_triage_card(triage_data)

        assert presented["urgency_level"] == "moderate"
        assert presented["has_critical_flags"] is False
        assert "hv-badge-moderate" in presented["rendered_html"]
        assert "🟡" in presented["rendered_html"]

    def test_low_urgency_card_rendering_stable(self):
        """Verifies low tier presentation: green badge, reassuring home guidance."""
        triage_data = {
            "score": 10,
            "urgency_level": "low",
            "clinical_action": "الالتزام بالراحة التامة وتناول السوائل الدافئة مع المراقبة",
            "critical_flags": [],
            "spo2_trend": None
        }

        presented = TriageUiPresenter.present_triage_card(triage_data)

        assert presented["urgency_level"] == "low"
        assert "hv-badge-low" in presented["rendered_html"]
        assert "🟢" in presented["rendered_html"]
        assert "#f0fdf4" in presented["rendered_html"]

    def test_triage_card_html_escapes_xss_payloads(self):
        """Ensures malicious user input in clinical action or assessment ID is safely escaped."""
        malicious_data = {
            "score": 40,
            "urgency_level": "moderate",
            "clinical_action": "<script>alert('XSS')</script> مراجعة الطبيب",
            "critical_flags": ["<img src=x onerror=alert('FLAG_XSS')>"],
            "spo2_trend": None
        }

        presented = TriageUiPresenter.present_triage_card(
            malicious_data, assessment_id="<b onmouseover=evil()>ASM</b>"
        )

        html = presented["rendered_html"]
        assert "<script>" not in html
        assert "&lt;script&gt;" in html
        assert "<img src=x" not in html
        assert "&lt;img src=x" in html
        assert "<b onmouseover" not in html


# ==============================================================================
# 2. Longitudinal SpO2 Trajectory Indicators
# ==============================================================================
class TestLongitudinalTrajectoryPresentation:
    """Tests trend badge presentation across deteriorating, improving, and baseline trajectories."""

    def test_deteriorating_trajectory_presentation(self):
        """Verifies acute drop in SpO2 (-3.5%) shows deteriorating icon and urgent warning."""
        triage_data = {
            "score": 75,
            "urgency_level": "urgent",
            "clinical_action": "تدخل عاجل",
            "critical_flags": [],
            "spo2_trend": {
                "current_spo2": 91.0,
                "previous_spo2": 94.5,
                "delta_spo2": -3.5,
                "status_ar": "تراجع سريري يستلزم التدخل العاجل"
            }
        }

        presented = TriageUiPresenter.present_triage_card(triage_data)
        trend = presented["spo2_trend"]

        assert trend["direction"] == "deteriorating"
        assert trend["icon"] == "📉"
        assert trend["delta_spo2"] == -3.5
        assert "📉" in presented["rendered_html"]
        assert "(-3.5%)" in presented["rendered_html"]
        assert "(السابق: 94.5%)" in presented["rendered_html"]

    def test_improving_trajectory_presentation(self):
        """Verifies positive increase in SpO2 (+4.0%) shows improving icon and positive note."""
        triage_data = {
            "score": 15,
            "urgency_level": "low",
            "clinical_action": "استمرار الخطة العلاجية",
            "critical_flags": [],
            "spo2_trend": {
                "current_spo2": 97.0,
                "previous_spo2": 93.0,
                "delta_spo2": 4.0,
                "status_ar": "تحسن ملحوظ في تشبع الأكسجين"
            }
        }

        presented = TriageUiPresenter.present_triage_card(triage_data)
        trend = presented["spo2_trend"]

        assert trend["direction"] == "improving"
        assert trend["icon"] == "📈"
        assert trend["delta_spo2"] == 4.0
        assert "📈" in presented["rendered_html"]
        assert "(+4.0%)" in presented["rendered_html"]

    def test_baseline_trajectory_for_first_time_patient(self):
        """Verifies first recorded assessment displays baseline informational badge without delta."""
        triage_data = {
            "score": 20,
            "urgency_level": "low",
            "clinical_action": "متابعة دورية",
            "critical_flags": [],
            "spo2_trend": {
                "current_spo2": 98.0,
                "previous_spo2": None,
                "delta_spo2": None,
                "status_ar": "التقييم الأول المسجل للمريض"
            }
        }

        presented = TriageUiPresenter.present_triage_card(triage_data)
        trend = presented["spo2_trend"]

        assert trend["direction"] == "baseline"
        assert trend["icon"] == "ℹ️"
        assert "ℹ️" in presented["rendered_html"]
        assert "التقييم الأول المسجل للمريض" in presented["rendered_html"]


# ==============================================================================
# 3. Accessible Loading States & Pipeline Skeleton
# ==============================================================================
class TestAccessibleLoadingStatePresentation:
    """Tests WCAG 2.1 AA accessible loading state presentation and progress indicators."""

    def test_loading_state_attributes_and_active_step(self):
        """Verifies loading container has role='status', aria-busy='true', and correct step indicators."""
        loading_state = TriageUiPresenter.render_loading_state(active_step_id="red_flags_scan")

        assert loading_state["aria_busy"] is True
        assert loading_state["role"] == "status"
        assert loading_state["active_step_id"] == "red_flags_scan"

        steps = loading_state["steps"]
        assert len(steps) == 5

        # Preceding steps should be marked done
        assert steps[0]["id"] == "vitals_check"
        assert steps[0]["status"] == "done"
        assert steps[1]["id"] == "hypoxemia_eval"
        assert steps[1]["status"] == "done"

        # Current step active
        assert steps[2]["id"] == "red_flags_scan"
        assert steps[2]["status"] == "active"

        # Subsequent steps pending
        assert steps[3]["id"] == "trajectory_analysis"
        assert steps[3]["status"] == "pending"

        html = loading_state["html_skeleton"]
        assert 'role="status"' in html
        assert 'aria-busy="true"' in html
        assert 'aria-live="polite"' in html
        assert "hv-spinner" in html

    def test_default_initial_loading_step(self):
        """Verifies default initialization starts with vitals_check as active step."""
        loading_state = TriageUiPresenter.render_loading_state()
        assert loading_state["active_step_id"] == "vitals_check"
        assert loading_state["steps"][0]["status"] == "active"


# ==============================================================================
# 4. Pydantic 422 Physiological Validation Error Normalization
# ==============================================================================
class TestPhysiologicalValidationErrorNormalization:
    """Tests normalization of Pydantic 422 errors into localized Arabic clinical guidance."""

    def test_spo2_out_of_bounds_normalization(self):
        """Verifies SpO2 below physiological bound returns localized Arabic guidance on sensor placement."""
        raw_pydantic_errors = [
            {
                "loc": ["body", "vital_signs", "spo2"],
                "msg": "Input should be greater than or equal to 50",
                "type": "greater_than_equal",
                "ctx": {"ge": 50.0}
            }
        ]

        normalized = TriageUiPresenter.normalize_validation_errors(raw_pydantic_errors)

        assert normalized["success"] is False
        assert normalized["status"] == 422
        assert "spo2" in normalized["field_errors"]

        err_info = normalized["field_errors"]["spo2"]
        assert err_info["label_ar"] == "تشبع الأكسجين بالدم (SpO2)"
        assert err_info["valid_bounds"] == "50% - 100%"
        assert "مستشعر مقياس التأكسج النبضي" in err_info["guidance_ar"]

        html = normalized["html_alert"]
        assert 'role="alert"' in html
        assert 'aria-live="assertive"' in html
        assert "تعذر اعتماد البيانات السريرية" in html

    def test_multiple_simultaneous_vital_errors_normalization(self):
        """Verifies temperature, respiratory rate, and notes length violations are all parsed simultaneously."""
        raw_pydantic_errors = [
            {
                "loc": ["body", "vital_signs", "temperature"],
                "msg": "Input should be less than or equal to 43",
                "type": "less_than_equal"
            },
            {
                "loc": ["body", "vital_signs", "respiratory_rate"],
                "msg": "Input should be greater than or equal to 8",
                "type": "greater_than_equal"
            },
            {
                "loc": ["body", "notes"],
                "msg": "String should have at most 1000 characters",
                "type": "string_too_long"
            }
        ]

        normalized = TriageUiPresenter.normalize_validation_errors(raw_pydantic_errors)

        assert normalized["total_errors"] == 3
        assert "temperature" in normalized["field_errors"]
        assert "respiratory_rate" in normalized["field_errors"]
        assert "notes" in normalized["field_errors"]

        assert "درجة حرارة الجسم" in normalized["field_errors"]["temperature"]["label_ar"]
        assert "1000 حرف" in normalized["field_errors"]["notes"]["message_ar"]


# ==============================================================================
# 5. Access Denied & Security Isolation Banners (403)
# ==============================================================================
class TestAccessDeniedSecurityBanners:
    """Tests presentation of cross-tenant and RBAC security barrier alerts."""

    def test_cross_tenant_breach_banner_presentation(self):
        """Verifies CROSS_TENANT_BREACH presents clinic isolation guidance."""
        banner = TriageUiPresenter.format_access_denied_banner("CROSS_TENANT_BREACH", clinic_id="clinic-cairo")

        assert banner["status"] == 403
        assert banner["code"] == "CROSS_TENANT_BREACH"
        assert "حظر وصول أمني — انتهاك لعزل العيادات" in banner["title_ar"]
        assert "منشأة طبية أخرى" in banner["message_ar"]
        assert 'role="alert"' in banner["html_banner"]
        assert "🏢🔒" in banner["html_banner"]

    def test_patient_sandbox_violation_banner_presentation(self):
        """Verifies PATIENT_SANDBOX_VIOLATION presents patient privacy guidance."""
        banner = TriageUiPresenter.format_access_denied_banner("PATIENT_SANDBOX_VIOLATION")

        assert banner["status"] == 403
        assert banner["code"] == "PATIENT_SANDBOX_VIOLATION"
        assert "عزل صندوق المرضى" in banner["title_ar"]
        assert "👤🔒" in banner["html_banner"]

    def test_insufficient_permissions_role_barrier(self):
        """Verifies INSUFFICIENT_PERMISSIONS lists the required role(s) clearly."""
        banner = TriageUiPresenter.format_access_denied_banner(
            "INSUFFICIENT_PERMISSIONS", required_roles=["doctor", "super_admin"]
        )

        assert banner["status"] == 403
        assert "doctor، super_admin" in banner["message_ar"]
        assert "🛡️🚫" in banner["html_banner"]


# ==============================================================================
# 6. Live FastAPI TestClient Integration & UI Envelope Binding
# ==============================================================================
class TestLiveFastApiUiEnvelopeIntegration:
    """Verifies end-to-end integration between FastAPI REST endpoints and the UI Presenter."""

    def test_successful_assessment_submission_and_ui_card_binding(self, api_client, auth_tokens):
        """Submits assessment via API, binds response into TriageUiPresenter, and verifies outcome."""
        payload = {
            "vitals": {
                "spo2": 97.0,
                "temperature": 37.0,
                "respiratory_rate": 16,
                "heart_rate": 72,
                "blood_pressure_systolic": 120,
                "blood_pressure_diastolic": 80
            },
            "symptoms": {
                "cough_severity": "mild",
                "chest_pain": False,
                "breathing_difficulty": False,
                "duration_days": 2
            },
            "patient_notes": "فحص روتيني دوري"
        }

        res = api_client.post(
            "/api/v1/assessments/new",
            json=payload,
            headers={"Authorization": f"Bearer {auth_tokens['patient_cairo']}"}
        )

        assert res.status_code == 201
        data = res.json()
        assert "case_id" in data
        assert "rule_score" in data
        assert "priority" in data

        # Bind directly to UI Presenter
        triage_model = {
            "score": data["rule_score"],
            "urgency_level": data["priority"],
            "clinical_action": data.get("emergency_instructions_ar") or data.get("priority_label_ar", "المتابعة والمراقبة"),
            "critical_flags": [r["label_ar"] for r in data.get("triggered_rules", []) if r.get("severity_points", 0) >= 30],
            "spo2_trend": None
        }
        ui_card = TriageUiPresenter.present_triage_card(triage_model, assessment_id=data["case_id"])

        assert ui_card["urgency_level"] == "low"
        assert ui_card["score"] == data["rule_score"]
        assert data["case_id"] in ui_card["rendered_html"]

    def test_invalid_vitals_submission_triggers_422_and_ui_normalization(self, api_client, auth_tokens):
        """Submits invalid SpO2 (35%) and Temp (49°C), receives 422, and verifies normalized Arabic UI errors."""
        invalid_payload = {
            "vitals": {
                "spo2": 35.0,  # Below minimum 50
                "temperature": 49.0,  # Above maximum 43
                "respiratory_rate": 16,
                "heart_rate": 72
            },
            "symptoms": {
                "cough_severity": "mild",
                "chest_pain": False,
                "breathing_difficulty": False
            }
        }

        res = api_client.post(
            "/api/v1/assessments/new",
            json=invalid_payload,
            headers={"Authorization": f"Bearer {auth_tokens['patient_cairo']}"}
        )

        assert res.status_code == 422
        raw_detail = res.json().get("detail", [])
        assert len(raw_detail) >= 2

        # Normalize via UI presenter
        ui_errors = TriageUiPresenter.normalize_validation_errors(raw_detail)
        assert ui_errors["status"] == 422
        assert "spo2" in ui_errors["field_errors"]
        assert "temperature" in ui_errors["field_errors"]
        assert "تشبع الأكسجين بالدم" in ui_errors["html_alert"]
        assert "درجة حرارة الجسم" in ui_errors["html_alert"]

    def test_doctor_review_forbidden_for_patient_role(self, api_client, auth_tokens):
        """Patient attempting to sign off doctor review receives 403, formatted as RBAC barrier."""
        review_payload = {
            "primary_diagnosis_ar": "التهاب رئوي حاد",
            "clinical_notes": "يوصى بالمضاد الحيوي",
            "prescriptions": [
                {
                    "drug_name": "Azithromycin 500mg",
                    "dosage": "500mg",
                    "frequency_ar": "قرص يومياً",
                    "duration_days": 3
                }
            ]
        }

        res = api_client.post(
            "/api/v1/doctor/cases/case-999/review",
            json=review_payload,
            headers={"Authorization": f"Bearer {auth_tokens['patient_cairo']}"}
        )

        assert res.status_code == 403
        banner = TriageUiPresenter.format_access_denied_banner("INSUFFICIENT_PERMISSIONS", ["doctor", "super_admin"])
        assert "صلاحيات غير كافية" in banner["title_ar"]
        assert 'role="alert"' in banner["html_banner"]
