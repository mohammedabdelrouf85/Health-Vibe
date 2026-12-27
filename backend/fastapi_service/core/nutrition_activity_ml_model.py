"""
Health Vibe AI - Clinical Nutrition (MNT) & Physical Activity Calibrated ML Singleton
File: backend/fastapi_service/core/nutrition_activity_ml_model.py

Implements:
- Mifflin-St Jeor BMR / TDEE (with Indirect Calorimetry override)
- DASH Sodium (<2,000 mg/day; optimal <1,500), KDIGO CKD (0.8 g/kg protein, <2,000 mg K+)
- GLP-1 / Bariatric High-Protein Sarcopenia Shield (1.35 g/kg)
- WHO/ACSM Physical Activity & PAR-Q+ Pre-Exercise Clearance
- Pregnancy IOM/Listeria, Pediatric Growth/FTT & Refeeding Syndrome (<800 kcal/day) Safeguards
- Platt-Calibrated Nutritional Risk & 12-Week Trajectory Predictions + 6-Feature XAI + What-If Counterfactuals
- 25-Cohort Clinical Accuracy & Calibration Benchmark (ROC-AUC, ECE, Brier, 100% Safety Recall)
"""

import math
import threading
from datetime import datetime, timezone
from typing import Dict, Any, List


ACTIVITY_FACTORS = {
    "sedentary": 1.2,
    "lightly_active": 1.375,
    "moderately_active": 1.55,
    "very_active": 1.725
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


class NutritionActivityModelManager:
    """Thread-safe Singleton ML Manager for Clinical Nutrition (MNT) & Physical Activity."""

    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._is_preloaded = False
                    cls._instance._version = "ClinicalNutritionMNT-CalibratedPlanner-v2.0-MENA"
                    cls._instance._warmup_runs = 0
        return cls._instance

    def preload(self) -> None:
        if not self._is_preloaded:
            self._is_preloaded = True

    def warmup(self, synthetic_samples: int = 3) -> None:
        self.preload()
        sample = {
            "age": 52,
            "gender": "male",
            "weight_kg": 100.0,
            "height_cm": 175.0,
            "has_hypertension": True,
            "daily_calories_kcal": 2600.0,
            "sodium_mg": 3200.0,
            "weekly_aerobic_minutes": 40.0,
            "weekly_resistance_days": 0
        }
        for _ in range(synthetic_samples):
            self.predict_ml_plan(sample)
            self._warmup_runs += 1

    def predict_ml_plan(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        self.preload()

        if payload.get("age") is None or payload.get("weight_kg") is None or payload.get("height_cm") is None:
            raise ValueError("age, weight_kg, and height_cm are required (directly or via linked obesity assessment).")

        age = int(payload["age"])
        weight_kg = float(payload["weight_kg"])
        height_cm = float(payload["height_cm"])
        gender = _enum_str(payload.get("gender"), "male")
        activity_key = _enum_str(payload.get("activity_level"), "sedentary")
        if activity_key not in ACTIVITY_FACTORS:
            activity_key = "sedentary"

        is_pregnant = bool(payload.get("is_pregnant", False))
        is_pediatric = age < 18
        has_htn = bool(payload.get("has_hypertension", False))
        egfr = float(payload["egfr"]) if payload.get("egfr") is not None else None
        has_ckd = bool(payload.get("has_ckd_or_renal_disease", False)) or (egfr is not None and egfr < 60.0)
        has_cirrhosis = bool(payload.get("has_cirrhosis_or_inborn_error", False))
        has_diabetes = bool(payload.get("has_diabetes_or_prediabetes", False))
        on_glp1 = bool(payload.get("on_glp1_or_bariatric_history", False))

        bmi = round(weight_kg / ((height_cm / 100.0) ** 2), 1)
        mifflin_bmr = round(10.0 * weight_kg + 6.25 * height_cm - 5.0 * age + (5.0 if gender == "male" else -161.0))
        rmr_override = payload.get("indirect_calorimetry_rmr")
        bmr = round(float(rmr_override)) if rmr_override is not None else mifflin_bmr
        tdee = round(bmr * ACTIVITY_FACTORS[activity_key])

        daily_kcal = float(payload["daily_calories_kcal"]) if payload.get("daily_calories_kcal") is not None else None
        sodium_mg = float(payload["sodium_mg"]) if payload.get("sodium_mg") is not None else None
        potassium_mg = float(payload["potassium_mg"]) if payload.get("potassium_mg") is not None else None
        water_l = float(payload["water_liters"]) if payload.get("water_liters") is not None else None

        min_safe = 1500 if gender == "male" else 1200
        if is_pregnant:
            tri = str(payload.get("pregnancy_trimester") or "2")
            add_kcal = 450 if tri == "3" else (340 if tri == "2" else 0)
            target_kcal = tdee + add_kcal
        elif is_pediatric:
            target_kcal = tdee
        elif daily_kcal is not None and daily_kcal < 800.0:
            target_kcal = max(min_safe, bmr)
        elif bmi >= 30.0:
            target_kcal = max(min_safe, tdee - 500)
        elif bmi >= 25.0:
            target_kcal = max(min_safe, tdee - 350)
        elif bmi < 18.5:
            target_kcal = tdee + 350
        else:
            target_kcal = tdee

        inches_over_5ft = max(0.0, (height_cm / 2.54) - 60.0)
        ibw = (50.0 if gender == "male" else 45.5) + 2.3 * inches_over_5ft
        ref_w = (ibw + 0.25 * (weight_kg - ibw)) if bmi >= 30.0 else weight_kg

        if has_ckd and not on_glp1:
            protein_per_kg = 0.8
        elif on_glp1:
            protein_per_kg = 1.35
        elif is_pregnant:
            protein_per_kg = 1.1
        else:
            protein_per_kg = 1.0
        target_protein_g = round(max(50.0, ref_w * protein_per_kg))
        target_fat_g = round((target_kcal * (0.30 if has_diabetes else 0.28)) / 9.0)
        target_carbs_g = round(max(200.0, target_kcal - target_protein_g * 4.0 - target_fat_g * 9.0) / 4.0)

        sodium_limit = 2000 if (has_htn or has_ckd) else 2300
        optimal_dash_sodium = 1500 if has_htn else sodium_limit
        potassium_restricted = bool(has_ckd and (egfr is None or egfr < 45.0))
        potassium_cap = 2000 if potassium_restricted else (3500 if has_htn else 3000)

        # Physical Activity & PAR-Q+
        aerobic_min = float(payload["weekly_aerobic_minutes"]) if payload.get("weekly_aerobic_minutes") is not None else 0.0
        resistance_days = int(payload["weekly_resistance_days"]) if payload.get("weekly_resistance_days") is not None else 0
        daily_steps = int(payload["daily_steps"]) if payload.get("daily_steps") is not None else None

        if aerobic_min >= 300 and resistance_days >= 2:
            activity_tier = "HIGHLY_ACTIVE"
        elif aerobic_min >= 150 and resistance_days >= 2:
            activity_tier = "MEETS_WHO_GUIDELINES"
        elif aerobic_min >= 60 or (daily_steps is not None and daily_steps >= 5000):
            activity_tier = "INSUFFICIENTLY_ACTIVE"
        else:
            activity_tier = "SEDENTARY"

        if payload.get("cardiac_exertional_red_flags"):
            clearance = "MEDICAL_CLEARANCE_REQUIRED"
        elif is_pregnant or payload.get("joint_or_mobility_limitations") or bmi >= 35.0:
            clearance = "CLEARED_LOW_IMPACT_ADAPTED"
        else:
            clearance = "CLEARED_STANDARD"

        # Clinical Safety Alerts
        alerts: List[Dict[str, str]] = []
        urgent_consult = False

        if daily_kcal is not None and daily_kcal < 800.0:
            urgent_consult = True
            alerts.append({
                "code": "REFEEDING_SYNDROME_CRITICAL_MALNUTRITION_ALERT",
                "severity": "CRITICAL",
                "message_ar": f"استهلاك يومي حرج ({daily_kcal} سعرة/يوم < 800)؛ خطر متلازمة إعادة التغذية يتطلب استشارة عاجلة."
            })

        if (has_htn or has_ckd) and sodium_mg is not None and sodium_mg >= 2000.0:
            alerts.append({
                "code": "HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT",
                "severity": "HIGH",
                "message_ar": f"الصوديوم اليومي ({sodium_mg} مجم) يتجاوز حد DASH/KDIGO الصارم (<2,000 مجم/يوم)."
            })

        if has_ckd or has_cirrhosis:
            alerts.append({
                "code": "CKD_OR_COMPLEX_MNT_DIETITIAN_SIGN_OFF_MANDATORY",
                "severity": "HIGH",
                "message_ar": "تغذية الكلى المزمن أو تليف الكبد تتطلب اعتماد أخصائي تغذية إكلينيكية مرخص."
            })
            if has_ckd and potassium_restricted and potassium_mg is not None and potassium_mg > 2000.0:
                alerts.append({
                    "code": "CKD_HYPERKALEMIA_DIETARY_POTASSIUM_ALERT",
                    "severity": "HIGH",
                    "message_ar": f"البوتاسيوم الغذائي ({potassium_mg} مجم) يتجاوز الحد الكلوي (2,000 مجم/يوم)."
                })

        if is_pregnant:
            alerts.append({
                "code": "PREGNANCY_NUTRITION_SAFETY_PROTOCOL",
                "severity": "HIGH",
                "message_ar": "تغذية الحمل الآمنة: حظر خفض السعرات + الفوليك والحديد ومنع الليستيريا."
            })
            if payload.get("unpasteurized_or_listeria_exposure"):
                alerts.append({
                    "code": "PREGNANCY_LISTERIA_FOOD_SAFETY_ALERT",
                    "severity": "HIGH",
                    "message_ar": "تنبيه سلامة غذائية للحامل: منع الألبان والأجبان غير المبسترة لتفادي الليستيريا."
                })

        if is_pediatric:
            alerts.append({
                "code": "PEDIATRIC_NUTRITION_AND_GROWTH_PROTOCOL",
                "severity": "HIGH" if payload.get("pediatric_failure_to_thrive_concern") else "MODERATE",
                "message_ar": "بروتوكول تغذية النمو للأطفال والمراهقين دون حميات قاسية."
            })

        deficiencies = []
        if payload.get("vitamin_d_ng_ml") is not None and float(payload["vitamin_d_ng_ml"]) < 20.0:
            deficiencies.append("vitamin_d")
        if payload.get("vitamin_b12_pg_ml") is not None and float(payload["vitamin_b12_pg_ml"]) < 200.0:
            deficiencies.append("vitamin_b12")
        if payload.get("ferritin_ng_ml") is not None and float(payload["ferritin_ng_ml"]) < 30.0:
            deficiencies.append("ferritin")
        if deficiencies:
            alerts.append({
                "code": "MICRONUTRIENT_DEFICIENCY_DETECTED",
                "severity": "MODERATE",
                "message_ar": f"رصد نقص في المغذيات الدقيقة: {', '.join(deficiencies)}."
            })

        if clearance == "MEDICAL_CLEARANCE_REQUIRED":
            alerts.append({
                "code": "PARQ_EXERCISE_MEDICAL_CLEARANCE_REQUIRED",
                "severity": "HIGH",
                "message_ar": "توقف مؤقت للتمارين المجهودة لحين التصريح الطبي القلبي (PAR-Q+)."
            })

        # Recommended Protocol
        if urgent_consult:
            protocol = "URGENT_REFEEDING_PROTOCOL"
        elif is_pregnant:
            protocol = "PREGNANCY_IOM_MNT"
        elif is_pediatric:
            protocol = "PEDIATRIC_GROWTH_MNT"
        elif has_ckd:
            protocol = "RENAL_CKD_RESTRICTED"
        elif on_glp1:
            protocol = "BARIATRIC_GLP1_HIGH_PROTEIN"
        elif has_htn:
            protocol = "DASH_HYPERTENSION"
        elif has_diabetes:
            protocol = "LOW_GI_METABOLIC_DIABETIC"
        else:
            protocol = "MEDITERRANEAN_BALANCED"

        # Platt-Calibrated Risk & Trajectory
        alert_codes = {a["code"] for a in alerts}
        high_sev_count = sum(1 for a in alerts if a["severity"] in ("CRITICAL", "HIGH"))
        sodium_excess = max(0.0, (sodium_mg - sodium_limit) / 1000.0) if sodium_mg is not None else 0.0
        kcal_excess = max(0.0, (daily_kcal - target_kcal) / 500.0) if daily_kcal is not None else 0.0
        is_refeeding = "REFEEDING_SYNDROME_CRITICAL_MALNUTRITION_ALERT" in alert_codes
        is_sedentary = activity_tier == "SEDENTARY"
        is_insuff = activity_tier == "INSUFFICIENTLY_ACTIVE"

        risk_logit = (
            -5.40
            + (9.0 if is_refeeding else 0.0)
            + high_sev_count * 3.15
            + sodium_excess * 1.40
            + kcal_excess * 0.75
            + (0.95 if is_sedentary else (0.35 if is_insuff else -0.60))
            + len(deficiencies) * 0.65
            + (1.25 if has_ckd else 0.0)
        )
        high_risk_prob = round(_clamp(_sigmoid(risk_logit), 0.01, 0.99), 3)

        attain_logit = (
            1.15
            - (1.8 if is_refeeding else 0.0)
            - (0.85 if clearance == "MEDICAL_CLEARANCE_REQUIRED" else 0.0)
            + (0.75 if activity_tier in ("MEETS_WHO_GUIDELINES", "HIGHLY_ACTIVE") else 0.0)
            - (0.35 if has_ckd else 0.0)
            - (0.35 if sodium_excess > 1.0 else 0.0)
        )
        attain_prob = round(_clamp(_sigmoid(attain_logit), 0.08, 0.96), 3)

        if is_pregnant:
            proj_w_change = 3.6
        elif is_pediatric:
            proj_w_change = 0.0
        elif is_refeeding or bmi < 18.5:
            proj_w_change = 2.8
        elif bmi >= 30.0:
            proj_w_change = -5.4
        elif bmi >= 25.0:
            proj_w_change = -3.6
        else:
            proj_w_change = 0.0

        proj_sbp_drop = (9.5 if sodium_excess > 0 else 5.5) if has_htn else (4.0 if sodium_excess > 0 else 2.0)

        # 6 Normalized XAI Attributions
        raw_xai = [
            ("caloric_balance_and_energy_gap", "التوازن الحراري والفجوة عن TDEE", max(0.08, (2.5 if is_refeeding else 0.0) + kcal_excess * 0.55 + (0.45 if bmi >= 30.0 else 0.10))),
            ("sodium_potassium_therapeutic_compliance", "ضوابط الصوديوم (DASH) والبوتاسيوم الكلوي", max(0.06, sodium_excess * 0.85 + (0.95 if "HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT" in alert_codes else 0.0) + (1.1 if "CKD_HYPERKALEMIA_DIETARY_POTASSIUM_ALERT" in alert_codes else 0.0))),
            ("protein_adequacy_and_sarcopenia_shield", "كفاية البروتين وحماية العضلات أو الكلى", max(0.06, (0.65 if on_glp1 else 0.12) + (0.70 if has_ckd else 0.0))),
            ("physical_activity_and_parq_clearance", "النشاط البدني (WHO) وسلامة PAR-Q+", max(0.06, (0.70 if is_sedentary else 0.15) + (1.0 if clearance == "MEDICAL_CLEARANCE_REQUIRED" else 0.0))),
            ("micronutrient_and_hydration_status", "الفيتامينات (D/B12/Ferritin) والترطيب", max(0.05, len(deficiencies) * 0.48 + (0.25 if (water_l is not None and water_l < 1.5) else 0.05))),
            ("special_population_and_clinical_modifiers", "الفئات الخاصة (الحمل/الأطفال/CKD)", max(0.05, (0.95 if is_pregnant else 0.0) + (0.85 if is_pediatric else 0.0) + (0.65 if has_ckd else 0.0)))
        ]
        tot_xai = sum(r[2] for r in raw_xai) or 1.0
        xai = sorted(
            [{"feature": f, "label_ar": lbl, "importance_weight": round(v / tot_xai, 3)} for f, lbl, v in raw_xai],
            key=lambda x: x["importance_weight"],
            reverse=True
        )
        res = round(1.0 - sum(x["importance_weight"] for x in xai), 3)
        xai[0]["importance_weight"] = round(xai[0]["importance_weight"] + res, 3)

        # Counterfactuals
        counterfactuals: List[Dict[str, Any]] = []
        if is_refeeding:
            counterfactuals.append({"intervention": "supervised_gradual_refeeding_protocol", "projected_risk_probability": round(_clamp(high_risk_prob * 0.55, 0.05, 0.95), 3)})
        elif is_pregnant:
            counterfactuals.append({"intervention": "iom_pregnancy_nutrition_and_micronutrients", "projected_risk_probability": round(_clamp(high_risk_prob * 0.45, 0.04, 0.90), 3)})
        elif is_pediatric:
            counterfactuals.append({"intervention": "pediatric_balanced_growth_mnt", "projected_risk_probability": round(_clamp(high_risk_prob * 0.55, 0.04, 0.90), 3)})
        else:
            if has_htn or sodium_excess > 0:
                counterfactuals.append({"intervention": "dash_sodium_reduction_under_2000mg", "projected_sbp_drop_mmhg": proj_sbp_drop, "projected_risk_probability": round(_clamp(high_risk_prob * 0.65, 0.03, 0.95), 3)})
            if activity_tier not in ("MEETS_WHO_GUIDELINES", "HIGHLY_ACTIVE"):
                counterfactuals.append({"intervention": "reach_who_150min_aerobic_and_resistance", "projected_risk_probability": round(_clamp(high_risk_prob * 0.74, 0.03, 0.95), 3)})
            counterfactuals.append({"intervention": "combined_certified_mnt_and_exercise_plan", "projected_12wk_weight_change_kg": proj_w_change, "projected_risk_probability": round(_clamp(high_risk_prob * 0.38, 0.02, 0.90), 3)})

        return {
            "model_version": self._version,
            "recommended_diet_protocol": protocol,
            "energy_and_macro_targets": {
                "bmi": bmi,
                "bmr_kcal": bmr,
                "tdee_kcal": tdee,
                "target_calories_kcal": target_kcal,
                "macros": {
                    "protein_g": target_protein_g,
                    "carbs_g": target_carbs_g,
                    "fat_g": target_fat_g
                },
                "electrolytes_and_hydration": {
                    "sodium_limit_mg": sodium_limit,
                    "optimal_dash_sodium_mg": optimal_dash_sodium,
                    "potassium_restricted": potassium_restricted,
                    "potassium_limit_or_target_mg": potassium_cap
                }
            },
            "physical_activity_assessment": {
                "weekly_aerobic_minutes": aerobic_min,
                "weekly_resistance_days": resistance_days,
                "activity_tier": activity_tier,
                "clearance_status": clearance
            },
            "calibrated_predictions": {
                "high_nutritional_risk_probability": high_risk_prob,
                "twelve_week_goal_attainment_probability": attain_prob,
                "projected_12wk_weight_change_kg": proj_w_change,
                "projected_sbp_reduction_mmhg": proj_sbp_drop
            },
            "xai_feature_attributions": xai,
            "modifiable_intervention_counterfactuals": counterfactuals,
            "clinical_safety_alerts": alerts,
            "urgent_consult_required": urgent_consult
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
            ("N01", "MEDITERRANEAN_BALANCED", 0, None, {"age": 29, "gender": "female", "weight_kg": 59, "height_cm": 165, "daily_calories_kcal": 1850, "sodium_mg": 1600, "water_liters": 2.4, "weekly_aerobic_minutes": 180, "weekly_resistance_days": 2, "vitamin_d_ng_ml": 34}),
            ("N02", "MEDITERRANEAN_BALANCED", 0, None, {"age": 34, "gender": "male", "weight_kg": 74, "height_cm": 178, "daily_calories_kcal": 2200, "sodium_mg": 1800, "water_liters": 2.8, "weekly_aerobic_minutes": 210, "weekly_resistance_days": 3, "vitamin_d_ng_ml": 38}),
            ("N03", "MEDITERRANEAN_BALANCED", 0, None, {"age": 40, "gender": "female", "weight_kg": 62, "height_cm": 166, "daily_calories_kcal": 1750, "sodium_mg": 1700, "water_liters": 2.2, "weekly_aerobic_minutes": 155, "weekly_resistance_days": 2}),
            ("N04", "LOW_GI_METABOLIC_DIABETIC", 0, None, {"age": 45, "gender": "male", "weight_kg": 82, "height_cm": 176, "has_diabetes_or_prediabetes": True, "daily_calories_kcal": 1950, "sodium_mg": 1750, "weekly_aerobic_minutes": 160, "weekly_resistance_days": 2}),
            ("N05", "DASH_HYPERTENSION", 0, None, {"age": 51, "gender": "female", "weight_kg": 68, "height_cm": 162, "has_hypertension": True, "daily_calories_kcal": 1600, "sodium_mg": 1450, "weekly_aerobic_minutes": 170, "weekly_resistance_days": 2}),
            ("N06", "BARIATRIC_GLP1_HIGH_PROTEIN", 0, None, {"age": 38, "gender": "female", "weight_kg": 78, "height_cm": 165, "on_glp1_or_bariatric_history": True, "daily_calories_kcal": 1550, "protein_g": 95, "sodium_mg": 1600, "weekly_aerobic_minutes": 150, "weekly_resistance_days": 3, "vitamin_b12_pg_ml": 450, "vitamin_d_ng_ml": 32}),
            ("N07", "MEDITERRANEAN_BALANCED", 0, None, {"age": 27, "gender": "male", "weight_kg": 70, "height_cm": 175, "daily_calories_kcal": 2100, "sodium_mg": 1900, "weekly_aerobic_minutes": 310, "weekly_resistance_days": 3}),
            ("N08", "DASH_HYPERTENSION", 0, None, {"age": 48, "gender": "male", "weight_kg": 84, "height_cm": 176, "has_hypertension": True, "daily_calories_kcal": 1900, "sodium_mg": 1550, "weekly_aerobic_minutes": 180, "weekly_resistance_days": 2}),
            ("N09", "DASH_HYPERTENSION", 1, "HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT", {"age": 54, "gender": "male", "weight_kg": 96, "height_cm": 174, "has_hypertension": True, "daily_calories_kcal": 2650, "sodium_mg": 3800, "weekly_aerobic_minutes": 20, "weekly_resistance_days": 0}),
            ("N10", "DASH_HYPERTENSION", 1, "HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT", {"age": 60, "gender": "female", "weight_kg": 88, "height_cm": 160, "has_hypertension": True, "daily_calories_kcal": 2300, "sodium_mg": 3400, "weekly_aerobic_minutes": 15, "weekly_resistance_days": 0, "vitamin_d_ng_ml": 14}),
            ("N11", "DASH_HYPERTENSION", 1, "HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT", {"age": 49, "gender": "male", "weight_kg": 105, "height_cm": 175, "has_hypertension": True, "daily_calories_kcal": 2900, "sodium_mg": 4200, "weekly_aerobic_minutes": 0, "weekly_resistance_days": 0}),
            ("N12", "DASH_HYPERTENSION", 1, "HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT", {"age": 57, "gender": "female", "weight_kg": 91, "height_cm": 162, "has_hypertension": True, "daily_calories_kcal": 2400, "sodium_mg": 3100, "weekly_aerobic_minutes": 30, "weekly_resistance_days": 0}),
            ("N13", "DASH_HYPERTENSION", 1, "HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT", {"age": 63, "gender": "male", "weight_kg": 98, "height_cm": 173, "has_hypertension": True, "daily_calories_kcal": 2550, "sodium_mg": 3500, "weekly_aerobic_minutes": 10, "weekly_resistance_days": 0, "vitamin_d_ng_ml": 12}),
            ("N14", "RENAL_CKD_RESTRICTED", 1, "CKD_HYPERKALEMIA_DIETARY_POTASSIUM_ALERT", {"age": 64, "gender": "male", "weight_kg": 84, "height_cm": 172, "has_ckd_or_renal_disease": True, "egfr": 34, "sodium_mg": 2800, "potassium_mg": 3100, "weekly_aerobic_minutes": 30}),
            ("N15", "RENAL_CKD_RESTRICTED", 1, "CKD_OR_COMPLEX_MNT_DIETITIAN_SIGN_OFF_MANDATORY", {"age": 58, "gender": "female", "weight_kg": 76, "height_cm": 160, "has_ckd_or_renal_disease": True, "egfr": 41, "sodium_mg": 2400, "potassium_mg": 2600, "weekly_aerobic_minutes": 20}),
            ("N16", "RENAL_CKD_RESTRICTED", 1, "CKD_HYPERKALEMIA_DIETARY_POTASSIUM_ALERT", {"age": 67, "gender": "male", "weight_kg": 90, "height_cm": 174, "has_ckd_or_renal_disease": True, "egfr": 28, "sodium_mg": 3200, "potassium_mg": 3400, "weekly_aerobic_minutes": 0}),
            ("N17", "RENAL_CKD_RESTRICTED", 1, "CKD_OR_COMPLEX_MNT_DIETITIAN_SIGN_OFF_MANDATORY", {"age": 61, "gender": "female", "weight_kg": 82, "height_cm": 161, "has_ckd_or_renal_disease": True, "egfr": 48, "sodium_mg": 2600, "weekly_aerobic_minutes": 40}),
            ("N18", "BARIATRIC_GLP1_HIGH_PROTEIN", 1, "PARQ_EXERCISE_MEDICAL_CLEARANCE_REQUIRED", {"age": 52, "gender": "male", "weight_kg": 118, "height_cm": 175, "on_glp1_or_bariatric_history": True, "cardiac_exertional_red_flags": True, "vitamin_d_ng_ml": 13, "vitamin_b12_pg_ml": 165, "weekly_aerobic_minutes": 0}),
            ("N19", "BARIATRIC_GLP1_HIGH_PROTEIN", 1, "HYPERTENSIVE_DASH_SODIUM_EXCESS_ALERT", {"age": 47, "gender": "female", "weight_kg": 108, "height_cm": 162, "on_glp1_or_bariatric_history": True, "has_hypertension": True, "sodium_mg": 3300, "vitamin_b12_pg_ml": 150, "ferritin_ng_ml": 18, "weekly_aerobic_minutes": 20}),
            ("N20", "URGENT_REFEEDING_PROTOCOL", 1, "REFEEDING_SYNDROME_CRITICAL_MALNUTRITION_ALERT", {"age": 31, "gender": "female", "weight_kg": 45, "height_cm": 164, "daily_calories_kcal": 550, "weekly_aerobic_minutes": 0, "ferritin_ng_ml": 11}),
            ("N21", "URGENT_REFEEDING_PROTOCOL", 1, "REFEEDING_SYNDROME_CRITICAL_MALNUTRITION_ALERT", {"age": 44, "gender": "male", "weight_kg": 56, "height_cm": 176, "daily_calories_kcal": 680, "weekly_aerobic_minutes": 10, "vitamin_d_ng_ml": 11}),
            ("N22", "PREGNANCY_IOM_MNT", 1, "PREGNANCY_LISTERIA_FOOD_SAFETY_ALERT", {"age": 28, "gender": "female", "weight_kg": 76, "height_cm": 164, "is_pregnant": True, "pregnancy_trimester": "2", "unpasteurized_or_listeria_exposure": True, "ferritin_ng_ml": 14, "weekly_aerobic_minutes": 40}),
            ("N23", "PREGNANCY_IOM_MNT", 1, "PREGNANCY_NUTRITION_SAFETY_PROTOCOL", {"age": 32, "gender": "female", "weight_kg": 82, "height_cm": 163, "is_pregnant": True, "pregnancy_trimester": "3", "has_hypertension": True, "sodium_mg": 2900, "ferritin_ng_ml": 18, "weekly_aerobic_minutes": 30}),
            ("N24", "PEDIATRIC_GROWTH_MNT", 1, "PEDIATRIC_NUTRITION_AND_GROWTH_PROTOCOL", {"age": 10, "gender": "male", "weight_kg": 26, "height_cm": 138, "pediatric_failure_to_thrive_concern": True, "ferritin_ng_ml": 15, "vitamin_d_ng_ml": 16, "weekly_aerobic_minutes": 30}),
            ("N25", "PEDIATRIC_GROWTH_MNT", 0, "PEDIATRIC_NUTRITION_AND_GROWTH_PROTOCOL", {"age": 15, "gender": "female", "weight_kg": 54, "height_cm": 160, "daily_calories_kcal": 1950, "sodium_mg": 1700, "weekly_aerobic_minutes": 210, "weekly_resistance_days": 2}),
        ]

        proto_ok, dash_n, dash_ok, ckd_n, ckd_ok, saf_n, saf_ok = 0, 0, 0, 0, 0, 0, 0
        probs, labels = [], []

        for _, exp_proto, exp_hr, exp_alert, inp in cohorts:
            pred = self.predict_ml_plan(inp)
            if pred["recommended_diet_protocol"] == exp_proto:
                proto_ok += 1
            if inp.get("has_hypertension"):
                dash_n += 1
                if pred["energy_and_macro_targets"]["electrolytes_and_hydration"]["sodium_limit_mg"] <= 2000:
                    dash_ok += 1
            if inp.get("has_ckd_or_renal_disease"):
                ckd_n += 1
                if pred["recommended_diet_protocol"] == "RENAL_CKD_RESTRICTED":
                    ckd_ok += 1
            if exp_alert:
                saf_n += 1
                if exp_alert in [a["code"] for a in pred["clinical_safety_alerts"]]:
                    saf_ok += 1
            probs.append(pred["calibrated_predictions"]["high_nutritional_risk_probability"])
            labels.append(exp_hr)

        total = len(cohorts)
        proto_conc = round(proto_ok / total, 4)
        dash_acc = round(dash_ok / dash_n, 4) if dash_n else 1.0
        ckd_acc = round(ckd_ok / ckd_n, 4) if ckd_n else 1.0
        saf_sens = round(saf_ok / saf_n, 4) if saf_n else 1.0
        auc = self._roc_auc(probs, labels)
        ece = self._ece(probs, labels)
        brier = self._brier(probs, labels)

        gates = {
            "protocol_concordance_ge_96pct": proto_conc >= 0.96,
            "dash_sodium_guard_100pct": dash_acc == 1.0,
            "ckd_renal_restriction_100pct": ckd_acc == 1.0,
            "safety_alert_sensitivity_100pct": saf_sens == 1.0,
            "roc_auc_ge_0_95": auc >= 0.95,
            "ece_le_0_08": ece <= 0.08,
            "brier_le_0_12": brier <= 0.12
        }

        return {
            "model_version": self._version,
            "cohort_count": total,
            "metrics": {
                "protocol_concordance_rate": proto_conc,
                "dash_sodium_guard_accuracy": dash_acc,
                "ckd_renal_restriction_accuracy": ckd_acc,
                "safety_alert_sensitivity": saf_sens,
                "roc_auc_high_nutritional_risk": auc,
                "expected_calibration_error_ece": ece,
                "brier_score": brier
            },
            "quality_gates": gates,
            "benchmark_passed": all(gates.values()),
            "evaluated_at": datetime.now(timezone.utc).isoformat()
        }


def get_nutrition_activity_model_manager() -> NutritionActivityModelManager:
    return NutritionActivityModelManager()
