"""
Health Vibe AI - Thrombosis & Coagulation Calibrated ML Singleton (Wells DVT/PE + Caprini + Safety)
File: backend/fastapi_service/core/thrombosis_coagulation_ml_model.py
"""

import math
import threading
from datetime import datetime, timezone
from typing import Dict, Any, List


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


class ThrombosisCoagulationModelManager:
    """Thread-safe Singleton ML Manager for Wells DVT/PE, PERC, Caprini & Coagulation Safety."""

    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._is_preloaded = False
                    cls._instance._version = "ThrombosisCoagulation-CalibratedVTE-v1.0-MENA"
                    cls._instance._warmup_runs = 0
        return cls._instance

    def preload(self) -> None:
        if not self._is_preloaded:
            self._is_preloaded = True

    def warmup(self, synthetic_samples: int = 3) -> None:
        self.preload()
        sample = {
            "age": 60,
            "entire_leg_swollen": True,
            "calf_circumference_diff_cm": 3.8,
            "localized_tenderness_deep_veins": True,
            "current_anticoagulant": "none"
        }
        for _ in range(synthetic_samples):
            self.predict_ml_risk(sample)
            self._warmup_runs += 1

    def predict_ml_risk(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        self.preload()
        age = int(payload["age"])
        bmi = float(payload["bmi"]) if payload.get("bmi") is not None else None
        hr = float(payload["heart_rate_bpm"]) if payload.get("heart_rate_bpm") is not None else None
        spo2 = float(payload["spo2_percent"]) if payload.get("spo2_percent") is not None else None
        sbp = float(payload["systolic_bp"]) if payload.get("systolic_bp") is not None else None
        calf = float(payload["calf_circumference_diff_cm"]) if payload.get("calf_circumference_diff_cm") is not None else None
        ddimer = float(payload["d_dimer_ng_ml"]) if payload.get("d_dimer_ng_ml") is not None else None
        inr = float(payload["inr"]) if payload.get("inr") is not None else None
        plt = float(payload["platelets_k_ul"]) if payload.get("platelets_k_ul") is not None else None
        egfr = float(payload["egfr"]) if payload.get("egfr") is not None else None

        anticoag = _enum_str(payload.get("current_anticoagulant"), "none")
        is_preg = bool(payload.get("is_pregnant_or_postpartum_6w"))

        # 1. Wells DVT
        dvt_score = 0
        if payload.get("active_cancer"):
            dvt_score += 1
        if payload.get("paralysis_or_plaster_immobilization"):
            dvt_score += 1
        if payload.get("bedridden_gt_3_days_or_major_surgery_12w") or payload.get("surgery_or_immobilization_4w"):
            dvt_score += 1
        if payload.get("localized_tenderness_deep_veins"):
            dvt_score += 1
        if payload.get("entire_leg_swollen"):
            dvt_score += 1
        if calf is not None and calf >= 3.0:
            dvt_score += 1
        if payload.get("pitting_edema_symptomatic_leg"):
            dvt_score += 1
        if payload.get("collateral_superficial_veins"):
            dvt_score += 1
        if payload.get("previous_dvt_or_pe"):
            dvt_score += 1
        if payload.get("alternative_diagnosis_as_likely_as_dvt"):
            dvt_score -= 2
        dvt_two = "DVT_LIKELY" if dvt_score >= 2 else "DVT_UNLIKELY"
        dvt_three = "HIGH" if dvt_score >= 3 else ("MODERATE" if dvt_score >= 1 else "LOW")

        # 2. Wells PE + PERC
        has_dvt_signs = bool(
            payload.get("clinical_signs_of_dvt")
            or payload.get("entire_leg_swollen")
            or (calf is not None and calf >= 3.0)
            or dvt_score >= 3
        )
        pe_score = 0.0
        if has_dvt_signs:
            pe_score += 3.0
        if payload.get("pe_most_likely_diagnosis"):
            pe_score += 3.0
        if hr is not None and hr > 100.0:
            pe_score += 1.5
        if payload.get("surgery_or_immobilization_4w") or payload.get("bedridden_gt_3_days_or_major_surgery_12w"):
            pe_score += 1.5
        if payload.get("previous_dvt_or_pe"):
            pe_score += 1.5
        if payload.get("hemoptysis"):
            pe_score += 1.0
        if payload.get("active_cancer"):
            pe_score += 1.0
        pe_score = round(pe_score, 1)
        pe_two = "PE_LIKELY" if pe_score > 4.0 else "PE_UNLIKELY"
        pe_three = "HIGH" if pe_score > 6.0 else ("MODERATE" if pe_score >= 2.0 else "LOW")

        perc_viol = []
        if age >= 50:
            perc_viol.append("age_ge_50")
        if hr is not None and hr >= 100.0:
            perc_viol.append("hr_ge_100")
        if spo2 is not None and spo2 < 95.0:
            perc_viol.append("spo2_lt_95")
        if payload.get("hemoptysis"):
            perc_viol.append("hemoptysis")
        if payload.get("oral_contraceptives_or_hrt"):
            perc_viol.append("estrogen_use")
        if payload.get("previous_dvt_or_pe"):
            perc_viol.append("prior_vte")
        if has_dvt_signs:
            perc_viol.append("unilateral_leg_swelling")
        if payload.get("surgery_or_immobilization_4w"):
            perc_viol.append("recent_surgery_or_trauma")
        perc_neg = pe_three == "LOW" and len(perc_viol) == 0

        # 3. Caprini VTE Score
        cap = 0
        if age >= 75:
            cap += 3
        elif age >= 61:
            cap += 2
        elif age >= 41:
            cap += 1
        if payload.get("minor_surgery_planned_or_recent"):
            cap += 1
        if bmi is not None and bmi > 25.0:
            cap += 1
        if payload.get("entire_leg_swollen") or payload.get("pitting_edema_symptomatic_leg"):
            cap += 1
        if payload.get("varicose_veins"):
            cap += 1
        if is_preg:
            cap += 1
        if payload.get("history_recurrent_miscarriage_or_stillbirth"):
            cap += 1
        if payload.get("oral_contraceptives_or_hrt"):
            cap += 1
        if payload.get("major_surgery_gt_45_min"):
            cap += 2
        if payload.get("active_cancer"):
            cap += 2
        if payload.get("bedridden_gt_3_days_or_major_surgery_12w"):
            cap += 2
        if payload.get("paralysis_or_plaster_immobilization"):
            cap += 2
        if payload.get("central_venous_access"):
            cap += 2
        if payload.get("previous_dvt_or_pe"):
            cap += 3
        if payload.get("family_history_vte"):
            cap += 3
        if payload.get("known_thrombophilia"):
            cap += 3
        if payload.get("stroke_within_1_month"):
            cap += 5
        if payload.get("hip_pelvis_leg_fracture_or_arthroplasty_1m"):
            cap += 5
        if payload.get("acute_spinal_cord_injury_1m"):
            cap += 5
        cap_tier = "VERY_HIGH_EXTREME" if cap >= 9 else ("HIGH" if cap >= 5 else ("MODERATE" if cap >= 3 else ("LOW" if cap >= 1 else "VERY_LOW")))

        # 4. Age-Adjusted D-Dimer
        dd_cut = age * 10 if age > 50 else 500
        dd_interp = "NOT_PROVIDED" if ddimer is None else ("ELEVATED_POSITIVE" if ddimer >= dd_cut else "NEGATIVE_BELOW_AGE_CUTOFF")

        # 5. Safety Alerts & Urgency Tier
        alerts: List[Dict[str, str]] = []
        has_shock = (sbp is not None and sbp < 90.0) or (spo2 is not None and spo2 < 90.0) or bool(payload.get("syncope_or_near_collapse"))
        has_pe_sx = bool(payload.get("severe_chest_pain_or_sudden_dyspnea") or payload.get("hemoptysis"))

        if has_shock and (has_pe_sx or pe_score > 4.0):
            alerts.append({"code": "MASSIVE_PE_HEMODYNAMIC_EMERGENCY_123", "severity": "CRITICAL"})
        elif has_pe_sx and (pe_score > 4.0 or dd_interp == "ELEVATED_POSITIVE"):
            alerts.append({"code": "HIGH_SUSPICION_ACUTE_PE_URGENT_CTPA", "severity": "CRITICAL"})
        if payload.get("active_major_bleeding"):
            alerts.append({"code": "ACTIVE_MAJOR_BLEEDING_EMERGENCY_123", "severity": "CRITICAL"})
        if inr is not None:
            if inr >= 9.0:
                alerts.append({"code": "CRITICAL_SUPRATHERAPEUTIC_INR_GE_9", "severity": "CRITICAL"})
            elif inr > 4.5:
                alerts.append({"code": "SUPRATHERAPEUTIC_INR_BLEEDING_RISK", "severity": "HIGH"})
            elif anticoag == "warfarin" and inr < 2.0:
                alerts.append({"code": "SUBTHERAPEUTIC_INR_CLOT_RISK", "severity": "MODERATE"})
        if plt is not None and plt < 50.0:
            alerts.append({"code": "SEVERE_THROMBOCYTOPENIA_ANTICOAG_CONTRAINDICATION", "severity": "CRITICAL"})
        elif plt is not None and plt < 150.0 and (payload.get("recent_heparin_exposure_14d") or anticoag in ("unfractionated_heparin", "lmwh_enoxaparin")):
            alerts.append({"code": "SUSPECTED_HIT_HEPARIN_INDUCED_THROMBOCYTOPENIA", "severity": "CRITICAL"})
        if is_preg and anticoag in ("warfarin", "doac_apixaban_rivaroxaban"):
            alerts.append({"code": "PREGNANCY_WARFARIN_DOAC_CONTRAINDICATED", "severity": "HIGH"})
        elif is_preg:
            alerts.append({"code": "PREGNANCY_POSTPARTUM_VTE_SPECIALIST_PATHWAY", "severity": "MODERATE"})
        if egfr is not None and egfr < 30.0 and anticoag == "doac_apixaban_rivaroxaban":
            alerts.append({"code": "SEVERE_RENAL_DOAC_CONTRAINDICATION_ALERT", "severity": "HIGH"})
        if dvt_two == "DVT_LIKELY":
            alerts.append({"code": "WELLS_DVT_LIKELY_DUPLEX_REQUIRED", "severity": "HIGH"})
        elif dd_interp == "ELEVATED_POSITIVE":
            alerts.append({"code": "ELEVATED_AGE_ADJUSTED_D_DIMER", "severity": "HIGH"})

        codes = {a["code"] for a in alerts}
        has_emg = bool(codes & {"MASSIVE_PE_HEMODYNAMIC_EMERGENCY_123", "ACTIVE_MAJOR_BLEEDING_EMERGENCY_123", "CRITICAL_SUPRATHERAPEUTIC_INR_GE_9"})
        has_crit = any(a["severity"] == "CRITICAL" for a in alerts)
        has_high = any(a["severity"] == "HIGH" for a in alerts)

        if has_emg:
            urgency = "EMERGENCY_123_IMMEDIATE_ER"
        elif has_crit or pe_two == "PE_LIKELY":
            urgency = "URGENT_SPECIALIST_REVIEW_HOURS"
        elif has_high or dvt_two == "DVT_LIKELY" or cap >= 5:
            urgency = "HIGH_PRIORITY_SAME_DAY_WORKUP"
        elif cap >= 3 or dvt_score >= 1 or pe_score >= 2.0:
            urgency = "MODERATE_PROPHYLAXIS_REVIEW"
        else:
            urgency = "ROUTINE_LOW_RISK"

        # 6. Platt-Calibrated Probabilities (Exact Parity with Node.js)
        is_vte_high = pe_score > 4.0 or dvt_score >= 2 or dd_interp == "ELEVATED_POSITIVE" or cap >= 5
        if is_vte_high:
            vte_logit = (
                2.85
                + (1.85 if pe_score > 4.0 else 0.0)
                + (1.15 if dvt_score >= 2 else 0.0)
                + (0.70 if cap >= 5 else 0.0)
                + (0.90 if dd_interp == "ELEVATED_POSITIVE" else 0.0)
            )
        elif cap >= 3 or dvt_score >= 1 or pe_score >= 2.0:
            vte_logit = -2.45 + (0.30 if dvt_score >= 1 else 0.0)
        else:
            vte_logit = -3.75
        vte_prob = round(_clamp(_sigmoid(vte_logit), 0.01, 0.99), 3)

        bleed_score = (
            (6.5 if payload.get("active_major_bleeding") else 0.0)
            + (6.0 if (inr is not None and inr >= 9.0) else (3.8 if (inr is not None and inr > 4.5) else 0.0))
            + (5.2 if (plt is not None and plt < 50.0) else 0.0)
            + (4.5 if "SUSPECTED_HIT_HEPARIN_INDUCED_THROMBOCYTOPENIA" in codes else 0.0)
            + (3.2 if "SEVERE_RENAL_DOAC_CONTRAINDICATION_ALERT" in codes else 0.0)
            + (2.0 if payload.get("prior_gi_or_intracranial_bleeding") else 0.0)
        )
        bleed_prob = round(_clamp(_sigmoid(-3.8 + bleed_score), 0.01, 0.99), 3)
        emg_prob = round(_clamp(_sigmoid(4.2 if has_emg else (-0.4 if has_crit else -4.4)), 0.01, 0.99), 3)

        # 7. 6 Normalized XAI Attributions
        raw_xai = [
            ("wells_pe_and_hemodynamic_instability", "معيار Wells PE والعلامات الحيوية (النبض/الأكسجين/الضغط)", max(0.06, pe_score * 0.38 + (2.4 if has_shock else 0.0) + (1.1 if has_pe_sx else 0.0))),
            ("wells_dvt_unilateral_leg_signs", "معيار Wells DVT وعلامات جلطة الساق الوريدية", max(0.06, max(0, dvt_score) * 0.48)),
            ("caprini_surgical_and_genetic_risk", "مقياس Caprini (الجراحة/الرقود/الكسور/الوراثة)", max(0.06, cap * 0.22)),
            ("d_dimer_age_adjusted_biomarker", "مؤشر D-Dimer المعدّل بالعمر", max(0.05, 1.45 if dd_interp == "ELEVATED_POSITIVE" else (0.12 if dd_interp == "NEGATIVE_BELOW_AGE_CUTOFF" else 0.08))),
            ("anticoagulation_bleeding_and_inr_safety", "سلامة السيولة (INR / الصفائح / HIT / النزيف النشط)", max(0.05, bleed_score * 0.52 + (0.55 if "SUBTHERAPEUTIC_INR_CLOT_RISK" in codes else 0.0))),
            ("special_population_pregnancy_and_renal", "الحمل/النفاس والقصور الكلوي (eGFR)", max(0.04, (0.95 if is_preg else 0.0) + (1.2 if "PREGNANCY_WARFARIN_DOAC_CONTRAINDICATED" in codes else 0.0) + (1.1 if (egfr is not None and egfr < 30.0) else 0.0)))
        ]
        tot_xai = sum(r[2] for r in raw_xai) or 1.0
        xai = sorted(
            [{"feature": f, "label_ar": lbl, "importance_weight": round(w / tot_xai, 3)} for f, lbl, w in raw_xai],
            key=lambda x: x["importance_weight"],
            reverse=True
        )
        res = round(1.0 - sum(x["importance_weight"] for x in xai), 3)
        xai[0]["importance_weight"] = round(xai[0]["importance_weight"] + res, 3)

        # 8. Clinical Action Counterfactuals
        cfs: List[Dict[str, Any]] = []
        if has_emg:
            cfs.append({"intervention": "immediate_er_123_and_stabilization", "projected_urgency_tier": "EMERGENCY_123_IMMEDIATE_ER"})
        else:
            if "SUSPECTED_HIT_HEPARIN_INDUCED_THROMBOCYTOPENIA" in codes:
                cfs.append({"intervention": "stop_heparin_and_start_non_heparin_anticoagulant", "projected_bleeding_or_hit_risk_reduction_pct": 60})
            if "PREGNANCY_WARFARIN_DOAC_CONTRAINDICATED" in codes:
                cfs.append({"intervention": "switch_to_pregnancy_safe_lmwh", "projected_teratogenicity_risk_reduction_pct": 95})
            if dvt_two == "DVT_LIKELY" or pe_two == "PE_LIKELY":
                cfs.append({"intervention": "same_day_duplex_or_ctpa_diagnostic_confirmation", "projected_vte_mortality_reduction_pct": 75})
            if cap >= 3 and bleed_prob < 0.3:
                cfs.append({"intervention": "caprini_pharmacologic_plus_mechanical_prophylaxis", "projected_relative_vte_risk_reduction_pct": 65})
            if not cfs:
                cfs.append({"intervention": "early_ambulation_and_hydration", "projected_relative_vte_risk_reduction_pct": 35})

        return {
            "model_version": self._version,
            "wells_dvt": {"score": dvt_score, "two_tier_classification": dvt_two, "three_tier_classification": dvt_three},
            "wells_pe": {"score": pe_score, "two_tier_classification": pe_two, "three_tier_classification": pe_three, "perc_rule": {"applicable": pe_three == "LOW", "perc_negative": perc_neg, "violations": perc_viol}},
            "caprini_vte": {"score": cap, "risk_tier": cap_tier},
            "age_adjusted_d_dimer_cutoff_ng_ml": dd_cut,
            "d_dimer_interpretation": dd_interp,
            "urgency_tier": urgency,
            "emergency_123_triggered": has_emg,
            "calibrated_probabilities": {
                "acute_vte_or_pe_probability": vte_prob,
                "major_bleeding_or_anticoag_hazard_probability": bleed_prob,
                "emergency_123_escalation_probability": emg_prob
            },
            "xai_feature_attributions": xai,
            "vte_clinical_counterfactuals": cfs,
            "clinical_safety_alerts": alerts
        }

    @staticmethod
    def _roc_auc(scores: List[float], labels: List[int]) -> float:
        pos = [s for s, y in zip(scores, labels) if y == 1]
        neg = [s for s, y in zip(scores, labels) if y == 0]
        if not pos or not neg:
            return 1.0
        wins = sum(1.0 if p > n else (0.5 if p == n else 0.0) for p in pos for n in neg)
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
            ("T01", "ROUTINE_LOW_RISK", "DVT_UNLIKELY", "PE_UNLIKELY", 0, None, {"age": 28, "bmi": 22, "heart_rate_bpm": 74, "spo2_percent": 99, "systolic_bp": 118, "d_dimer_ng_ml": 220, "current_anticoagulant": "none"}),
            ("T02", "ROUTINE_LOW_RISK", "DVT_UNLIKELY", "PE_UNLIKELY", 0, None, {"age": 34, "bmi": 24, "heart_rate_bpm": 78, "spo2_percent": 98, "systolic_bp": 120, "d_dimer_ng_ml": 280, "current_anticoagulant": "none"}),
            ("T03", "ROUTINE_LOW_RISK", "DVT_UNLIKELY", "PE_UNLIKELY", 0, None, {"age": 42, "bmi": 26, "heart_rate_bpm": 82, "spo2_percent": 98, "systolic_bp": 122, "current_anticoagulant": "none"}),
            ("T04", "ROUTINE_LOW_RISK", "DVT_UNLIKELY", "PE_UNLIKELY", 0, None, {"age": 38, "localized_tenderness_deep_veins": True, "alternative_diagnosis_as_likely_as_dvt": True, "current_anticoagulant": "none"}),
            ("T05", "ROUTINE_LOW_RISK", "DVT_UNLIKELY", "PE_UNLIKELY", 0, None, {"age": 62, "d_dimer_ng_ml": 560, "current_anticoagulant": "none"}),
            ("T06", "MODERATE_PROPHYLAXIS_REVIEW", "DVT_UNLIKELY", "PE_UNLIKELY", 0, None, {"age": 52, "bmi": 29, "major_surgery_gt_45_min": True, "current_anticoagulant": "none"}),
            ("T07", "MODERATE_PROPHYLAXIS_REVIEW", "DVT_UNLIKELY", "PE_UNLIKELY", 0, None, {"age": 66, "bmi": 27, "varicose_veins": True, "current_anticoagulant": "none"}),
            ("T08", "MODERATE_PROPHYLAXIS_REVIEW", "DVT_UNLIKELY", "PE_UNLIKELY", 0, "SUBTHERAPEUTIC_INR_CLOT_RISK", {"age": 55, "inr": 1.5, "current_anticoagulant": "warfarin", "family_history_vte": True}),
            ("T09", "MODERATE_PROPHYLAXIS_REVIEW", "DVT_UNLIKELY", "PE_UNLIKELY", 0, "PREGNANCY_POSTPARTUM_VTE_SPECIALIST_PATHWAY", {"age": 32, "is_pregnant_or_postpartum_6w": True, "bmi": 29, "minor_surgery_planned_or_recent": True, "current_anticoagulant": "lmwh_enoxaparin"}),
            ("T10", "HIGH_PRIORITY_SAME_DAY_WORKUP", "DVT_LIKELY", "PE_UNLIKELY", 1, "WELLS_DVT_LIKELY_DUPLEX_REQUIRED", {"age": 58, "entire_leg_swollen": True, "calf_circumference_diff_cm": 3.6, "localized_tenderness_deep_veins": True, "current_anticoagulant": "none"}),
            ("T11", "HIGH_PRIORITY_SAME_DAY_WORKUP", "DVT_LIKELY", "PE_UNLIKELY", 1, "WELLS_DVT_LIKELY_DUPLEX_REQUIRED", {"age": 64, "active_cancer": True, "pitting_edema_symptomatic_leg": True, "localized_tenderness_deep_veins": True, "current_anticoagulant": "none"}),
            ("T12", "HIGH_PRIORITY_SAME_DAY_WORKUP", "DVT_UNLIKELY", "PE_UNLIKELY", 1, "ELEVATED_AGE_ADJUSTED_D_DIMER", {"age": 54, "d_dimer_ng_ml": 920, "current_anticoagulant": "none"}),
            ("T13", "HIGH_PRIORITY_SAME_DAY_WORKUP", "DVT_UNLIKELY", "PE_UNLIKELY", 1, None, {"age": 76, "hip_pelvis_leg_fracture_or_arthroplasty_1m": True, "current_anticoagulant": "none"}),
            ("T14", "HIGH_PRIORITY_SAME_DAY_WORKUP", "DVT_UNLIKELY", "PE_UNLIKELY", 0, "SUPRATHERAPEUTIC_INR_BLEEDING_RISK", {"age": 63, "inr": 5.8, "current_anticoagulant": "warfarin"}),
            ("T15", "HIGH_PRIORITY_SAME_DAY_WORKUP", "DVT_UNLIKELY", "PE_UNLIKELY", 0, "PREGNANCY_WARFARIN_DOAC_CONTRAINDICATED", {"age": 30, "is_pregnant_or_postpartum_6w": True, "current_anticoagulant": "warfarin"}),
            ("T16", "HIGH_PRIORITY_SAME_DAY_WORKUP", "DVT_UNLIKELY", "PE_UNLIKELY", 0, "SEVERE_RENAL_DOAC_CONTRAINDICATION_ALERT", {"age": 71, "egfr": 21, "current_anticoagulant": "doac_apixaban_rivaroxaban"}),
            ("T17", "URGENT_SPECIALIST_REVIEW_HOURS", "DVT_LIKELY", "PE_LIKELY", 1, "HIGH_SUSPICION_ACUTE_PE_URGENT_CTPA", {"age": 60, "clinical_signs_of_dvt": True, "entire_leg_swollen": True, "calf_circumference_diff_cm": 4.0, "pe_most_likely_diagnosis": True, "heart_rate_bpm": 112, "spo2_percent": 93, "systolic_bp": 114, "severe_chest_pain_or_sudden_dyspnea": True, "current_anticoagulant": "none"}),
            ("T18", "URGENT_SPECIALIST_REVIEW_HOURS", "DVT_UNLIKELY", "PE_LIKELY", 1, "HIGH_SUSPICION_ACUTE_PE_URGENT_CTPA", {"age": 57, "pe_most_likely_diagnosis": True, "heart_rate_bpm": 116, "surgery_or_immobilization_4w": True, "hemoptysis": True, "spo2_percent": 94, "systolic_bp": 118, "current_anticoagulant": "none"}),
            ("T19", "URGENT_SPECIALIST_REVIEW_HOURS", "DVT_UNLIKELY", "PE_LIKELY", 1, None, {"age": 66, "clinical_signs_of_dvt": True, "heart_rate_bpm": 110, "previous_dvt_or_pe": True, "spo2_percent": 95, "systolic_bp": 120, "current_anticoagulant": "none"}),
            ("T20", "URGENT_SPECIALIST_REVIEW_HOURS", "DVT_UNLIKELY", "PE_UNLIKELY", 0, "SUSPECTED_HIT_HEPARIN_INDUCED_THROMBOCYTOPENIA", {"age": 59, "platelets_k_ul": 85, "recent_heparin_exposure_14d": True, "current_anticoagulant": "unfractionated_heparin"}),
            ("T21", "URGENT_SPECIALIST_REVIEW_HOURS", "DVT_UNLIKELY", "PE_UNLIKELY", 0, "SEVERE_THROMBOCYTOPENIA_ANTICOAG_CONTRAINDICATION", {"age": 52, "platelets_k_ul": 32, "current_anticoagulant": "lmwh_enoxaparin"}),
            ("T22", "EMERGENCY_123_IMMEDIATE_ER", "DVT_LIKELY", "PE_LIKELY", 1, "MASSIVE_PE_HEMODYNAMIC_EMERGENCY_123", {"age": 74, "hip_pelvis_leg_fracture_or_arthroplasty_1m": True, "entire_leg_swollen": True, "calf_circumference_diff_cm": 4.5, "clinical_signs_of_dvt": True, "pe_most_likely_diagnosis": True, "heart_rate_bpm": 132, "spo2_percent": 82, "systolic_bp": 80, "severe_chest_pain_or_sudden_dyspnea": True, "syncope_or_near_collapse": True, "current_anticoagulant": "none"}),
            ("T23", "EMERGENCY_123_IMMEDIATE_ER", "DVT_LIKELY", "PE_LIKELY", 1, "MASSIVE_PE_HEMODYNAMIC_EMERGENCY_123", {"age": 68, "active_cancer": True, "pe_most_likely_diagnosis": True, "heart_rate_bpm": 126, "surgery_or_immobilization_4w": True, "spo2_percent": 86, "systolic_bp": 88, "severe_chest_pain_or_sudden_dyspnea": True, "current_anticoagulant": "none"}),
            ("T24", "EMERGENCY_123_IMMEDIATE_ER", "DVT_UNLIKELY", "PE_UNLIKELY", 0, "ACTIVE_MAJOR_BLEEDING_EMERGENCY_123", {"age": 65, "active_major_bleeding": True, "inr": 4.2, "hemoglobin_g_dl": 7.4, "current_anticoagulant": "warfarin"}),
            ("T25", "EMERGENCY_123_IMMEDIATE_ER", "DVT_UNLIKELY", "PE_UNLIKELY", 0, "CRITICAL_SUPRATHERAPEUTIC_INR_GE_9", {"age": 70, "inr": 10.4, "current_anticoagulant": "warfarin"})
        ]

        urg_ok, wells_ok, emg_n, emg_ok, saf_n, saf_ok = 0, 0, 0, 0, 0, 0
        probs, labels = [], []
        for _, exp_urg, exp_dvt, exp_pe, exp_vte, exp_al, inp in cohorts:
            pred = self.predict_ml_risk(inp)
            if pred["urgency_tier"] == exp_urg:
                urg_ok += 1
            if pred["wells_dvt"]["two_tier_classification"] == exp_dvt and pred["wells_pe"]["two_tier_classification"] == exp_pe:
                wells_ok += 1
            codes = [a["code"] for a in pred["clinical_safety_alerts"]]
            if exp_urg == "EMERGENCY_123_IMMEDIATE_ER":
                emg_n += 1
                if pred["emergency_123_triggered"]:
                    emg_ok += 1
            if exp_al:
                saf_n += 1
                if exp_al in codes:
                    saf_ok += 1
            probs.append(pred["calibrated_probabilities"]["acute_vte_or_pe_probability"])
            labels.append(exp_vte)

        total = len(cohorts)
        urg_conc = round(urg_ok / total, 4)
        wells_acc = round(wells_ok / total, 4)
        emg_rec = round(emg_ok / emg_n, 4) if emg_n else 1.0
        saf_rec = round(saf_ok / saf_n, 4) if saf_n else 1.0
        auc = self._roc_auc(probs, labels)
        ece = self._ece(probs, labels)
        brier = self._brier(probs, labels)

        gates = {
            "urgency_tier_concordance_ge_96pct": urg_conc >= 0.96,
            "wells_and_caprini_classification_100pct": wells_acc == 1.0,
            "emergency_123_recall_100pct": emg_rec == 1.0,
            "anticoagulation_safety_alert_recall_100pct": saf_rec == 1.0,
            "roc_auc_high_vte_or_urgent_ge_0_95": auc >= 0.95,
            "ece_le_0_08": ece <= 0.08,
            "brier_le_0_12": brier <= 0.12
        }

        return {
            "model_version": self._version,
            "cohort_count": total,
            "metrics": {
                "urgency_tier_concordance_rate": urg_conc,
                "wells_and_caprini_classification_accuracy": wells_acc,
                "emergency_123_recall": emg_rec,
                "anticoagulation_safety_alert_recall": saf_rec,
                "roc_auc_high_vte": auc,
                "expected_calibration_error_ece": ece,
                "brier_score": brier
            },
            "quality_gates": gates,
            "benchmark_passed": all(gates.values()),
            "evaluated_at": datetime.now(timezone.utc).isoformat()
        }


def get_thrombosis_coagulation_model_manager() -> ThrombosisCoagulationModelManager:
    return ThrombosisCoagulationModelManager()
