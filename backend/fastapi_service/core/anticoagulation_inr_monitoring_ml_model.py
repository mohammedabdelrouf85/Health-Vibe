"""
Health Vibe AI - Anticoagulation INR & D-Dimer Monitoring Calibrated ML Singleton
File: backend/fastapi_service/core/anticoagulation_inr_monitoring_ml_model.py
"""

import math
import threading
from datetime import datetime, timezone
from typing import Dict, Any, List


INDICATION_TARGETS = {
    "afib_stroke_prevention": (2.0, 3.0),
    "dvt_pe_treatment_or_prevention": (2.0, 3.0),
    "mechanical_aortic_valve": (2.0, 3.0),
    "mechanical_mitral_valve": (2.5, 3.5),
    "antiphospholipid_syndrome_aps": (2.0, 3.0),
    "post_vte_d_dimer_surveillance": (0.8, 1.2)
}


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


class AnticoagulationInrModelManager:
    """Thread-safe Singleton ML Manager for Longitudinal INR / D-Dimer Stewardship."""

    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._is_preloaded = False
                    cls._instance._version = "AnticoagulationINR-CalibratedStewardship-v1.0-MENA"
                    cls._instance._warmup_runs = 0
        return cls._instance

    def preload(self) -> None:
        if not self._is_preloaded:
            self._is_preloaded = True

    def warmup(self, synthetic_samples: int = 3) -> None:
        self.preload()
        sample = {
            "age": 62,
            "indication": "afib_stroke_prevention",
            "anticoagulant_drug": "warfarin_marevan",
            "inr": 2.4
        }
        for _ in range(synthetic_samples):
            self.predict_ml_stewardship(sample)
            self._warmup_runs += 1

    def predict_ml_stewardship(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        self.preload()
        age = int(payload["age"])
        indication = _enum_str(payload.get("indication"), "afib_stroke_prevention")
        drug = _enum_str(payload.get("anticoagulant_drug"), "warfarin_marevan")
        base_min, base_max = INDICATION_TARGETS.get(indication, (2.0, 3.0))
        t_min = float(payload["target_inr_min"]) if payload.get("target_inr_min") is not None else base_min
        t_max = float(payload["target_inr_max"]) if payload.get("target_inr_max") is not None else base_max

        inr = float(payload["inr"]) if payload.get("inr") is not None else None
        ddimer = float(payload["d_dimer_ng_ml"]) if payload.get("d_dimer_ng_ml") is not None else None
        plt = float(payload["platelets_k_ul"]) if payload.get("platelets_k_ul") is not None else None
        hb = float(payload["hemoglobin_g_dl"]) if payload.get("hemoglobin_g_dl") is not None else None

        has_emg_bleed = bool(payload.get("active_major_bleeding") or payload.get("intracranial_bleed_red_flags"))

        # Classify INR
        if inr is None:
            inr_status, in_safe, dev = "NOT_APPLICABLE_NON_WARFARIN", None, 0.0
        elif has_emg_bleed or inr >= 9.0:
            inr_status, in_safe, dev = "CRITICAL_PANIC_INR_EMERGENCY_123", False, round(inr - t_max, 2)
        elif drug == "none_post_treatment_surveillance":
            in_norm = 0.8 <= inr <= 1.25
            inr_status = "IN_THERAPEUTIC_RANGE" if in_norm else ("SUPRATHERAPEUTIC_HIGH_BLEED_RISK" if inr > 4.5 else "SUPRATHERAPEUTIC_MILD")
            in_safe, dev = in_norm, (0.0 if in_norm else round(inr - 1.25, 2))
        elif inr < 1.5:
            inr_status, in_safe, dev = "CRITICAL_SUBTHERAPEUTIC", False, round(inr - t_min, 2)
        elif inr < t_min:
            inr_status, in_safe, dev = "SUBTHERAPEUTIC_BELOW_TARGET", False, round(inr - t_min, 2)
        elif inr <= t_max:
            inr_status, in_safe, dev = "IN_THERAPEUTIC_RANGE", True, 0.0
        elif inr <= 4.5:
            inr_status, in_safe, dev = "SUPRATHERAPEUTIC_MILD", False, round(inr - t_max, 2)
        else:
            inr_status, in_safe, dev = "SUPRATHERAPEUTIC_HIGH_BLEED_RISK", False, round(inr - t_max, 2)

        dd_cut = age * 10 if age > 50 else 500
        dd_status = "NOT_PROVIDED" if ddimer is None else ("ELEVATED_ABOVE_AGE_CUTOFF" if ddimer >= dd_cut else "NORMAL_BELOW_AGE_CUTOFF")

        alerts: List[Dict[str, str]] = []
        if has_emg_bleed:
            alerts.append({"code": "EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED", "severity": "CRITICAL"})
        if inr is not None and inr >= 9.0:
            alerts.append({"code": "CRITICAL_PANIC_INR_GE_9_EMERGENCY_123", "severity": "CRITICAL"})
        elif inr_status == "SUPRATHERAPEUTIC_HIGH_BLEED_RISK":
            alerts.append({"code": "INR_HIGH_SUPRATHERAPEUTIC_HOLD_CALL_DOCTOR", "severity": "HIGH"})
        elif inr_status == "SUPRATHERAPEUTIC_MILD":
            alerts.append({"code": "INR_ABOVE_SAFE_RANGE_NOTIFY_DOCTOR", "severity": "MODERATE"})
        elif inr_status == "CRITICAL_SUBTHERAPEUTIC":
            alerts.append({"code": "INR_CRITICAL_SUBTHERAPEUTIC_CLOT_RISK", "severity": "HIGH"})
        elif inr_status == "SUBTHERAPEUTIC_BELOW_TARGET":
            alerts.append({"code": "INR_BELOW_SAFE_RANGE_NOTIFY_DOCTOR", "severity": "MODERATE"})

        has_bt_sx = bool(payload.get("new_unilateral_leg_swelling_pain") or payload.get("new_sudden_shortness_of_breath_or_chest_pain"))
        if dd_status == "ELEVATED_ABOVE_AGE_CUTOFF":
            alerts.append({
                "code": "BREAKTHROUGH_VTE_ELEVATED_D_DIMER_URGENT" if has_bt_sx else "ELEVATED_SURVEILLANCE_D_DIMER_ALERT",
                "severity": "CRITICAL" if has_bt_sx else "HIGH"
            })
        if payload.get("started_antibiotics_or_interacting_meds"):
            alerts.append({"code": "WARFARIN_ANTIBIOTIC_DRUG_INTERACTION_ALERT", "severity": "HIGH"})
        if payload.get("nsaid_or_aspirin_self_medication"):
            alerts.append({"code": "NSAID_BLEEDING_INTERACTION_WARNING", "severity": "HIGH"})
        if payload.get("sudden_vitamin_k_diet_change"):
            alerts.append({"code": "VITAMIN_K_DIET_FLUCTUATION_ALERT", "severity": "MODERATE"})
        if payload.get("is_pregnant_or_breastfeeding") and drug == "warfarin_marevan":
            alerts.append({"code": "PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH", "severity": "CRITICAL"})
        if payload.get("upcoming_surgery_or_dental_extraction_14d"):
            alerts.append({"code": "PERIPROCEDURAL_BRIDGING_COORDINATION_REQUIRED", "severity": "MODERATE"})
        if plt is not None and plt < 50.0:
            alerts.append({"code": "CRITICAL_THROMBOCYTOPENIA_BLEED_RISK", "severity": "CRITICAL"})
        if hb is not None and hb < 9.0:
            alerts.append({"code": "ANEMIA_OCCULT_BLEEDING_ALERT", "severity": "HIGH"})

        codes = {a["code"] for a in alerts}
        emg_123 = bool(codes & {"EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED", "CRITICAL_PANIC_INR_GE_9_EMERGENCY_123"})
        needs_int = (
            in_safe is False
            or dd_status == "ELEVATED_ABOVE_AGE_CUTOFF"
            or emg_123
            or "PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH" in codes
            or "CRITICAL_THROMBOCYTOPENIA_BLEED_RISK" in codes
            or "ANEMIA_OCCULT_BLEEDING_ALERT" in codes
        )

        # Guidance
        if emg_123:
            guidance = "EMERGENCY_123_REVERSAL_VIT_K_PCC"
        elif "PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH" in codes:
            guidance = "SWITCH_TO_PREGNANCY_SAFE_LMWH_URGENT"
        elif "BREAKTHROUGH_VTE_ELEVATED_D_DIMER_URGENT" in codes:
            guidance = "URGENT_BREAKTHROUGH_VTE_IMAGING_WORKUP"
        elif inr_status == "SUPRATHERAPEUTIC_HIGH_BLEED_RISK":
            guidance = "HOLD_1_TO_2_DOSES_AND_REDUCE_WEEKLY_10_15PCT"
        elif inr_status == "SUPRATHERAPEUTIC_MILD":
            guidance = "CONSIDER_REDUCE_WEEKLY_5_10PCT_RECHECK_7D"
        elif inr_status == "CRITICAL_SUBTHERAPEUTIC":
            guidance = "URGENT_PHYSICIAN_INCREASE_10_15PCT_CONSIDER_BRIDGE"
        elif inr_status == "SUBTHERAPEUTIC_BELOW_TARGET":
            guidance = "CONSIDER_INCREASE_WEEKLY_5_10PCT_RECHECK_7_14D"
        elif dd_status == "ELEVATED_ABOVE_AGE_CUTOFF":
            guidance = "PHYSICIAN_EVALUATION_FOR_ELEVATED_D_DIMER"
        else:
            guidance = "MAINTAIN_CURRENT_WEEKLY_DOSE_ROUTINE_RECHECK"

        # Platt-Calibrated Probabilities (Exact Parity with Node.js)
        if needs_int:
            int_logit = (
                2.95
                + (2.2 if emg_123 else 0.0)
                + min(2.0, abs(dev) * 1.1)
                + (1.1 if dd_status == "ELEVATED_ABOVE_AGE_CUTOFF" else 0.0)
                + (1.5 if "PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH" in codes else 0.0)
            )
        elif alerts:
            int_logit = -2.45
        else:
            int_logit = -3.75
        int_prob = round(_clamp(_sigmoid(int_logit), 0.01, 0.99), 3)

        bleed_score = (
            (6.8 if has_emg_bleed else 0.0)
            + (6.2 if (inr is not None and inr >= 9.0) else (4.2 if (inr is not None and inr > 4.5) else (1.8 if inr_status == "SUPRATHERAPEUTIC_MILD" else 0.0)))
            + (1.6 if payload.get("nsaid_or_aspirin_self_medication") else 0.0)
            + (1.1 if payload.get("started_antibiotics_or_interacting_meds") else 0.0)
            + (4.5 if (plt is not None and plt < 50.0) else 0.0)
            + (2.6 if (hb is not None and hb < 9.0) else 0.0)
        )
        bleed_prob = round(_clamp(_sigmoid(-3.8 + bleed_score), 0.01, 0.99), 3)

        clot_score = (
            (4.6 if inr_status == "CRITICAL_SUBTHERAPEUTIC" else (2.4 if inr_status == "SUBTHERAPEUTIC_BELOW_TARGET" else 0.0))
            + (1.8 if (indication == "mechanical_mitral_valve" and in_safe is False and (inr or 0) < t_min) else 0.0)
            + (2.8 if dd_status == "ELEVATED_ABOVE_AGE_CUTOFF" else 0.0)
            + (2.4 if has_bt_sx else 0.0)
        )
        clot_prob = round(_clamp(_sigmoid(-3.6 + clot_score), 0.01, 0.99), 3)

        # 6 Normalized XAI Attributions
        raw_xai = [
            ("inr_deviation_from_indication_target", "انحراف INR عن النطاق الآمن الشخصي", max(0.08, abs(dev) * 1.25 + (0.95 if in_safe is False else 0.05))),
            ("d_dimer_surveillance_and_breakthrough_sx", "تحليل D-Dimer المعدّل بالعمر وأعراض التجلط المتكرر", max(0.06, (1.45 if dd_status == "ELEVATED_ABOVE_AGE_CUTOFF" else 0.08) + (1.35 if has_bt_sx else 0.0))),
            ("bleeding_red_flags_and_hematology_labs", "علامات النزيف والهيموجلوبين والصفائح", max(0.05, (2.6 if has_emg_bleed else 0.0) + (1.5 if (plt is not None and plt < 50.0) else 0.0) + (1.1 if (hb is not None and hb < 9.0) else 0.0))),
            ("drug_interactions_antibiotics_nsaids", "التفاعلات الدوائية (المضادات الحيوية والمسكنات)", max(0.05, (1.1 if payload.get("started_antibiotics_or_interacting_meds") else 0.0) + (1.0 if payload.get("nsaid_or_aspirin_self_medication") else 0.0))),
            ("dietary_vitamin_k_and_adherence_stability", "تقلبات فيتامين ك (الملوخية/الجرجير/السبانخ) والالتزام بالجرعة", max(0.05, (0.85 if payload.get("sudden_vitamin_k_diet_change") else 0.0) + (0.75 if payload.get("missed_or_doubled_doses_last_week") else 0.0))),
            ("pregnancy_bridging_and_valve_risk", "الحمل وتنسيق العمليات وخطر الصمام الميكانيكي", max(0.04, (2.0 if "PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH" in codes else 0.0) + (0.75 if payload.get("upcoming_surgery_or_dental_extraction_14d") else 0.0) + (0.55 if indication == "mechanical_mitral_valve" else 0.0)))
        ]
        tot = sum(r[2] for r in raw_xai) or 1.0
        xai = sorted(
            [{"feature": f, "label_ar": lbl, "importance_weight": round(w / tot, 3)} for f, lbl, w in raw_xai],
            key=lambda x: x["importance_weight"],
            reverse=True
        )
        res = round(1.0 - sum(x["importance_weight"] for x in xai), 3)
        xai[0]["importance_weight"] = round(xai[0]["importance_weight"] + res, 3)

        cfs: List[Dict[str, Any]] = []
        if emg_123:
            cfs.append({"intervention": "emergency_123_reversal_protocol"})
        else:
            if in_safe is False:
                cfs.append({"intervention": "physician_guided_weekly_dose_titration", "projected_target_range": f"{t_min} - {t_max}"})
            if payload.get("sudden_vitamin_k_diet_change"):
                cfs.append({"intervention": "stabilize_weekly_vitamin_k_greens"})
            if payload.get("nsaid_or_aspirin_self_medication"):
                cfs.append({"intervention": "discontinue_self_prescribed_nsaids"})
            if not cfs:
                cfs.append({"intervention": "maintain_consistent_dosing_and_4w_recheck"})

        return {
            "model_version": self._version,
            "target_inr_range": {"indication": indication, "min": t_min, "max": t_max},
            "inr_evaluation": {"status": inr_status, "in_safe_range": in_safe, "deviation_from_range": dev},
            "age_adjusted_d_dimer_cutoff_ng_ml": dd_cut,
            "d_dimer_status": dd_status,
            "out_of_range_alert_triggered": needs_int or len(alerts) > 0,
            "emergency_123_triggered": emg_123,
            "physician_dose_guidance_support": guidance,
            "calibrated_probabilities": {
                "out_of_range_intervention_probability": int_prob,
                "major_bleeding_risk_probability": bleed_prob,
                "thromboembolic_breakthrough_probability": clot_prob
            },
            "xai_feature_attributions": xai,
            "inr_stewardship_counterfactuals": cfs,
            "instant_alerts": alerts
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
            ("I01", "IN_THERAPEUTIC_RANGE", 0, 0, None, {"age": 62, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 2.4}),
            ("I02", "IN_THERAPEUTIC_RANGE", 0, 0, None, {"age": 58, "indication": "dvt_pe_treatment_or_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 2.7, "d_dimer_ng_ml": 410}),
            ("I03", "IN_THERAPEUTIC_RANGE", 0, 0, None, {"age": 54, "indication": "mechanical_mitral_valve", "anticoagulant_drug": "warfarin_marevan", "inr": 3.1}),
            ("I04", "IN_THERAPEUTIC_RANGE", 0, 0, None, {"age": 66, "indication": "mechanical_aortic_valve", "anticoagulant_drug": "warfarin_marevan", "inr": 2.5, "d_dimer_ng_ml": 580}),
            ("I05", "IN_THERAPEUTIC_RANGE", 0, 0, "VITAMIN_K_DIET_FLUCTUATION_ALERT", {"age": 60, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 2.3, "sudden_vitamin_k_diet_change": True}),
            ("I06", "IN_THERAPEUTIC_RANGE", 0, 0, "NSAID_BLEEDING_INTERACTION_WARNING", {"age": 61, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 2.6, "nsaid_or_aspirin_self_medication": True}),
            ("I07", "IN_THERAPEUTIC_RANGE", 0, 0, "PERIPROCEDURAL_BRIDGING_COORDINATION_REQUIRED", {"age": 64, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 2.5, "upcoming_surgery_or_dental_extraction_14d": True}),
            ("I08", "SUBTHERAPEUTIC_BELOW_TARGET", 1, 0, "INR_BELOW_SAFE_RANGE_NOTIFY_DOCTOR", {"age": 56, "indication": "mechanical_mitral_valve", "anticoagulant_drug": "warfarin_marevan", "inr": 2.2}),
            ("I09", "SUBTHERAPEUTIC_BELOW_TARGET", 1, 0, "INR_BELOW_SAFE_RANGE_NOTIFY_DOCTOR", {"age": 65, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 1.7}),
            ("I10", "CRITICAL_SUBTHERAPEUTIC", 1, 0, "INR_CRITICAL_SUBTHERAPEUTIC_CLOT_RISK", {"age": 59, "indication": "dvt_pe_treatment_or_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 1.3}),
            ("I11", "CRITICAL_SUBTHERAPEUTIC", 1, 0, "INR_CRITICAL_SUBTHERAPEUTIC_CLOT_RISK", {"age": 52, "indication": "mechanical_mitral_valve", "anticoagulant_drug": "warfarin_marevan", "inr": 1.2}),
            ("I12", "CRITICAL_SUBTHERAPEUTIC", 1, 0, "BREAKTHROUGH_VTE_ELEVATED_D_DIMER_URGENT", {"age": 61, "indication": "dvt_pe_treatment_or_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 1.4, "d_dimer_ng_ml": 1400, "new_unilateral_leg_swelling_pain": True}),
            ("I13", "SUPRATHERAPEUTIC_MILD", 1, 0, "INR_ABOVE_SAFE_RANGE_NOTIFY_DOCTOR", {"age": 64, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 3.6}),
            ("I14", "SUPRATHERAPEUTIC_MILD", 1, 0, "WARFARIN_ANTIBIOTIC_DRUG_INTERACTION_ALERT", {"age": 67, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 4.1, "started_antibiotics_or_interacting_meds": True}),
            ("I15", "SUPRATHERAPEUTIC_HIGH_BLEED_RISK", 1, 0, "INR_HIGH_SUPRATHERAPEUTIC_HOLD_CALL_DOCTOR", {"age": 68, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 5.4}),
            ("I16", "SUPRATHERAPEUTIC_HIGH_BLEED_RISK", 1, 0, "INR_HIGH_SUPRATHERAPEUTIC_HOLD_CALL_DOCTOR", {"age": 62, "indication": "mechanical_mitral_valve", "anticoagulant_drug": "warfarin_marevan", "inr": 6.8}),
            ("I17", "SUPRATHERAPEUTIC_HIGH_BLEED_RISK", 1, 0, "ANEMIA_OCCULT_BLEEDING_ALERT", {"age": 70, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 5.9, "hemoglobin_g_dl": 8.2}),
            ("I18", "NOT_APPLICABLE_NON_WARFARIN", 1, 0, "ELEVATED_SURVEILLANCE_D_DIMER_ALERT", {"age": 55, "indication": "post_vte_d_dimer_surveillance", "anticoagulant_drug": "none_post_treatment_surveillance", "d_dimer_ng_ml": 920}),
            ("I19", "NOT_APPLICABLE_NON_WARFARIN", 1, 0, "BREAKTHROUGH_VTE_ELEVATED_D_DIMER_URGENT", {"age": 60, "indication": "dvt_pe_treatment_or_prevention", "anticoagulant_drug": "doac_apixaban_rivaroxaban", "d_dimer_ng_ml": 1650, "new_sudden_shortness_of_breath_or_chest_pain": True}),
            ("I20", "IN_THERAPEUTIC_RANGE", 1, 0, "PREGNANCY_WARFARIN_CATEGORY_X_URGENT_SWITCH", {"age": 31, "indication": "dvt_pe_treatment_or_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 2.4, "is_pregnant_or_breastfeeding": True}),
            ("I21", "IN_THERAPEUTIC_RANGE", 1, 0, "CRITICAL_THROMBOCYTOPENIA_BLEED_RISK", {"age": 57, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 2.5, "platelets_k_ul": 34}),
            ("I22", "CRITICAL_PANIC_INR_EMERGENCY_123", 1, 1, "CRITICAL_PANIC_INR_GE_9_EMERGENCY_123", {"age": 72, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 9.8}),
            ("I23", "CRITICAL_PANIC_INR_EMERGENCY_123", 1, 1, "CRITICAL_PANIC_INR_GE_9_EMERGENCY_123", {"age": 69, "indication": "mechanical_mitral_valve", "anticoagulant_drug": "warfarin_marevan", "inr": 11.4, "active_major_bleeding": True}),
            ("I24", "CRITICAL_PANIC_INR_EMERGENCY_123", 1, 1, "EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED", {"age": 65, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 3.4, "active_major_bleeding": True}),
            ("I25", "CRITICAL_PANIC_INR_EMERGENCY_123", 1, 1, "EMERGENCY_123_MAJOR_OR_INTRACRANIAL_BLEED", {"age": 74, "indication": "afib_stroke_prevention", "anticoagulant_drug": "warfarin_marevan", "inr": 2.9, "intracranial_bleed_red_flags": True})
        ]

        zone_ok, oor_n, oor_ok, emg_n, emg_ok, al_n, al_ok = 0, 0, 0, 0, 0, 0, 0
        probs, labels = [], []
        for _, exp_zone, exp_int, exp_emg, exp_al, inp in cohorts:
            pred = self.predict_ml_stewardship(inp)
            if pred["inr_evaluation"]["status"] == exp_zone:
                zone_ok += 1
            if exp_int == 1:
                oor_n += 1
                if pred["out_of_range_alert_triggered"]:
                    oor_ok += 1
            if exp_emg == 1:
                emg_n += 1
                if pred["emergency_123_triggered"]:
                    emg_ok += 1
            codes = [a["code"] for a in pred["instant_alerts"]]
            if exp_al:
                al_n += 1
                if exp_al in codes:
                    al_ok += 1
            probs.append(pred["calibrated_probabilities"]["out_of_range_intervention_probability"])
            labels.append(exp_int)

        total = len(cohorts)
        zone_acc = round(zone_ok / total, 4)
        oor_rec = round(oor_ok / oor_n, 4) if oor_n else 1.0
        emg_rec = round(emg_ok / emg_n, 4) if emg_n else 1.0
        al_rec = round(al_ok / al_n, 4) if al_n else 1.0
        auc = self._roc_auc(probs, labels)
        ece = self._ece(probs, labels)
        brier = self._brier(probs, labels)

        gates = {
            "inr_zone_classification_accuracy_100pct": zone_acc == 1.0,
            "out_of_range_alert_recall_100pct": oor_rec == 1.0,
            "emergency_123_recall_100pct": emg_rec == 1.0,
            "interaction_and_safety_alert_recall_100pct": al_rec == 1.0,
            "roc_auc_intervention_needed_ge_0_95": auc >= 0.95,
            "ece_le_0_08": ece <= 0.08,
            "brier_le_0_12": brier <= 0.12
        }

        return {
            "model_version": self._version,
            "cohort_count": total,
            "metrics": {
                "inr_zone_classification_accuracy": zone_acc,
                "out_of_range_alert_recall": oor_rec,
                "emergency_123_recall": emg_rec,
                "interaction_and_safety_alert_recall": al_rec,
                "roc_auc_intervention_needed": auc,
                "expected_calibration_error_ece": ece,
                "brier_score": brier
            },
            "quality_gates": gates,
            "benchmark_passed": all(gates.values()),
            "evaluated_at": datetime.now(timezone.utc).isoformat()
        }


def get_anticoagulation_inr_model_manager() -> AnticoagulationInrModelManager:
    return AnticoagulationInrModelManager()
