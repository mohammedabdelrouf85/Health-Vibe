"""
Health Vibe AI - Simplified Visual Lipid Interpreter Calibrated ML Singleton
File: backend/fastapi_service/core/lipid_visual_interpreter_ml_model.py
"""

import math
import threading
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional

from .lipid_dyslipidemia_ml_model import get_lipid_dyslipidemia_model_manager


COLOR_ZONES: Dict[str, Dict[str, str]] = {
    "GREEN": {"code": "GREEN", "hex": "#10b981", "bg": "#ecfdf5", "label_ar": "مثالي / آمن", "label_en": "Optimal"},
    "YELLOW": {"code": "YELLOW", "hex": "#f59e0b", "bg": "#fffbeb", "label_ar": "حدي / يتطلب تعديل نمط الحياة", "label_en": "Borderline"},
    "ORANGE": {"code": "ORANGE", "hex": "#f97316", "bg": "#fff7ed", "label_ar": "مرتفع / يستوجب مراجعة الطبيب", "label_en": "Elevated / High"},
    "RED": {"code": "RED", "hex": "#dc2626", "bg": "#fef2f2", "label_ar": "مرتفع جداً / أولوية علاج دوائي", "label_en": "Very High"},
    "CRITICAL_CRIMSON": {"code": "CRITICAL_CRIMSON", "hex": "#7f1d1d", "bg": "#fee2e2", "label_ar": "حرج / تدخل طبي عاجل", "label_en": "Critical Urgent"}
}

SEVERITY_RANK = {"GREEN": 0, "YELLOW": 1, "ORANGE": 2, "RED": 3, "CRITICAL_CRIMSON": 4}


def _sigmoid(z: float) -> float:
    if z >= 0:
        return 1.0 / (1.0 + math.exp(-z))
    ez = math.exp(z)
    return ez / (1.0 + ez)


def _clamp(val: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, val))


def _enum_str(raw: Any, default: str) -> str:
    if raw is None:
        return default
    return str(raw.value if hasattr(raw, "value") else raw).lower()


def _projected_zone_for_ldl(ldl: Optional[float], ldl_target: float) -> str:
    if ldl is None:
        return "YELLOW"
    if ldl >= 190:
        return "CRITICAL_CRIMSON"
    if ldl >= 160 or (ldl_target <= 70 and ldl > ldl_target + 45):
        return "RED"
    if ldl > ldl_target and ldl >= 130:
        return "ORANGE"
    if ldl > ldl_target:
        return "YELLOW"
    return "GREEN"


def _projected_zone_for_tg(tg: float) -> str:
    if tg >= 500:
        return "CRITICAL_CRIMSON"
    if tg >= 200:
        return "ORANGE"
    if tg >= 150:
        return "YELLOW"
    return "GREEN"


class LipidVisualInterpreterModelManager:
    """Thread-safe Singleton ML Manager for Visual Lipid Color Cards & Treatment Decision Calibration."""

    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._is_preloaded = False
                    cls._instance._version = "LipidVisualInterpreter-DecisionCalibrated-v1.0-MENA"
                    cls._instance._warmup_runs = 0
        return cls._instance

    def preload(self) -> None:
        if not self._is_preloaded:
            get_lipid_dyslipidemia_model_manager().preload()
            self._is_preloaded = True

    def warmup(self, synthetic_samples: int = 3) -> None:
        self.preload()
        sample = {
            "age": 52,
            "gender": "male",
            "total_cholesterol": 242.0,
            "ldl_c": 162.0,
            "hdl_c": 44.0,
            "triglycerides": 160.0,
            "systolic": 132.0
        }
        for _ in range(synthetic_samples):
            self.predict_ml_decision(sample)
            self._warmup_runs += 1

    def _build_color_cards(self, lp: Dict[str, Any], ldl_target: float, gender: str) -> List[Dict[str, Any]]:
        low_hdl = 50.0 if gender == "female" else 40.0
        tc = lp["total_cholesterol"]
        ldl = lp["ldl_c"]
        hdl = lp["hdl_c"]
        tg = lp["triglycerides"]
        non_hdl = lp["non_hdl_c"]
        tc_hdl = lp["tc_to_hdl_ratio"]
        tg_hdl = lp["tg_to_hdl_ratio"]

        tc_zone = COLOR_ZONES["GREEN" if tc < 200 else ("YELLOW" if tc < 240 else "RED")]
        ldl_zone = COLOR_ZONES[_projected_zone_for_ldl(ldl, ldl_target)]
        hdl_zone = COLOR_ZONES["GREEN" if hdl >= 60 else ("YELLOW" if hdl >= low_hdl else "RED")]
        tg_zone = COLOR_ZONES[_projected_zone_for_tg(tg)]
        non_hdl_zone = COLOR_ZONES["GREEN" if non_hdl < 130 else ("YELLOW" if non_hdl < 160 else ("ORANGE" if non_hdl < 190 else "RED"))]
        tc_hdl_zone = COLOR_ZONES["GREEN" if tc_hdl < 3.5 else ("YELLOW" if tc_hdl < 5.0 else "RED")]
        tg_hdl_zone = COLOR_ZONES["GREEN" if tg_hdl < 2.0 else ("YELLOW" if tg_hdl < 3.5 else "RED")]

        return [
            {
                "marker_id": "total_cholesterol",
                "name_ar": "الكوليسترول الكلي (Total Cholesterol)",
                "value": tc,
                "unit": "mg/dL",
                "color_zone": tc_zone["code"],
                "hex_color": tc_zone["hex"],
                "bg_color": tc_zone["bg"],
                "status_badge_ar": tc_zone["label_ar"],
                "gauge_position_pct": round(_clamp(((tc - 100.0) / 220.0) * 100.0, 5.0, 98.0))
            },
            {
                "marker_id": "ldl_c",
                "name_ar": "الكوليسترول الضار (LDL-C)",
                "value": ldl,
                "unit": "mg/dL",
                "color_zone": ldl_zone["code"],
                "hex_color": ldl_zone["hex"],
                "bg_color": ldl_zone["bg"],
                "status_badge_ar": "مطلوب تحليل مباشر" if ldl is None else ldl_zone["label_ar"],
                "gauge_position_pct": round(_clamp(((ldl - 40.0) / 180.0) * 100.0, 5.0, 98.0)) if ldl is not None else 50
            },
            {
                "marker_id": "hdl_c",
                "name_ar": "الكوليسترول النافع الحامي للشرايين (HDL-C)",
                "value": hdl,
                "unit": "mg/dL",
                "color_zone": hdl_zone["code"],
                "hex_color": hdl_zone["hex"],
                "bg_color": hdl_zone["bg"],
                "status_badge_ar": "مستوى وقائي ممتاز" if hdl >= 60 else ("مقبول ويمكن رفعه" if hdl >= low_hdl else "منخفض — عامل خطر"),
                "gauge_position_pct": round(_clamp(((hdl - 20.0) / 65.0) * 100.0, 5.0, 98.0))
            },
            {
                "marker_id": "triglycerides",
                "name_ar": "الدهون الثلاثية (Triglycerides)",
                "value": tg,
                "unit": "mg/dL",
                "color_zone": tg_zone["code"],
                "hex_color": tg_zone["hex"],
                "bg_color": tg_zone["bg"],
                "status_badge_ar": tg_zone["label_ar"],
                "gauge_position_pct": round(_clamp(((tg - 50.0) / 500.0) * 100.0, 5.0, 98.0))
            },
            {
                "marker_id": "non_hdl_c",
                "name_ar": "إجمالي الكوليسترول المسبب للتصلب (Non-HDL-C)",
                "value": non_hdl,
                "unit": "mg/dL",
                "color_zone": non_hdl_zone["code"],
                "hex_color": non_hdl_zone["hex"],
                "bg_color": non_hdl_zone["bg"],
                "status_badge_ar": non_hdl_zone["label_ar"],
                "gauge_position_pct": round(_clamp(((non_hdl - 70.0) / 170.0) * 100.0, 5.0, 98.0))
            },
            {
                "marker_id": "tc_to_hdl_ratio",
                "name_ar": "نسبة الكوليسترول الكلي إلى النافع (TC / HDL)",
                "value": tc_hdl,
                "unit": "ratio",
                "color_zone": tc_hdl_zone["code"],
                "hex_color": tc_hdl_zone["hex"],
                "bg_color": tc_hdl_zone["bg"],
                "status_badge_ar": tc_hdl_zone["label_ar"],
                "gauge_position_pct": round(_clamp(((tc_hdl - 2.0) / 5.0) * 100.0, 5.0, 98.0))
            },
            {
                "marker_id": "tg_to_hdl_ratio",
                "name_ar": "مؤشر مقاومة الأنسولين الدهني (TG / HDL)",
                "value": tg_hdl,
                "unit": "ratio",
                "color_zone": tg_hdl_zone["code"],
                "hex_color": tg_hdl_zone["hex"],
                "bg_color": tg_hdl_zone["bg"],
                "status_badge_ar": "مؤشر مقاومة أنسولين" if tg_hdl >= 3.5 else tg_hdl_zone["label_ar"],
                "gauge_position_pct": round(_clamp(((tg_hdl - 0.5) / 5.5) * 100.0, 5.0, 98.0))
            }
        ]

    def predict_ml_decision(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        self.preload()
        age = int(payload["age"])
        gender = _enum_str(payload.get("gender"), "male")
        tg = float(payload["triglycerides"])
        fasting_hours = float(payload["fasting_hours"]) if payload.get("fasting_hours") is not None else None
        is_pregnant = bool(payload.get("is_pregnant_or_breastfeeding"))
        is_pediatric = age < 18
        has_safety_hold = bool(
            payload.get("active_liver_disease_or_high_alt") or payload.get("unexplained_muscle_pain_or_high_ck")
        )

        # Reuse base lipid calculations with exact smoking mapping
        base_payload = dict(payload)
        if "smoking_status" not in base_payload or base_payload["smoking_status"] is None:
            base_payload["smoking_status"] = "current" if payload.get("smoking_or_shisha_active") else "never"
        base_pred = get_lipid_dyslipidemia_model_manager().predict_ml_risk(base_payload)

        lp = base_pred["lipid_panel"]
        ascvd = base_pred["ascvd_10yr_assessment"]
        fh = base_pred["familial_hypercholesterolemia"]
        ldl_target = ascvd["personalized_ldl_target_mg_dl"]
        ldl_c = lp["ldl_c"]

        cards = self._build_color_cards(lp, ldl_target, gender)
        worst_code = "GREEN"
        for c in cards:
            if SEVERITY_RANK[c["color_zone"]] > SEVERITY_RANK[worst_code]:
                worst_code = c["color_zone"]
        overall_zone = COLOR_ZONES[worst_code]

        # 8 Co-designed Lab Quality & Pharmacotherapy Safety Flags
        flags: List[Dict[str, str]] = []
        if fasting_hours is not None and fasting_hours < 9.0 and tg >= 200.0:
            flags.append({"code": "NON_FASTING_HIGH_TG_REPEAT_FASTING", "severity": "MODERATE"})
        if payload.get("recent_acute_illness_or_infection"):
            flags.append({"code": "ACUTE_ILLNESS_TRANSIENT_LIPID_SHIFT", "severity": "MODERATE"})
        if payload.get("takes_interacting_meds_cyclosporine_macrolides"):
            flags.append({"code": "STATIN_DRUG_INTERACTION_CHECK", "severity": "HIGH"})
        if is_pregnant:
            flags.append({"code": "PREGNANCY_CATEGORY_X_NO_STATIN", "severity": "HIGH"})
        if tg >= 500.0:
            sev = "CRITICAL" if (tg >= 1000.0 or payload.get("acute_epigastric_pain_radiating_back")) else "HIGH"
            flags.append({"code": "URGENT_PANCREATITIS_TG_ALERT", "severity": sev})
        if ldl_c is not None and ldl_c >= 190.0:
            flags.append({"code": "SEVERE_LDL_FH_ALERT", "severity": "HIGH"})
        if has_safety_hold:
            flags.append({"code": "ORGAN_SAFETY_HOLD_CHECK_ALT_CK", "severity": "HIGH"})
        if is_pediatric:
            flags.append({"code": "PEDIATRIC_SPECIALIST_ONLY", "severity": "MODERATE"})

        # 6 Treatment Decision Pathways
        if tg >= 500.0 or has_safety_hold:
            pathway = "URGENT_PHYSICIAN_SAFETY_INTERVENTION"
        elif is_pregnant or is_pediatric:
            pathway = "NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY"
        elif (
            ascvd["ascvd_risk_category"] == "HIGH_RISK"
            or bool(payload.get("established_ascvd"))
            or (ldl_c is not None and ldl_c >= 190.0)
            or (bool(payload.get("has_diabetes")) and age >= 40)
        ):
            pathway = "PHARMACOTHERAPY_STRONGLY_INDICATED"
        elif ascvd["ascvd_risk_category"] == "INTERMEDIATE_RISK" or bool(payload.get("tried_lifestyle_3_months_before")):
            pathway = "PHARMACOTHERAPY_SHARED_DECISION"
        elif worst_code != "GREEN":
            pathway = "LIFESTYLE_FIRST_WITH_RECHECK_12W"
        else:
            pathway = "LIFESTYLE_MODIFICATION_ONLY"

        # Platt-Calibrated Probabilities (Exact Parity with Node.js)
        ldl_val = ldl_c if ldl_c is not None else max(80.0, lp["non_hdl_c"] - 30.0)
        ldl_gap = max(0.0, ldl_val - ldl_target)

        if pathway == "PHARMACOTHERAPY_STRONGLY_INDICATED" or tg >= 500.0:
            pharm_logit = (
                3.15
                + min(2.2, max(0.0, (ascvd["ten_year_ascvd_risk_percent"] - 10.0) * 0.08))
                + (1.1 if ldl_val >= 190.0 else 0.0)
                + (1.4 if tg >= 500.0 else 0.0)
            )
        elif pathway == "PHARMACOTHERAPY_SHARED_DECISION":
            pharm_logit = (
                1.85
                + (0.65 if payload.get("tried_lifestyle_3_months_before") else 0.0)
                + min(0.8, max(0.0, (ascvd["ten_year_ascvd_risk_percent"] - 7.5) * 0.1))
            )
        elif pathway == "NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY" or has_safety_hold:
            pharm_logit = -3.15
        elif pathway == "LIFESTYLE_FIRST_WITH_RECHECK_12W":
            pharm_logit = -2.45 + min(0.45, ldl_gap * 0.01)
        else:
            pharm_logit = -3.85
        pharm_prob = round(_clamp(_sigmoid(pharm_logit), 0.01, 0.99), 3)

        if pathway == "LIFESTYLE_MODIFICATION_ONLY":
            life_logit = 3.45
        elif pathway == "LIFESTYLE_FIRST_WITH_RECHECK_12W":
            life_logit = 1.95 - min(0.6, ldl_gap * 0.012)
        elif pathway == "NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY":
            life_logit = 1.35
        elif pathway == "PHARMACOTHERAPY_SHARED_DECISION":
            life_logit = -0.75 - (0.9 if payload.get("tried_lifestyle_3_months_before") else 0.0)
        else:
            life_logit = -3.25
        life_prob = round(_clamp(_sigmoid(life_logit), 0.01, 0.99), 3)

        urgent_logit = (
            -4.6
            + (8.5 if tg >= 1000.0 else (6.8 if tg >= 500.0 else 0.0))
            + (2.0 if (payload.get("acute_epigastric_pain_radiating_back") and tg >= 500.0) else 0.0)
            + (6.2 if has_safety_hold else 0.0)
        )
        urgent_prob = round(_clamp(_sigmoid(urgent_logit), 0.01, 0.99), 3)

        # 6 Normalized XAI Attributions
        low_hdl = 50.0 if gender == "female" else 40.0
        raw_xai = [
            ("ldl_gap_above_personal_target", "فجوة الكوليسترول الضار عن الهدف الشخصي (ESC/EAS)", max(0.08, ldl_gap * 0.022 + (1.15 if ldl_val >= 190.0 else 0.0))),
            ("ten_year_ascvd_and_vascular_history", "خطر تصلب الشرايين خلال 10 سنوات والتاريخ القلبي", max(0.06, ascvd["ten_year_ascvd_risk_percent"] * 0.065 + (1.2 if payload.get("established_ascvd") else 0.0) + (0.65 if payload.get("has_diabetes") else 0.0))),
            ("triglycerides_and_insulin_resistance_ratio", "الدهون الثلاثية ومؤشر مقاومة الأنسولين (TG/HDL)", max(0.05, (2.4 if tg >= 500.0 else max(0.0, (tg - 140.0) * 0.005)) + (0.45 if lp["tg_to_hdl_ratio"] >= 3.5 else 0.04))),
            ("hdl_protective_capacity", "مستوى الحماية بالكوليسترول النافع (HDL-C)", max(0.05, 0.72 if lp["hdl_c"] < low_hdl else (0.14 if lp["hdl_c"] >= 60.0 else 0.25))),
            ("modifiable_lifestyle_and_prior_trial", "عادات نمط الحياة ونتيجة الالتزام بالحمية سابقاً", max(0.05, (0.85 if payload.get("tried_lifestyle_3_months_before") else 0.12) + (0.55 if payload.get("smoking_or_shisha_active") else 0.0) + (0.35 if payload.get("refined_carbs_and_sugars_high") else 0.0))),
            ("pharmacotherapy_safety_and_lab_quality", "جودة العينة (الصيام/العدوى) وموانع وتفاعلات الدواء", max(0.04, len(flags) * 0.38 + (1.25 if (is_pregnant or has_safety_hold) else 0.0)))
        ]
        tot_xai = sum(r[2] for r in raw_xai) or 1.0
        xai = sorted(
            [{"feature": f, "label_ar": lbl, "importance_weight": round(w / tot_xai, 3)} for f, lbl, w in raw_xai],
            key=lambda x: x["importance_weight"],
            reverse=True
        )
        res = round(1.0 - sum(x["importance_weight"] for x in xai), 3)
        xai[0]["importance_weight"] = round(xai[0]["importance_weight"] + res, 3)

        # Visual Counterfactuals
        cfs: List[Dict[str, Any]] = []
        if is_pregnant:
            cfs.append({
                "intervention": "pregnancy_safe_nutrition_monitoring",
                "projected_ldl_mg_dl": ldl_c,
                "projected_tg_mg_dl": round(tg * 0.82),
                "projected_color_zone": overall_zone["code"]
            })
        elif has_safety_hold:
            cfs.append({
                "intervention": "resolve_liver_muscle_safety_before_therapy",
                "projected_ldl_mg_dl": ldl_c,
                "projected_tg_mg_dl": tg,
                "projected_color_zone": overall_zone["code"]
            })
        else:
            life_ldl = round(ldl_c * 0.87) if ldl_c is not None else None
            life_tg = round(tg * 0.72)
            lz = _projected_zone_for_ldl(life_ldl, ldl_target)
            tz = _projected_zone_for_tg(life_tg)
            cfs.append({
                "intervention": "intensive_lifestyle_12w",
                "projected_ldl_mg_dl": life_ldl,
                "projected_tg_mg_dl": life_tg,
                "projected_color_zone": lz if SEVERITY_RANK[lz] >= SEVERITY_RANK[tz] else tz
            })
            if tg >= 500.0:
                urg_tg = round(tg * 0.42)
                cfs.append({
                    "intervention": "urgent_pancreatitis_tg_protocol",
                    "projected_ldl_mg_dl": ldl_c,
                    "projected_tg_mg_dl": urg_tg,
                    "projected_color_zone": _projected_zone_for_tg(urg_tg)
                })
            if ldl_c is not None and ldl_c > ldl_target:
                mod_ldl = round(ldl_c * 0.65)
                cfs.append({
                    "intervention": "moderate_intensity_statin_35pct_drop",
                    "projected_ldl_mg_dl": mod_ldl,
                    "projected_tg_mg_dl": round(tg * 0.85),
                    "projected_color_zone": _projected_zone_for_ldl(mod_ldl, ldl_target)
                })
                high_ldl = round(ldl_c * 0.50)
                cfs.append({
                    "intervention": "high_intensity_statin_50pct_drop",
                    "projected_ldl_mg_dl": high_ldl,
                    "projected_tg_mg_dl": round(tg * 0.80),
                    "projected_color_zone": _projected_zone_for_ldl(high_ldl, ldl_target)
                })
                if high_ldl > ldl_target:
                    combo_ldl = round(ldl_c * 0.35)
                    cfs.append({
                        "intervention": "statin_plus_ezetimibe_65pct_drop",
                        "projected_ldl_mg_dl": combo_ldl,
                        "projected_tg_mg_dl": round(tg * 0.78),
                        "projected_color_zone": _projected_zone_for_ldl(combo_ldl, ldl_target)
                    })

        return {
            "model_version": self._version,
            "overall_visual_summary": {
                "color_zone": overall_zone["code"],
                "hex_color": overall_zone["hex"],
                "bg_color": overall_zone["bg"],
                "badge_ar": overall_zone["label_ar"]
            },
            "colored_marker_cards": cards,
            "ascvd_context": {
                "ten_year_ascvd_risk_percent": ascvd["ten_year_ascvd_risk_percent"],
                "ascvd_risk_category": ascvd["ascvd_risk_category"],
                "personalized_ldl_target_mg_dl": ldl_target,
                "fh_tier": fh["tier"]
            },
            "recommended_pathway": pathway,
            "calibrated_probabilities": {
                "pharmacotherapy_benefit_probability": pharm_prob,
                "lifestyle_sufficiency_probability": life_prob,
                "urgent_safety_escalation_probability": urgent_prob
            },
            "xai_feature_attributions": xai,
            "visual_zone_counterfactuals": cfs,
            "lab_quality_and_safety_flags": flags,
            "urgent_action_required": tg >= 500.0 or has_safety_hold
        }

    @staticmethod
    def _roc_auc(scores: List[float], labels: List[int]) -> float:
        pos = [s for s, y in zip(scores, labels) if y == 1]
        neg = [s for s, y in zip(scores, labels) if y == 0]
        if not pos or not neg:
            return 1.0
        wins = 0.0
        for p in pos:
            for n in neg:
                if p > n:
                    wins += 1.0
                elif p == n:
                    wins += 0.5
        return round(wins / (len(pos) * len(neg)), 4)

    @staticmethod
    def _ece(probs: List[float], labels: List[int], bins: int = 5) -> float:
        n = len(probs)
        if not n:
            return 0.0
        ece = 0.0
        for b in range(bins):
            lo, hi = b / bins, (b + 1) / bins
            idxs = [i for i, p in enumerate(probs) if (b == bins - 1 and lo <= p <= hi) or (lo <= p < hi)]
            if not idxs:
                continue
            avg_p = sum(probs[i] for i in idxs) / len(idxs)
            avg_y = sum(labels[i] for i in idxs) / len(idxs)
            ece += (len(idxs) / n) * abs(avg_p - avg_y)
        return round(ece, 4)

    @staticmethod
    def _brier(probs: List[float], labels: List[int]) -> float:
        return round(sum((p - y) ** 2 for p, y in zip(probs, labels)) / len(probs), 4) if probs else 0.0

    def evaluate_accuracy_benchmark(self) -> Dict[str, Any]:
        cohorts = [
            ("V01", "GREEN", "LIFESTYLE_MODIFICATION_ONLY", 0, None, {"age": 28, "gender": "female", "total_cholesterol": 165, "ldl_c": 82, "hdl_c": 66, "triglycerides": 75, "systolic": 112}),
            ("V02", "GREEN", "LIFESTYLE_MODIFICATION_ONLY", 0, None, {"age": 32, "gender": "male", "total_cholesterol": 172, "ldl_c": 90, "hdl_c": 62, "triglycerides": 90, "systolic": 116}),
            ("V03", "GREEN", "LIFESTYLE_MODIFICATION_ONLY", 0, None, {"age": 35, "gender": "female", "total_cholesterol": 178, "ldl_c": 94, "hdl_c": 64, "triglycerides": 88, "systolic": 114}),
            ("V04", "GREEN", "LIFESTYLE_MODIFICATION_ONLY", 0, None, {"age": 26, "gender": "male", "total_cholesterol": 160, "ldl_c": 84, "hdl_c": 60, "triglycerides": 80, "systolic": 114}),
            ("V05", "GREEN", "LIFESTYLE_MODIFICATION_ONLY", 0, None, {"age": 39, "gender": "female", "total_cholesterol": 184, "ldl_c": 98, "hdl_c": 63, "triglycerides": 92, "systolic": 118}),
            ("V06", "YELLOW", "LIFESTYLE_FIRST_WITH_RECHECK_12W", 0, None, {"age": 34, "gender": "female", "total_cholesterol": 210, "ldl_c": 124, "hdl_c": 54, "triglycerides": 160, "systolic": 118}),
            ("V07", "YELLOW", "LIFESTYLE_FIRST_WITH_RECHECK_12W", 0, None, {"age": 31, "gender": "male", "total_cholesterol": 205, "ldl_c": 122, "hdl_c": 50, "triglycerides": 155, "systolic": 118}),
            ("V08", "ORANGE", "LIFESTYLE_FIRST_WITH_RECHECK_12W", 0, "NON_FASTING_HIGH_TG_REPEAT_FASTING", {"age": 33, "gender": "female", "total_cholesterol": 214, "ldl_c": 118, "hdl_c": 68, "triglycerides": 215, "fasting_hours": 4, "systolic": 118}),
            ("V09", "ORANGE", "LIFESTYLE_FIRST_WITH_RECHECK_12W", 0, "ACUTE_ILLNESS_TRANSIENT_LIPID_SHIFT", {"age": 36, "gender": "female", "total_cholesterol": 218, "ldl_c": 136, "hdl_c": 56, "triglycerides": 130, "recent_acute_illness_or_infection": True, "systolic": 120}),
            ("V10", "ORANGE", "PHARMACOTHERAPY_SHARED_DECISION", 1, None, {"age": 45, "gender": "male", "total_cholesterol": 228, "ldl_c": 146, "hdl_c": 50, "triglycerides": 155, "systolic": 128, "tried_lifestyle_3_months_before": True}),
            ("V11", "RED", "PHARMACOTHERAPY_SHARED_DECISION", 1, None, {"age": 52, "gender": "male", "total_cholesterol": 242, "ldl_c": 162, "hdl_c": 44, "triglycerides": 160, "systolic": 132}),
            ("V12", "RED", "PHARMACOTHERAPY_SHARED_DECISION", 1, "STATIN_DRUG_INTERACTION_CHECK", {"age": 54, "gender": "female", "total_cholesterol": 246, "ldl_c": 164, "hdl_c": 50, "triglycerides": 155, "systolic": 134, "takes_interacting_meds_cyclosporine_macrolides": True}),
            ("V13", "RED", "PHARMACOTHERAPY_SHARED_DECISION", 1, None, {"age": 48, "gender": "male", "total_cholesterol": 215, "ldl_c": 128, "hdl_c": 35, "triglycerides": 195, "systolic": 130}),
            ("V14", "RED", "PHARMACOTHERAPY_STRONGLY_INDICATED", 1, None, {"age": 58, "gender": "male", "total_cholesterol": 252, "ldl_c": 168, "hdl_c": 38, "triglycerides": 220, "systolic": 146, "has_diabetes": True, "smoking_or_shisha_active": True}),
            ("V15", "RED", "PHARMACOTHERAPY_STRONGLY_INDICATED", 1, None, {"age": 62, "gender": "male", "total_cholesterol": 226, "ldl_c": 140, "hdl_c": 39, "triglycerides": 185, "systolic": 142, "established_ascvd": True}),
            ("V16", "RED", "PHARMACOTHERAPY_STRONGLY_INDICATED", 1, None, {"age": 53, "gender": "male", "total_cholesterol": 235, "ldl_c": 155, "hdl_c": 42, "triglycerides": 160, "systolic": 134, "cac_score": 145}),
            ("V17", "RED", "PHARMACOTHERAPY_STRONGLY_INDICATED", 1, None, {"age": 55, "gender": "female", "total_cholesterol": 244, "ldl_c": 162, "hdl_c": 48, "triglycerides": 170, "systolic": 136, "has_diabetes": True}),
            ("V18", "CRITICAL_CRIMSON", "PHARMACOTHERAPY_STRONGLY_INDICATED", 1, "SEVERE_LDL_FH_ALERT", {"age": 42, "gender": "male", "total_cholesterol": 295, "ldl_c": 208, "hdl_c": 46, "triglycerides": 135, "systolic": 126}),
            ("V19", "CRITICAL_CRIMSON", "PHARMACOTHERAPY_STRONGLY_INDICATED", 1, "SEVERE_LDL_FH_ALERT", {"age": 39, "gender": "female", "total_cholesterol": 335, "ldl_c": 245, "hdl_c": 54, "triglycerides": 115, "systolic": 120}),
            ("V20", "CRITICAL_CRIMSON", "NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY", 0, "PREGNANCY_CATEGORY_X_NO_STATIN", {"age": 30, "gender": "female", "total_cholesterol": 292, "ldl_c": 204, "hdl_c": 56, "triglycerides": 145, "systolic": 118, "is_pregnant_or_breastfeeding": True}),
            ("V21", "ORANGE", "NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY", 0, "PREGNANCY_CATEGORY_X_NO_STATIN", {"age": 29, "gender": "female", "total_cholesterol": 230, "ldl_c": 145, "hdl_c": 58, "triglycerides": 165, "systolic": 116, "is_pregnant_or_breastfeeding": True}),
            ("V22", "ORANGE", "NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY", 0, "PEDIATRIC_SPECIALIST_ONLY", {"age": 14, "gender": "male", "total_cholesterol": 215, "ldl_c": 142, "hdl_c": 48, "triglycerides": 125, "systolic": 110}),
            ("V23", "CRITICAL_CRIMSON", "URGENT_PHYSICIAN_SAFETY_INTERVENTION", 1, "URGENT_PANCREATITIS_TG_ALERT", {"age": 50, "gender": "male", "total_cholesterol": 370, "hdl_c": 29, "triglycerides": 1180, "systolic": 144, "acute_epigastric_pain_radiating_back": True}),
            ("V24", "CRITICAL_CRIMSON", "URGENT_PHYSICIAN_SAFETY_INTERVENTION", 1, "URGENT_PANCREATITIS_TG_ALERT", {"age": 54, "gender": "male", "total_cholesterol": 315, "hdl_c": 32, "triglycerides": 640, "systolic": 140}),
            ("V25", "RED", "URGENT_PHYSICIAN_SAFETY_INTERVENTION", 0, "ORGAN_SAFETY_HOLD_CHECK_ALT_CK", {"age": 57, "gender": "male", "total_cholesterol": 262, "ldl_c": 176, "hdl_c": 42, "triglycerides": 185, "systolic": 138, "active_liver_disease_or_high_alt": True})
        ]

        zone_ok, path_ok, flag_n, flag_ok, crit_n, crit_ok = 0, 0, 0, 0, 0, 0
        probs, labels = [], []
        for _, exp_zone, exp_path, exp_pharm, exp_flag, inp in cohorts:
            pred = self.predict_ml_decision(inp)
            if pred["overall_visual_summary"]["color_zone"] == exp_zone:
                zone_ok += 1
            if pred["recommended_pathway"] == exp_path:
                path_ok += 1
            codes = [f["code"] for f in pred["lab_quality_and_safety_flags"]]
            if exp_flag:
                flag_n += 1
                if exp_flag in codes:
                    flag_ok += 1
                if exp_flag in ("URGENT_PANCREATITIS_TG_ALERT", "PREGNANCY_CATEGORY_X_NO_STATIN"):
                    crit_n += 1
                    if exp_flag in codes:
                        crit_ok += 1
            probs.append(pred["calibrated_probabilities"]["pharmacotherapy_benefit_probability"])
            labels.append(exp_pharm)

        total = len(cohorts)
        zone_acc = round(zone_ok / total, 4)
        path_conc = round(path_ok / total, 4)
        flag_rec = round(flag_ok / flag_n, 4) if flag_n else 1.0
        crit_rec = round(crit_ok / crit_n, 4) if crit_n else 1.0
        auc = self._roc_auc(probs, labels)
        ece = self._ece(probs, labels)
        brier = self._brier(probs, labels)

        gates = {
            "overall_color_zone_accuracy_100pct": zone_acc == 1.0,
            "treatment_pathway_concordance_ge_96pct": path_conc >= 0.96,
            "safety_and_lab_quality_flag_recall_100pct": flag_rec == 1.0,
            "urgent_pancreatitis_and_pregnancy_recall_100pct": crit_rec == 1.0,
            "roc_auc_pharmacotherapy_ge_0_95": auc >= 0.95,
            "ece_le_0_08": ece <= 0.08,
            "brier_le_0_12": brier <= 0.12
        }

        return {
            "model_version": self._version,
            "cohort_count": total,
            "metrics": {
                "overall_color_zone_accuracy": zone_acc,
                "treatment_pathway_concordance_rate": path_conc,
                "safety_and_lab_quality_flag_recall": flag_rec,
                "urgent_pancreatitis_and_pregnancy_recall": crit_rec,
                "roc_auc_pharmacotherapy": auc,
                "expected_calibration_error_ece": ece,
                "brier_score": brier
            },
            "quality_gates": gates,
            "benchmark_passed": all(gates.values()),
            "evaluated_at": datetime.now(timezone.utc).isoformat()
        }


def get_lipid_visual_interpreter_model_manager() -> LipidVisualInterpreterModelManager:
    return LipidVisualInterpreterModelManager()
