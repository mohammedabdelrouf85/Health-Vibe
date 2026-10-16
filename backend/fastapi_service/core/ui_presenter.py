"""
Health Vibe AI - FastAPI UI Presenter & Clinical Presentation Layer
Version: 1.0.0 | High-Assurance Clinical Ergonomics

Provides standardized, accessible (WCAG 2.1 AA compliant) UI presentation structures
for the Deterministic Triage Engine outputs, physiological validation errors (422),
RBAC and cross-tenant isolation barriers (403), and accessible loading states.
"""

from typing import Dict, Any, List, Optional
import html


class TriageUiPresenter:
    """Formats clinical triage scores, validation errors, and security barriers for UI consumers."""

    URGENCY_METADATA = {
        "critical": {
            "label_ar": "حرج للغاية — يستدعي التدخل الفوري",
            "label_en": "Critical - Immediate Intervention Required",
            "icon": "🚨",
            "badge_class": "hv-badge-critical",
            "bg_color": "#fef2f2",
            "text_color": "#991b1b",
            "border_color": "#f87171",
            "aria_label": "تصنيف الخطورة: حرج للغاية، يتطلب تدخلاً طبياً عاجلاً",
            "is_emergency": True,
            "emergency_number": "123"
        },
        "urgent": {
            "label_ar": "عاجل — فحص سريري سريع",
            "label_en": "Urgent - Rapid Clinical Review",
            "icon": "⚠️",
            "badge_class": "hv-badge-urgent",
            "bg_color": "#fff7ed",
            "text_color": "#c2410c",
            "border_color": "#fb923c",
            "aria_label": "تصنيف الخطورة: عاجل، يتطلب فحصاً سريرياً سريعاً",
            "is_emergency": False,
            "emergency_number": None
        },
        "moderate": {
            "label_ar": "متوسط — متابعة واستشارة خلال 24 ساعة",
            "label_en": "Moderate - Review within 24h",
            "icon": "🟡",
            "badge_class": "hv-badge-moderate",
            "bg_color": "#fefce8",
            "text_color": "#854d0e",
            "border_color": "#facc15",
            "aria_label": "تصنيف الخطورة: متوسط، ينصح بالاستشارة الطبية خلال 24 ساعة",
            "is_emergency": False,
            "emergency_number": None
        },
        "low": {
            "label_ar": "مستقر — رعاية ذاتية ومراقبة منزلية",
            "label_en": "Low - Stable / Home Care",
            "icon": "🟢",
            "badge_class": "hv-badge-low",
            "bg_color": "#f0fdf4",
            "text_color": "#166534",
            "border_color": "#4ade80",
            "aria_label": "تصنيف الخطورة: مستقر، المؤشرات الحيوية ضمن النطاق المقبول",
            "is_emergency": False,
            "emergency_number": None
        }
    }

    PHYSIOLOGICAL_FIELD_MAP = {
        "spo2": {
            "label_ar": "تشبع الأكسجين بالدم (SpO2)",
            "normal_range": "95% - 100%",
            "valid_bounds": "50% - 100%",
            "guidance_ar": "تأكد من تثبيت مستشعر مقياس التأكسج النبضي بشكل محكم ونظيف على طرف الإصبع دون وجود طلاء أظافر."
        },
        "temperature": {
            "label_ar": "درجة حرارة الجسم (°C)",
            "normal_range": "36.5°C - 37.5°C",
            "valid_bounds": "34.0°C - 43.0°C",
            "guidance_ar": "يرجى قياس الحرارة باستخدام مقياس حرارة طبي رقمي مع الانتظار لدقيقة واحدة لضمان دقة القراءة."
        },
        "respiratory_rate": {
            "label_ar": "معدل التنفس (نفس/دقيقة)",
            "normal_range": "12 - 20 نفس/دقيقة",
            "valid_bounds": "8 - 60 نفس/دقيقة",
            "guidance_ar": "قم بحساب عدد مرات ارتفاع الصدر خلال دقيقة كاملة والمريض في وضع الراحة والاسترخاء."
        },
        "heart_rate": {
            "label_ar": "معدل ضربات القلب (نبضة/دقيقة)",
            "normal_range": "60 - 100 نبضة/دقيقة",
            "valid_bounds": "30 - 220 نبضة/دقيقة",
            "guidance_ar": "قس نبض الشريان الكعبري عند المعصم أو عبر المقياس النبضي الرقمي بعد 5 دقائق من الراحة."
        },
        "blood_pressure_systolic": {
            "label_ar": "ضغط الدم الانقباضي (مم زئبق)",
            "normal_range": "90 - 120 مم زئبق",
            "valid_bounds": "60 - 260 مم زئبق",
            "guidance_ar": "ضع حزام جهاز ضغط الدم على مستوى القلب وتأكد من استرخاء الذراع وعدم التحدث أثناء القياس."
        },
        "blood_pressure_diastolic": {
            "label_ar": "ضغط الدم الانبساطي (مم زئبق)",
            "normal_range": "60 - 80 مم زئبق",
            "valid_bounds": "40 - 160 مم زئبق",
            "guidance_ar": "تأكد من عدم تناول الكافيين أو التدخين قبل قياس ضغط الدم بنصف ساعة على الأقل."
        },
        "notes": {
            "label_ar": "الملاحظات السريرية للمريض",
            "normal_range": "نص وصفي موجز",
            "valid_bounds": "الحد الأقصى 1000 حرف",
            "guidance_ar": "يرجى اختصار الملاحظات وتجنب تجاوز 1000 حرف لضمان سرعة المعالجة والحماية من فيض البيانات."
        },
        "patient_notes": {
            "label_ar": "الملاحظات السريرية للمريض",
            "normal_range": "نص وصفي موجز",
            "valid_bounds": "الحد الأقصى 1000 حرف",
            "guidance_ar": "يرجى اختصار الملاحظات وتجنب تجاوز 1000 حرف لضمان سرعة المعالجة والحماية من فيض البيانات."
        }
    }

    TRIAGE_PIPELINE_STEPS = [
        {"id": "vitals_check", "title_ar": "فحص وتدقيق المؤشرات الحيوية"},
        {"id": "hypoxemia_eval", "title_ar": "تقييم نقص التأكسج ومعدل الأكسجين"},
        {"id": "red_flags_scan", "title_ar": "مسح علامات الخطورة السريرية وألم الصدر"},
        {"id": "trajectory_analysis", "title_ar": "تحليل المسار الطولي لتشبع الأكسجين"},
        {"id": "recommendation_ready", "title_ar": "إعداد التوصيات والإجراءات السريرية"}
    ]

    @classmethod
    def present_triage_card(cls, triage_result: Dict[str, Any], assessment_id: Optional[str] = None) -> Dict[str, Any]:
        """Presents a complete, accessible triage result model with HTML and semantic tokens."""
        urgency = triage_result.get("urgency_level", "low").lower()
        meta = cls.URGENCY_METADATA.get(urgency, cls.URGENCY_METADATA["low"])
        score = triage_result.get("score", 0)
        critical_flags = triage_result.get("critical_flags", [])
        clinical_action = triage_result.get("clinical_action", "المتابعة والمراقبة")
        spo2_trend_data = triage_result.get("spo2_trend") or {}

        # Parse longitudinal trend direction
        delta_spo2 = spo2_trend_data.get("delta_spo2")
        trend_status_ar = spo2_trend_data.get("status_ar", "التقييم الأول المسجل")
        if delta_spo2 is not None:
            if delta_spo2 <= -3.0:
                trend_direction = "deteriorating"
                trend_icon = "📉"
            elif delta_spo2 >= 3.0:
                trend_direction = "improving"
                trend_icon = "📈"
            else:
                trend_direction = "stable"
                trend_icon = "📊"
        else:
            trend_direction = "baseline"
            trend_icon = "ℹ️"

        # Safe HTML escaping for user inputs / actions
        safe_action = html.escape(clinical_action)
        safe_assessment_id = html.escape(assessment_id or "N/A")

        flags_html = ""
        if critical_flags:
            flags_items = "".join([f"<li>{html.escape(f)}</li>" for f in critical_flags])
            flags_html = f"""
            <div class="hv-triage-critical-flags" role="alert" style="background-color: #fee2e2; border: 1px solid #ef4444; border-radius: 8px; padding: 12px 16px; margin: 12px 0; color: #7f1d1d;">
                <div style="display: flex; align-items: center; gap: 8px; font-weight: bold; margin-bottom: 6px;">
                    <span>🚨</span> <span>مؤشرات خطورة سريرية حرجة تم رصدها:</span>
                </div>
                <ul style="margin: 0; padding-right: 24px; font-size: 13px;">
                    {flags_items}
                </ul>
            </div>
            """

        trend_html = ""
        if spo2_trend_data:
            current_val = spo2_trend_data.get("current_spo2", 0)
            prev_val = spo2_trend_data.get("previous_spo2")
            prev_text = f" (السابق: {prev_val}%)" if prev_val is not None else ""
            delta_text = f" ({delta_spo2:+.1f}%)" if delta_spo2 is not None else ""
            trend_html = f"""
            <div class="hv-triage-trend-badge" style="display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 20px; background-color: #f1f5f9; color: #334155; font-size: 13px; margin-top: 8px;">
                <span>{trend_icon}</span>
                <span>المسار التراكمي: <strong>{html.escape(trend_status_ar)}</strong>{delta_text}{prev_text}</span>
            </div>
            """

        emergency_btn_html = ""
        if meta["is_emergency"]:
            emergency_btn_html = f"""
            <a href="tel:123" class="hv-btn-emergency" style="display: inline-block; background-color: #dc2626; color: #ffffff; padding: 10px 20px; border-radius: 8px; font-weight: bold; text-decoration: none; margin-top: 12px; box-shadow: 0 2px 4px rgba(220, 38, 38, 0.3);">
                📞 الاتصال بالطوارئ فوراً (123)
            </a>
            """

        html_card = f"""
        <article class="hv-triage-card {meta['badge_class']}" role="region" aria-label="{meta['aria_label']}" style="background-color: {meta['bg_color']}; border: 2px solid {meta['border_color']}; border-radius: 12px; padding: 20px; margin-bottom: 20px; color: {meta['text_color']};">
            <header style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="font-size: 28px;" aria-hidden="true">{meta['icon']}</span>
                    <div>
                        <h3 style="margin: 0; font-size: 18px; font-weight: bold;">{meta['label_ar']}</h3>
                        <span style="font-size: 12px; opacity: 0.85;">معرف التقييم: {safe_assessment_id}</span>
                    </div>
                </div>
                <div style="text-align: left;">
                    <div style="font-size: 26px; font-weight: 900; line-height: 1;">{score}<span style="font-size: 14px; font-weight: normal;"> / 100</span></div>
                    <span style="font-size: 11px; text-transform: uppercase;">مؤشر الخطورة</span>
                </div>
            </header>
            
            {flags_html}
            
            <div class="hv-triage-action" style="margin-top: 14px; padding-top: 12px; border-top: 1px dashed {meta['border_color']};">
                <div style="font-size: 14px; font-weight: 600; margin-bottom: 4px;">الإجراء السريري الموصى به:</div>
                <div style="font-size: 15px; line-height: 1.5;">{safe_action}</div>
                {emergency_btn_html}
            </div>
            
            {trend_html}
        </article>
        """.strip()

        return {
            "score": score,
            "urgency_level": urgency,
            "meta": meta,
            "critical_flags": critical_flags,
            "has_critical_flags": len(critical_flags) > 0,
            "clinical_action": safe_action,
            "emergency_phone": meta["emergency_number"],
            "spo2_trend": {
                "current_spo2": spo2_trend_data.get("current_spo2"),
                "previous_spo2": spo2_trend_data.get("previous_spo2"),
                "delta_spo2": delta_spo2,
                "status_ar": trend_status_ar,
                "direction": trend_direction,
                "icon": trend_icon
            },
            "rendered_html": html_card
        }

    @classmethod
    def render_loading_state(cls, active_step_id: str = "vitals_check") -> Dict[str, Any]:
        """Produces accessible loading state metadata and skeleton HTML for the triage process."""
        steps = []
        is_past = True
        found_active = False

        for s in cls.TRIAGE_PIPELINE_STEPS:
            if s["id"] == active_step_id:
                status = "active"
                is_past = False
                found_active = True
            elif is_past:
                status = "done"
            else:
                status = "pending"
            steps.append({
                "id": s["id"],
                "title_ar": s["title_ar"],
                "status": status
            })

        if not found_active and steps:
            steps[0]["status"] = "active"

        steps_html = "".join([
            f"""
            <li style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px; color: {'#16a34a' if s['status'] == 'done' else ('#2563eb' if s['status'] == 'active' else '#94a3b8')}; font-weight: {'bold' if s['status'] == 'active' else 'normal'};">
                <span>{'✓' if s['status'] == 'done' else ('🔄' if s['status'] == 'active' else '○')}</span>
                <span>{s['title_ar']}</span>
            </li>
            """ for s in steps
        ])

        html_skeleton = f"""
        <div class="hv-triage-loading" role="status" aria-busy="true" aria-live="polite" style="padding: 24px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; text-align: right;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
                <div class="hv-spinner" style="width: 24px; height: 24px; border: 3px solid #cbd5e1; border-top-color: #2563eb; border-radius: 50%; animation: hvSpin 1s linear infinite;"></div>
                <h4 style="margin: 0; font-size: 16px; color: #1e293b;">جاري حساب مؤشر الخطورة السريرية والفرز الذكي...</h4>
            </div>
            <ul style="list-style: none; padding: 0; margin: 0; font-size: 13px;">
                {steps_html}
            </ul>
            <div style="height: 12px; width: 100%; background: #e2e8f0; border-radius: 6px; margin-top: 16px; overflow: hidden;">
                <div style="height: 100%; width: 65%; background: #3b82f6; animation: hvPulse 1.5s infinite;"></div>
            </div>
        </div>
        """.strip()

        return {
            "aria_busy": True,
            "role": "status",
            "active_step_id": active_step_id,
            "steps": steps,
            "html_skeleton": html_skeleton
        }

    @classmethod
    def normalize_validation_errors(cls, pydantic_errors: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Normalizes Pydantic 422 errors into localized Arabic clinical guidance per field."""
        field_errors = {}
        error_items_html = []

        for err in pydantic_errors:
            loc = err.get("loc", [])
            # Extract last field name, ignoring wrapper names like 'body' or 'vital_signs'
            field_name = str(loc[-1]) if loc else "unknown"
            meta = cls.PHYSIOLOGICAL_FIELD_MAP.get(field_name, {
                "label_ar": field_name,
                "normal_range": "غير محدد",
                "valid_bounds": "غير محدد",
                "guidance_ar": "يرجى التحقق من القيمة المدخلة وإعادة المحاولة."
            })

            err_type = err.get("type", "")
            raw_msg = err.get("msg", "")

            # Formulate friendly Arabic message
            if "greater_than_equal" in err_type or "greater_than" in err_type:
                msg_ar = f"القيمة المدخلة لـ {meta['label_ar']} منخفضة جداً وغير مقبولة سريرياً. النطاق المسموح: {meta['valid_bounds']}."
            elif "less_than_equal" in err_type or "less_than" in err_type:
                msg_ar = f"القيمة المدخلة لـ {meta['label_ar']} مرتفعة جداً وغير منطقية فسيولوجياً. النطاق المسموح: {meta['valid_bounds']}."
            elif "string_too_long" in err_type:
                msg_ar = f"طول النص المدخل في {meta['label_ar']} تجاوز الحد المسموح (1000 حرف كحد أقصى)."
            else:
                msg_ar = f"قيمة {meta['label_ar']} غير صالحة ({raw_msg})."

            field_errors[field_name] = {
                "label_ar": meta["label_ar"],
                "normal_range": meta["normal_range"],
                "valid_bounds": meta["valid_bounds"],
                "guidance_ar": meta["guidance_ar"],
                "message_ar": msg_ar,
                "raw_type": err_type
            }

            error_items_html.append(f"""
            <li style="margin-bottom: 8px;">
                <strong>{html.escape(meta['label_ar'])}:</strong> {html.escape(msg_ar)}
                <div style="font-size: 12px; color: #7f1d1d; margin-top: 2px;">💡 إرشاد سريري: {html.escape(meta['guidance_ar'])}</div>
            </li>
            """)

        all_errors_html = "".join(error_items_html)
        html_alert = f"""
        <div class="hv-validation-alert" role="alert" aria-live="assertive" style="background-color: #fef2f2; border: 2px solid #ef4444; border-radius: 10px; padding: 16px 20px; color: #991b1b; margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 8px; font-weight: bold; font-size: 15px; margin-bottom: 10px;">
                <span style="font-size: 20px;">⚠️</span>
                <span>تعذر اعتماد البيانات السريرية — يرجى تصحيح المؤشرات التالية:</span>
            </div>
            <ul style="margin: 0; padding-right: 24px; font-size: 13px; line-height: 1.6;">
                {all_errors_html}
            </ul>
        </div>
        """.strip()

        return {
            "success": False,
            "status": 422,
            "code": "VALIDATION_ERROR",
            "field_errors": field_errors,
            "total_errors": len(field_errors),
            "html_alert": html_alert
        }

    @classmethod
    def format_access_denied_banner(cls, error_code: str, required_roles: Optional[List[str]] = None, clinic_id: Optional[str] = None) -> Dict[str, Any]:
        """Formats 403 authorization barriers and cross-tenant isolation blocks."""
        if error_code == "CROSS_TENANT_BREACH":
            title_ar = "حظر وصول أمني — انتهاك لعزل العيادات (Cross-Tenant Breach)"
            message_ar = "البيانات السريرية المطلوبة تتبع منشأة طبية أخرى، ولا يسمح بالاطلاع عليها وفقاً لسياسات العزل وسيادة البيانات الطبية."
            remediation_ar = "تأكد من تسجيل الدخول بحساب مصرح له داخل نفس العيادة أو راجع مدير النظام المركزي."
            icon = "🏢🔒"
        elif error_code == "PATIENT_SANDBOX_VIOLATION":
            title_ar = "حظر أمني — عزل صندوق المرضى (Patient Sandbox Violation)"
            message_ar = "لا يمكن لحساب المريض الوصول إلى بيانات أو ملفات مريض آخر حفاظاً على الخصوصية الطبية."
            remediation_ar = "يرجى استخدام الحساب الشخصي الصحيح للاطلاع على تقييماتك المعتمدة فقط."
            icon = "👤🔒"
        else:
            roles_text = "، ".join(required_roles) if required_roles else "المصرح لهم فقط"
            title_ar = "صلاحيات غير كافية (Insufficient Permissions)"
            message_ar = f"هذه الشاشة مخصصة للأدوار التالية: ({roles_text}). دورك الحالي لا يخولك تنفيذ هذا الإجراء."
            remediation_ar = "يرجى التبديل إلى حساب الطبيب أو الممارس الصحي المعتمد."
            icon = "🛡️🚫"

        html_banner = f"""
        <div class="hv-forbidden-banner" role="alert" style="background-color: #fef2f2; border: 2px solid #b91c1c; border-radius: 10px; padding: 18px 22px; color: #7f1d1d; margin-bottom: 20px;">
            <div style="display: flex; align-items: flex-start; gap: 12px;">
                <span style="font-size: 26px;">{icon}</span>
                <div style="flex: 1;">
                    <h4 style="margin: 0 0 6px 0; font-size: 16px; font-weight: bold; color: #991b1b;">{title_ar}</h4>
                    <p style="margin: 0 0 8px 0; font-size: 13px; line-height: 1.5;">{message_ar}</p>
                    <div style="font-size: 12px; background: #fee2e2; padding: 8px 12px; border-radius: 6px; border-right: 4px solid #dc2626;">
                        <strong>💡 التوجيه:</strong> {remediation_ar}
                    </div>
                </div>
            </div>
        </div>
        """.strip()

        return {
            "success": False,
            "status": 403,
            "code": error_code,
            "title_ar": title_ar,
            "message_ar": message_ar,
            "remediation_ar": remediation_ar,
            "html_banner": html_banner
        }
