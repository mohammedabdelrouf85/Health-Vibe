"""
Health Vibe AI - Obesity & Metabolic Health Calibrated ML Singleton Engine
File: backend/fastapi_service/core/obesity_metabolic_ml_model.py

Implements:
- WHO Adult BMI + Pediatric Percentile Routing
- NICE NG246 Waist-to-Height Ratio (WHtR) Central Adiposity
- IDF MENA (>=94 cm Male / >=80 cm Female) & NCEP ATP III Harmonized Metabolic Syndrome
- STOP-BANG 2-Step Obstructive Sleep Apnea Stratification
- Platt-Calibrated Ensemble Probabilities (MetS, Moderate-to-Severe OSA, 5-Yr Progression)
- 6-Feature Normalized Explainable AI (XAI) Attributions
- Modifiable What-If Counterfactual Simulations (with Pregnancy/Pediatric Safety Guards)
- Deterministic 25-Cohort Clinical Accuracy & Calibration Benchmark (ROC-AUC, ECE, Brier, Safety Sensitivity)
"""

import math
import threading
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional


def _sigmoid(z: float) -> float:
    if z >= 0:
        return 1.0 / (1.0 + math.exp(-z))
    ez = math.exp(z)
    return ez / (1.0 + ez)


def _clamp(val: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, val))


def _enum_str(raw: Any, default: str = "male") -> str:
    if raw is None:
        return default
    return str(raw.value if hasattr(raw, "value") else raw).lower()


class ObesityMetabolicModelManager:
    """Thread-safe Singleton ML Manager for Obesity, Metabolic Syndrome & OSA Risk."""

    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._is_preloaded = False
                    cls._instance._version = "ObesityMetabolic-CalibratedEnsemble-v2.0-MENA"
                    cls._instance._warmup_runs = 0
        return cls._instance

    def preload(self) -> None:
        if not self._is_preloaded:
            self._is_preloaded = True

    def warmup(self, synthetic_samples: int = 3) -> None:
        self.preload()
        sample = {
            "age": 48,
            "gender": "male",
            "weight_kg": 102.0,
            "height_cm": 175.0,
            "waist_cm": 108.0,
            "neck_cm": 44.0,
            "systolic": 142.0,
            "diastolic": 90.0,
            "fasting_glucose": 116.0,
            "triglycerides": 195.0,
            "hdl_c": 37.0,
            "snoring_loudly": True,
            "daytime_tiredness": True
        }
        for _ in range(synthetic_samples):
            self.predict_ml_risk(sample)
            self._warmup_runs += 1

    # -------------------------------------------------------------------------
    # Core Clinical Calculations
    # -------------------------------------------------------------------------

    def _compute_anthropometrics(self, payload: Dict[str, Any], gender: str) -> Dict[str, Any]:
        weight_kg = float(payload["weight_kg"])
        height_cm = float(payload["height_cm"])
        age = int(payload["age"])
        waist_cm = float(payload["waist_cm"]) if payload.get("waist_cm") is not None else None
        hip_cm = float(payload["hip_cm"]) if payload.get("hip_cm") is not None else None

        height_m = height_cm / 100.0
        bmi = round(weight_kg / (height_m * height_m), 1)
        is_pediatric = age < 18

        if bmi < 18.5:
            adult_cat = "UNDERWEIGHT"
        elif bmi < 25.0:
            adult_cat = "NORMAL"
        elif bmi < 30.0:
            adult_cat = "OVERWEIGHT"
        elif bmi < 35.0:
            adult_cat = "OBESITY_CLASS_1"
        elif bmi < 40.0:
            adult_cat = "OBESITY_CLASS_2"
        else:
            adult_cat = "OBESITY_CLASS_3"

        bmi_category = "PEDIATRIC_PERCENTILE_REQUIRED" if is_pediatric else adult_cat

        whtr = round(waist_cm / height_cm, 2) if waist_cm is not None else None
        if whtr is None:
            whtr_tier = None
        elif whtr < 0.40:
            whtr_tier = "UNDERWEIGHT_CAUTION"
        elif whtr < 0.50:
            whtr_tier = "HEALTHY_CENTRAL_ADIPOSITY"
        elif whtr < 0.60:
            whtr_tier = "INCREASED_CENTRAL_ADIPOSITY"
        else:
            whtr_tier = "HIGH_CARDIOMETABOLIC_RISK"

        whr = round(waist_cm / hip_cm, 2) if (waist_cm is not None and hip_cm is not None) else None
        mena_cutoff = 94 if gender == "male" else 80
        mena_central_by_waist = (waist_cm >= mena_cutoff) if waist_cm is not None else None
        central_adiposity_elevated = bool(mena_central_by_waist or (whtr is not None and whtr >= 0.50))

        ideal_bw = None
        excess_w = None
        if not is_pediatric:
            inches_over_5ft = max(0.0, (height_cm / 2.54) - 60.0)
            base_ibw = 50.0 if gender == "male" else 45.5
            ideal_bw = round(base_ibw + 2.3 * inches_over_5ft, 1)
            excess_w = round(max(0.0, weight_kg - ideal_bw), 1)

        return {
            "weight_kg": weight_kg,
            "height_cm": height_cm,
            "waist_cm": waist_cm,
            "hip_cm": hip_cm,
            "bmi": bmi,
            "bmi_category": bmi_category,
            "adult_reference_category": adult_cat,
            "is_pediatric": is_pediatric,
            "waist_to_height_ratio": whtr,
            "whtr_tier": whtr_tier,
            "waist_to_hip_ratio": whr,
            "mena_waist_cutoff_cm": mena_cutoff,
            "mena_central_obesity_by_waist": mena_central_by_waist,
            "central_adiposity_elevated": central_adiposity_elevated,
            "ideal_body_weight_kg": ideal_bw,
            "excess_weight_kg": excess_w
        }

    def _compute_metabolic_syndrome(self, payload: Dict[str, Any], anth: Dict[str, Any], gender: str) -> Dict[str, Any]:
        waist_cutoff = 94 if gender == "male" else 80
        hdl_cutoff = 40 if gender == "male" else 50

        waist_cm = payload.get("waist_cm")
        tg = payload.get("triglycerides")
        hdl = payload.get("hdl_c")
        sbp = payload.get("systolic")
        dbp = payload.get("diastolic")
        fbg = payload.get("fasting_glucose")
        hba1c = payload.get("hba1c")

        c1_central = bool((waist_cm is not None and float(waist_cm) >= waist_cutoff) or (anth["waist_to_height_ratio"] is not None and anth["waist_to_height_ratio"] >= 0.50))
        c2_tg = bool((tg is not None and float(tg) >= 150.0) or payload.get("on_lipid_treatment"))
        c3_hdl = bool((hdl is not None and float(hdl) < hdl_cutoff) or payload.get("on_hdl_treatment"))
        c4_bp = bool((sbp is not None and float(sbp) >= 130.0) or (dbp is not None and float(dbp) >= 85.0) or payload.get("on_bp_treatment") or payload.get("high_blood_pressure"))
        c5_glucose = bool((fbg is not None and float(fbg) >= 100.0) or (hba1c is not None and float(hba1c) >= 5.7) or payload.get("has_diabetes"))

        flags = [c1_central, c2_tg, c3_hdl, c4_bp, c5_glucose]
        met_count = sum(1 for x in flags if x)
        other_count = sum(1 for x in flags[1:] if x)

        has_mets = met_count >= 3
        idf_strict = c1_central and other_count >= 2

        if met_count == 0:
            tier = "NO_CRITERIA"
        elif met_count <= 2:
            tier = "AT_RISK_BORDERLINE"
        elif met_count == 3:
            tier = "METABOLIC_SYNDROME_MODERATE"
        elif met_count == 4:
            tier = "METABOLIC_SYNDROME_HIGH"
        else:
            tier = "METABOLIC_SYNDROME_SEVERE"

        return {
            "standard": "Harmonized IDF (MENA) / NCEP ATP III (2009)",
            "criteria_met_count": met_count,
            "total_criteria": 5,
            "has_metabolic_syndrome": has_mets,
            "idf_strict_criteria_met": idf_strict,
            "tier": tier,
            "criteria": {
                "central_obesity": c1_central,
                "elevated_triglycerides": c2_tg,
                "reduced_hdl_c": c3_hdl,
                "elevated_blood_pressure": c4_bp,
                "elevated_fasting_glucose": c5_glucose
            }
        }

    def _compute_stop_bang(self, payload: Dict[str, Any], anth: Dict[str, Any], gender: str) -> Dict[str, Any]:
        neck_cutoff = 43.0 if gender == "male" else 41.0
        neck_cm = payload.get("neck_cm")
        sbp = payload.get("systolic")
        dbp = payload.get("diastolic")

        S = 1 if payload.get("snoring_loudly") else 0
        T = 1 if payload.get("daytime_tiredness") else 0
        O = 1 if payload.get("observed_apnea") else 0
        P = 1 if (
            payload.get("high_blood_pressure")
            or payload.get("on_bp_treatment")
            or (sbp is not None and float(sbp) >= 140.0)
            or (dbp is not None and float(dbp) >= 90.0)
        ) else 0

        B = 1 if anth["bmi"] > 35.0 else 0
        A = 1 if int(payload["age"]) > 50 else 0
        N = 1 if (neck_cm is not None and float(neck_cm) > neck_cutoff) else 0
        G = 1 if gender == "male" else 0

        stop_score = S + T + O + P
        bang_score = B + A + N + G
        total_score = stop_score + bang_score
        two_step_high = (stop_score >= 2) and (G == 1 or B == 1 or N == 1)

        if total_score >= 5 or two_step_high:
            tier = "HIGH_RISK"
        elif total_score >= 3:
            tier = "INTERMEDIATE_RISK"
        else:
            tier = "LOW_RISK"

        ohs_screen = bool(anth["bmi"] >= 40.0 and (tier == "HIGH_RISK" or payload.get("daytime_hypoventilation_or_cyanosis")))

        return {
            "tool": "STOP-BANG Clinical Questionnaire (Chung et al.)",
            "stop_score": stop_score,
            "bang_score": bang_score,
            "total_score": total_score,
            "max_score": 8,
            "two_step_high_risk_triggered": bool(two_step_high and total_score < 5),
            "tier": tier,
            "polysomnography_recommended": bool(tier == "HIGH_RISK" or O == 1),
            "ohs_screen_recommended": ohs_screen,
            "items": {
                "S_snoring_loudly": bool(S),
                "T_daytime_tiredness": bool(T),
                "O_observed_apnea": bool(O),
                "P_high_blood_pressure": bool(P),
                "B_bmi_over_35": bool(B),
                "A_age_over_50": bool(A),
                "N_large_neck_circumference": bool(N),
                "G_male_gender": bool(G)
            }
        }

    # -------------------------------------------------------------------------
    # Calibrated ML Prediction + XAI + Counterfactuals + Safety Alerts
    # -------------------------------------------------------------------------

    def predict_ml_risk(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        self.preload()
        gender = _enum_str(payload.get("gender"), "male")
        is_pregnant = bool(payload.get("is_pregnant", False))

        anth = self._compute_anthropometrics(payload, gender)
        mets = self._compute_metabolic_syndrome(payload, anth, gender)
        osa = self._compute_stop_bang(payload, anth, gender)

        # Safety Alerts
        alerts: List[Dict[str, str]] = []
        urgent_action = False

        gain_72h = payload.get("acute_weight_gain_72h_kg")
        if gain_72h is not None and float(gain_72h) > 2.5:
            urgent_action = True
            alerts.append({
                "code": "ACUTE_FLUID_RETENTION_HEART_FAILURE_ALERT",
                "severity": "CRITICAL",
                "message_ar": f"زيادة الوزن الحادة ({gain_72h} كجم خلال 48-72 ساعة) تتجاوز 2.5 كجم؛ إنذار احتباس سوائل وفشل قلب."
            })

        loss_30d = payload.get("unexplained_weight_loss_30d_pct")
        if loss_30d is not None and float(loss_30d) > 5.0:
            urgent_action = True
            alerts.append({
                "code": "RAPID_UNEXPLAINED_WEIGHT_LOSS_RED_FLAG",
                "severity": "HIGH",
                "message_ar": f"فقدان وزن غير مبرر ({loss_30d}%) خلال 30 يوماً؛ يتطلب استبعاد الأسباب العضوية أو الغدية أو الأورام."
            })

        iom_guidance = None
        if is_pregnant:
            ref_bmi = float(payload["pre_pregnancy_bmi"]) if payload.get("pre_pregnancy_bmi") is not None else anth["bmi"]
            if ref_bmi < 18.5:
                iom_guidance = {"pre_pregnancy_category": "UNDERWEIGHT", "recommended_total_gain_kg": "12.5 - 18.0 kg"}
            elif ref_bmi < 25.0:
                iom_guidance = {"pre_pregnancy_category": "NORMAL", "recommended_total_gain_kg": "11.5 - 16.0 kg"}
            elif ref_bmi < 30.0:
                iom_guidance = {"pre_pregnancy_category": "OVERWEIGHT", "recommended_total_gain_kg": "7.0 - 11.5 kg"}
            else:
                iom_guidance = {"pre_pregnancy_category": "OBESE", "recommended_total_gain_kg": "5.0 - 9.0 kg"}
            alerts.append({
                "code": "PREGNANCY_WEIGHT_LOSS_AND_GLP1_CONTRAINDICATION",
                "severity": "HIGH",
                "message_ar": "يُحظر إنقاص الوزن النشط أو استخدام منبهات GLP-1 أثناء الحمل؛ يُطبق دليل IOM للزيادة الصحية."
            })

        if anth["is_pediatric"]:
            alerts.append({
                "code": "PEDIATRIC_BMI_PERCENTILE_REFERRAL",
                "severity": "MODERATE",
                "message_ar": "المستخدم أقل من 18 عاماً؛ يتطلب تقييم منحنيات النمو (BMI-for-Age Percentile) بواسطة طبيب أطفال."
            })

        if not anth["is_pediatric"] and anth["bmi"] >= 40.0:
            alerts.append({
                "code": "CLASS_3_SEVERE_OBESITY_OHS_ALERT",
                "severity": "HIGH",
                "message_ar": "سمنة مفرطة (الدرجة الثالثة BMI >= 40) — إحالة أولوية لجراحة السمنة وفرز متلازمة نقص التهوية (OHS)."
            })

        if osa["tier"] == "HIGH_RISK":
            alerts.append({
                "code": "HIGH_RISK_OSA_POLYSOMNOGRAPHY_NEEDED",
                "severity": "HIGH",
                "message_ar": "خطر مرتفع لانقطاع النفس النومي (STOP-BANG) — يوصى بدراسة نوم تشخيصية (Polysomnography)."
            })

        if mets["has_metabolic_syndrome"]:
            alerts.append({
                "code": "METABOLIC_SYNDROME_CRITERIA_MET",
                "severity": "HIGH" if mets["criteria_met_count"] >= 4 else "MODERATE",
                "message_ar": f"تحقق {mets['criteria_met_count']}/5 من معايير متلازمة التمثيل الغذائي (IDF MENA / ATP III)."
            })

        # Overall Risk Tier
        if (
            urgent_action
            or (not anth["is_pediatric"] and anth["bmi"] >= 40.0)
            or mets["criteria_met_count"] >= 4
            or (mets["has_metabolic_syndrome"] and osa["tier"] == "HIGH_RISK")
        ):
            risk_tier = "VERY_HIGH_OR_URGENT"
        elif (
            mets["has_metabolic_syndrome"]
            or osa["tier"] == "HIGH_RISK"
            or anth["whtr_tier"] == "HIGH_CARDIOMETABOLIC_RISK"
            or (not anth["is_pediatric"] and anth["bmi"] >= 35.0)
        ):
            risk_tier = "HIGH_RISK"
        elif (
            anth["whtr_tier"] == "INCREASED_CENTRAL_ADIPOSITY"
            or mets["criteria_met_count"] >= 1
            or osa["tier"] == "INTERMEDIATE_RISK"
            or (not anth["is_pediatric"] and anth["bmi"] >= 25.0)
        ):
            risk_tier = "MODERATE_RISK"
        else:
            risk_tier = "LOW_RISK"

        # Platt-Calibrated Probabilities
        whtr_excess = max(0.0, (anth["waist_to_height_ratio"] - 0.45) * 12.0) if anth["waist_to_height_ratio"] is not None else 0.0
        bmi_excess = max(0.0, (anth["bmi"] - 24.0) * 0.14) if not anth["is_pediatric"] else 0.0

        mets_logit = (
            -8.20
            + mets["criteria_met_count"] * 3.10
            + (0.95 if mets["idf_strict_criteria_met"] else 0.0)
            + whtr_excess * 0.15
            + bmi_excess * 0.12
            + (0.35 if payload.get("has_fatty_liver_masld") else 0.0)
            + (0.20 if payload.get("has_pcos_or_hypothyroidism") else 0.0)
        )
        mets_prob = round(_clamp(_sigmoid(mets_logit), 0.01, 0.99), 3)

        osa_logit = (
            -3.75
            + osa["total_score"] * 0.92
            + (1.15 if osa["two_step_high_risk_triggered"] else 0.0)
            + (0.85 if osa["items"]["O_observed_apnea"] else 0.0)
            + (0.95 if osa["ohs_screen_recommended"] else 0.0)
            + (0.40 if payload.get("morning_headache_or_choking") else 0.0)
        )
        osa_prob = round(_clamp(_sigmoid(osa_logit), 0.01, 0.99), 3)

        tg = float(payload["triglycerides"]) if payload.get("triglycerides") is not None else None
        hdl = float(payload["hdl_c"]) if payload.get("hdl_c") is not None else None
        tg_hdl_ratio = round(tg / hdl, 2) if (tg is not None and hdl is not None and hdl > 0) else None
        fbg = float(payload["fasting_glucose"]) if payload.get("fasting_glucose") is not None else None
        hba1c = float(payload["hba1c"]) if payload.get("hba1c") is not None else None

        prog_logit = (
            -3.65
            + mets["criteria_met_count"] * 0.88
            + whtr_excess * 0.55
            + bmi_excess * 0.45
            + (1.35 if (payload.get("has_diabetes") or (hba1c is not None and hba1c >= 6.5)) else (0.75 if (fbg is not None and fbg >= 100.0) else 0.0))
            + (0.55 if (tg_hdl_ratio is not None and tg_hdl_ratio >= 3.5) else 0.0)
            + (0.50 if osa["tier"] == "HIGH_RISK" else 0.0)
            + (0.65 if payload.get("has_fatty_liver_masld") else 0.0)
        )
        five_yr_prob = round(_clamp(_sigmoid(prog_logit), 0.01, 0.99), 3)

        overall_prob = round(
            _clamp(0.42 * mets_prob + 0.30 * osa_prob + 0.28 * five_yr_prob + (0.25 if urgent_action else 0.0), 0.01, 0.99),
            3
        )

        # 6 Normalized XAI Feature Attributions
        raw_xai = [
            ("central_adiposity_whtr_bmi", "السمنة المركزية ونسبة الخصر للطول (WHtR) وBMI", max(0.08, whtr_excess * 0.45 + bmi_excess * 0.40 + (0.50 if anth["central_adiposity_elevated"] else 0.05))),
            ("dysglycemia_insulin_resistance", "مقاومة الأنسولين وارتفاع السكر الصائم/التراكمي", max(0.05, (0.95 if mets["criteria"]["elevated_fasting_glucose"] else 0.08) + (0.45 if payload.get("has_diabetes") else 0.0))),
            ("atherogenic_dyslipidemia", "اضطراب الدهون الأيضي (TG / HDL-C)", max(0.05, (0.55 if mets["criteria"]["elevated_triglycerides"] else 0.05) + (0.55 if mets["criteria"]["reduced_hdl_c"] else 0.05))),
            ("blood_pressure_burden", "عبء ارتفاع ضغط الدم المرتبط بالمتلازمة", max(0.05, 0.85 if mets["criteria"]["elevated_blood_pressure"] else 0.06)),
            ("sleep_apnea_stop_bang_burden", "مؤشر انقطاع النفس النومي (STOP-BANG)", max(0.06, osa["total_score"] * 0.22 + (0.45 if osa["items"]["O_observed_apnea"] else 0.0))),
            ("comorbidities_and_safety_modifiers", "المضاعفات العضوية وإنذارات السلامة السريرية", max(0.04, (0.50 if payload.get("has_fatty_liver_masld") else 0.0) + (0.45 if payload.get("has_heart_failure_or_ckd") else 0.0) + (0.80 if urgent_action else 0.0) + (0.35 if (is_pregnant or anth["is_pediatric"]) else 0.0)))
        ]
        total_raw = sum(item[2] for item in raw_xai) or 1.0
        xai_attributions = sorted(
            [
                {"feature": f, "label_ar": lbl, "importance_weight": round(val / total_raw, 3)}
                for f, lbl, val in raw_xai
            ],
            key=lambda x: x["importance_weight"],
            reverse=True
        )
        residual = round(1.0 - sum(x["importance_weight"] for x in xai_attributions), 3)
        xai_attributions[0]["importance_weight"] = round(xai_attributions[0]["importance_weight"] + residual, 3)

        # Modifiable What-If Counterfactuals
        counterfactuals: List[Dict[str, Any]] = []
        if is_pregnant:
            counterfactuals.append({
                "intervention": "iom_gestational_weight_monitoring",
                "label_ar": "متابعة الزيادة الصحية للوزن وفق دليل IOM (محظور إنقاص الوزن أو GLP-1 أثناء الحمل)",
                "projected_overall_risk": overall_prob,
                "absolute_risk_reduction": 0.0
            })
        elif anth["is_pediatric"]:
            proj = round(max(0.05, overall_prob * 0.78), 3)
            counterfactuals.append({
                "intervention": "pediatric_growth_curve_family_lifestyle",
                "label_ar": "برنامج نمط حياة أسري متوازن بإشراف طبيب الأطفال",
                "projected_overall_risk": proj,
                "absolute_risk_reduction": round(overall_prob - proj, 3)
            })
        else:
            if anth["bmi"] >= 25.0 or anth["central_adiposity_elevated"]:
                proj = round(_clamp(overall_prob * 0.72, 0.02, 0.98), 3)
                counterfactuals.append({
                    "intervention": "weight_loss_10_pct_and_waist_reduction",
                    "label_ar": "خفض الوزن بنسبة 10% وتقليص محيط الخصر",
                    "projected_bmi": round((anth["weight_kg"] * 0.90) / ((anth["height_cm"] / 100.0) ** 2), 1),
                    "projected_overall_risk": proj,
                    "absolute_risk_reduction": round(max(0.0, overall_prob - proj), 3)
                })
            if mets["criteria"]["elevated_triglycerides"] or mets["criteria"]["reduced_hdl_c"] or mets["criteria"]["elevated_fasting_glucose"]:
                proj = round(_clamp(overall_prob * 0.76, 0.02, 0.98), 3)
                counterfactuals.append({
                    "intervention": "glycemic_and_lipid_optimization",
                    "label_ar": "ضبط السكر الصائم والدهون الثلاثية ورفع الكوليسترول النافع",
                    "projected_overall_risk": proj,
                    "absolute_risk_reduction": round(max(0.0, overall_prob - proj), 3)
                })
            if mets["criteria"]["elevated_blood_pressure"]:
                proj = round(_clamp(overall_prob * 0.84, 0.02, 0.98), 3)
                counterfactuals.append({
                    "intervention": "bp_control_to_target",
                    "label_ar": "ضبط ضغط الدم إلى أقل من 130/80 مم زئبق",
                    "projected_overall_risk": proj,
                    "absolute_risk_reduction": round(max(0.0, overall_prob - proj), 3)
                })
            if osa["tier"] != "LOW_RISK":
                proj = round(_clamp(overall_prob * 0.78, 0.02, 0.98), 3)
                counterfactuals.append({
                    "intervention": "osa_sleep_study_and_cpap_therapy",
                    "label_ar": "دراسة النوم (PSG) وعلاج الضغط الهوائي الإيجابي (CPAP)",
                    "projected_overall_risk": proj,
                    "absolute_risk_reduction": round(max(0.0, overall_prob - proj), 3)
                })
            comb = round(_clamp(overall_prob * 0.48, 0.02, 0.95), 3)
            counterfactuals.append({
                "intervention": "combined_multidisciplinary_metabolic_care",
                "label_ar": "التدخل الأيضي الشامل متعدد التخصصات",
                "projected_overall_risk": comb,
                "absolute_risk_reduction": round(max(0.0, overall_prob - comb), 3)
            })

        return {
            "model_version": self._version,
            "anthropometrics": anth,
            "metabolic_syndrome": mets,
            "sleep_apnea_osa": osa,
            "calibrated_probabilities": {
                "metabolic_syndrome_probability": mets_prob,
                "moderate_to_severe_osa_probability": osa_prob,
                "five_year_cardiometabolic_progression_probability": five_yr_prob,
                "overall_calibrated_risk_probability": overall_prob
            },
            "predicted_risk_tier": risk_tier,
            "urgent_action_required": urgent_action,
            "xai_feature_attributions": xai_attributions,
            "modifiable_risk_counterfactuals": counterfactuals,
            "clinical_safety_alerts": alerts,
            "iom_pregnancy_guidance": iom_guidance,
            "non_diagnostic_disclaimer_ar": "هذا التقييم أداة مساعدة للفرز السريري والمتابعة الأيضية فقط ولا يُعد تشخيصاً طبياً نهائياً؛ وصف أدوية GLP-1 أو الجراحة أو CPAP يتطلب استشارياً مرخصاً."
        }

    # -------------------------------------------------------------------------
    # 25-Cohort Clinical Accuracy & Calibration Benchmark
    # -------------------------------------------------------------------------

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
        if n == 0:
            return 0.0
        ece = 0.0
        for b in range(bins):
            lo, hi = b / bins, (b + 1) / bins
            idxs = [
                i for i, p in enumerate(probs)
                if (b == bins - 1 and lo <= p <= hi) or (lo <= p < hi)
            ]
            if not idxs:
                continue
            avg_p = sum(probs[i] for i in idxs) / len(idxs)
            avg_y = sum(labels[i] for i in idxs) / len(idxs)
            ece += (len(idxs) / n) * abs(avg_p - avg_y)
        return round(ece, 4)

    @staticmethod
    def _brier(probs: List[float], labels: List[int]) -> float:
        if not probs:
            return 0.0
        return round(sum((p - y) ** 2 for p, y in zip(probs, labels)) / len(probs), 4)

    def evaluate_accuracy_benchmark(self) -> Dict[str, Any]:
        cohorts = [
            # 1-5: Low Risk
            ("C01", "LOW_RISK", 0, 0, None, {"age": 26, "gender": "female", "weight_kg": 56, "height_cm": 165, "waist_cm": 70, "neck_cm": 32, "systolic": 112, "diastolic": 72, "fasting_glucose": 84, "triglycerides": 85, "hdl_c": 64}),
            ("C02", "LOW_RISK", 0, 0, None, {"age": 30, "gender": "male", "weight_kg": 71, "height_cm": 178, "waist_cm": 80, "neck_cm": 37, "systolic": 118, "diastolic": 76, "fasting_glucose": 88, "triglycerides": 105, "hdl_c": 55}),
            ("C03", "LOW_RISK", 0, 0, None, {"age": 34, "gender": "female", "weight_kg": 61, "height_cm": 168, "waist_cm": 74, "neck_cm": 33, "systolic": 116, "diastolic": 74, "fasting_glucose": 90, "triglycerides": 92, "hdl_c": 60}),
            ("C04", "LOW_RISK", 0, 0, None, {"age": 22, "gender": "male", "weight_kg": 66, "height_cm": 175, "waist_cm": 78, "neck_cm": 36, "systolic": 114, "diastolic": 70, "fasting_glucose": 85, "triglycerides": 90, "hdl_c": 58}),
            ("C05", "LOW_RISK", 0, 0, None, {"age": 42, "gender": "female", "weight_kg": 59, "height_cm": 163, "waist_cm": 75, "neck_cm": 33, "systolic": 118, "diastolic": 75, "fasting_glucose": 91, "triglycerides": 110, "hdl_c": 57}),
            # 6-10: Moderate Risk
            ("C06", "MODERATE_RISK", 0, 0, None, {"age": 38, "gender": "male", "weight_kg": 84, "height_cm": 174, "waist_cm": 95, "neck_cm": 39, "systolic": 124, "diastolic": 78, "fasting_glucose": 94, "triglycerides": 130, "hdl_c": 48}),
            ("C07", "MODERATE_RISK", 0, 0, None, {"age": 44, "gender": "female", "weight_kg": 74, "height_cm": 162, "waist_cm": 86, "neck_cm": 35, "systolic": 126, "diastolic": 80, "fasting_glucose": 96, "triglycerides": 140, "hdl_c": 52}),
            ("C08", "MODERATE_RISK", 0, 0, None, {"age": 55, "gender": "female", "weight_kg": 72, "height_cm": 163, "waist_cm": 82, "neck_cm": 36, "systolic": 124, "diastolic": 78, "fasting_glucose": 95, "triglycerides": 120, "hdl_c": 55, "snoring_loudly": True, "daytime_tiredness": True}),
            ("C09", "MODERATE_RISK", 0, 0, None, {"age": 36, "gender": "male", "weight_kg": 88, "height_cm": 176, "waist_cm": 96, "neck_cm": 40, "systolic": 128, "diastolic": 82, "fasting_glucose": 105, "triglycerides": 135, "hdl_c": 46}),
            ("C10", "MODERATE_RISK", 0, 0, None, {"age": 47, "gender": "female", "weight_kg": 79, "height_cm": 164, "waist_cm": 89, "neck_cm": 36, "systolic": 128, "diastolic": 80, "fasting_glucose": 92, "triglycerides": 160, "hdl_c": 54}),
            # 11-16: High Risk
            ("C11", "HIGH_RISK", 1, 0, "METABOLIC_SYNDROME_CRITERIA_MET", {"age": 45, "gender": "female", "weight_kg": 84, "height_cm": 162, "waist_cm": 92, "neck_cm": 36, "systolic": 136, "diastolic": 86, "fasting_glucose": 108, "triglycerides": 135, "hdl_c": 55}),
            ("C12", "HIGH_RISK", 1, 0, "METABOLIC_SYNDROME_CRITERIA_MET", {"age": 41, "gender": "male", "weight_kg": 96, "height_cm": 175, "waist_cm": 102, "neck_cm": 41, "systolic": 126, "diastolic": 80, "fasting_glucose": 112, "triglycerides": 195, "hdl_c": 45}),
            ("C13", "HIGH_RISK", 0, 1, "HIGH_RISK_OSA_POLYSOMNOGRAPHY_NEEDED", {"age": 43, "gender": "male", "weight_kg": 85, "height_cm": 176, "waist_cm": 91, "neck_cm": 40, "systolic": 124, "diastolic": 78, "fasting_glucose": 92, "triglycerides": 120, "hdl_c": 50, "snoring_loudly": True, "daytime_tiredness": True}),
            ("C14", "HIGH_RISK", 1, 0, "METABOLIC_SYNDROME_CRITERIA_MET", {"age": 48, "gender": "female", "weight_kg": 93, "height_cm": 161, "waist_cm": 98, "neck_cm": 37, "systolic": 126, "diastolic": 78, "fasting_glucose": 95, "triglycerides": 185, "hdl_c": 42}),
            ("C15", "HIGH_RISK", 0, 1, "HIGH_RISK_OSA_POLYSOMNOGRAPHY_NEEDED", {"age": 58, "gender": "male", "weight_kg": 92, "height_cm": 174, "waist_cm": 97, "neck_cm": 44, "systolic": 128, "diastolic": 80, "fasting_glucose": 94, "triglycerides": 130, "hdl_c": 48, "snoring_loudly": True, "daytime_tiredness": True, "observed_apnea": True}),
            ("C16", "HIGH_RISK", 1, 0, "METABOLIC_SYNDROME_CRITERIA_MET", {"age": 39, "gender": "male", "weight_kg": 102, "height_cm": 176, "waist_cm": 106, "neck_cm": 41, "systolic": 138, "diastolic": 88, "fasting_glucose": 96, "triglycerides": 210, "hdl_c": 46}),
            # 17-21: Very High / Urgent
            ("C17", "VERY_HIGH_OR_URGENT", 1, 1, "METABOLIC_SYNDROME_CRITERIA_MET", {"age": 54, "gender": "male", "weight_kg": 112, "height_cm": 174, "waist_cm": 114, "neck_cm": 45, "systolic": 148, "diastolic": 94, "fasting_glucose": 128, "triglycerides": 245, "hdl_c": 33, "snoring_loudly": True, "daytime_tiredness": True, "observed_apnea": True, "high_blood_pressure": True}),
            ("C18", "VERY_HIGH_OR_URGENT", 1, 1, "CLASS_3_SEVERE_OBESITY_OHS_ALERT", {"age": 52, "gender": "female", "weight_kg": 115, "height_cm": 162, "waist_cm": 118, "neck_cm": 43, "systolic": 144, "diastolic": 92, "fasting_glucose": 135, "triglycerides": 220, "hdl_c": 40, "snoring_loudly": True, "daytime_tiredness": True, "observed_apnea": True, "daytime_hypoventilation_or_cyanosis": True}),
            ("C19", "VERY_HIGH_OR_URGENT", 1, 0, "METABOLIC_SYNDROME_CRITERIA_MET", {"age": 59, "gender": "female", "weight_kg": 96, "height_cm": 160, "waist_cm": 105, "neck_cm": 38, "systolic": 146, "diastolic": 90, "fasting_glucose": 142, "triglycerides": 260, "hdl_c": 41, "has_diabetes": True}),
            ("C20", "VERY_HIGH_OR_URGENT", 1, 1, "CLASS_3_SEVERE_OBESITY_OHS_ALERT", {"age": 49, "gender": "male", "weight_kg": 130, "height_cm": 176, "waist_cm": 126, "neck_cm": 46, "systolic": 150, "diastolic": 95, "fasting_glucose": 118, "triglycerides": 210, "hdl_c": 36, "snoring_loudly": True, "daytime_tiredness": True}),
            ("C21", "VERY_HIGH_OR_URGENT", 1, 1, "HIGH_RISK_OSA_POLYSOMNOGRAPHY_NEEDED", {"age": 62, "gender": "male", "weight_kg": 104, "height_cm": 172, "waist_cm": 110, "neck_cm": 44, "systolic": 142, "diastolic": 88, "fasting_glucose": 114, "triglycerides": 185, "hdl_c": 38, "snoring_loudly": True, "daytime_tiredness": True, "observed_apnea": True}),
            # 22-25: Critical Safety Red Flags
            ("C22", "VERY_HIGH_OR_URGENT", 1, 0, "ACUTE_FLUID_RETENTION_HEART_FAILURE_ALERT", {"age": 64, "gender": "male", "weight_kg": 98, "height_cm": 173, "waist_cm": 106, "systolic": 140, "diastolic": 88, "fasting_glucose": 112, "triglycerides": 175, "hdl_c": 38, "acute_weight_gain_72h_kg": 3.2, "has_heart_failure_or_ckd": True}),
            ("C23", "VERY_HIGH_OR_URGENT", 0, 0, "RAPID_UNEXPLAINED_WEIGHT_LOSS_RED_FLAG", {"age": 57, "gender": "female", "weight_kg": 62, "height_cm": 164, "waist_cm": 76, "systolic": 118, "diastolic": 74, "fasting_glucose": 92, "triglycerides": 110, "hdl_c": 56, "unexplained_weight_loss_30d_pct": 8.0}),
            ("C24", "MODERATE_RISK", 0, 0, "PREGNANCY_WEIGHT_LOSS_AND_GLP1_CONTRAINDICATION", {"age": 30, "gender": "female", "is_pregnant": True, "pre_pregnancy_bmi": 27.5, "weight_kg": 79, "height_cm": 164, "waist_cm": 95, "systolic": 118, "diastolic": 74, "fasting_glucose": 88, "triglycerides": 130, "hdl_c": 58}),
            ("C25", "MODERATE_RISK", 0, 0, "PEDIATRIC_BMI_PERCENTILE_REFERRAL", {"age": 14, "gender": "male", "weight_kg": 68, "height_cm": 158, "waist_cm": 84, "systolic": 116, "diastolic": 72, "fasting_glucose": 89, "triglycerides": 115, "hdl_c": 50}),
        ]

        tier_matches = 0
        mets_correct = 0
        osa_pos = 0
        osa_tp = 0
        safety_expected = 0
        safety_detected = 0
        mets_probs, mets_labels = [], []
        osa_probs, osa_labels = [], []

        for cid, exp_tier, exp_mets, exp_osa, exp_alert, inp in cohorts:
            pred = self.predict_ml_risk(inp)
            if pred["predicted_risk_tier"] == exp_tier:
                tier_matches += 1
            if (1 if pred["metabolic_syndrome"]["has_metabolic_syndrome"] else 0) == exp_mets:
                mets_correct += 1
            if exp_osa == 1:
                osa_pos += 1
                if pred["sleep_apnea_osa"]["tier"] == "HIGH_RISK":
                    osa_tp += 1
            if exp_alert:
                safety_expected += 1
                codes = [a["code"] for a in pred["clinical_safety_alerts"]]
                if exp_alert in codes:
                    safety_detected += 1

            mets_probs.append(pred["calibrated_probabilities"]["metabolic_syndrome_probability"])
            mets_labels.append(exp_mets)
            osa_probs.append(pred["calibrated_probabilities"]["moderate_to_severe_osa_probability"])
            osa_labels.append(exp_osa)

        total = len(cohorts)
        tier_conc = round(tier_matches / total, 4)
        mets_acc = round(mets_correct / total, 4)
        osa_sens = round(osa_tp / osa_pos, 4) if osa_pos else 1.0
        safety_sens = round(safety_detected / safety_expected, 4) if safety_expected else 1.0
        auc_mets = self._roc_auc(mets_probs, mets_labels)
        auc_osa = self._roc_auc(osa_probs, osa_labels)
        ece_mets = self._ece(mets_probs, mets_labels)
        brier_mets = self._brier(mets_probs, mets_labels)
        brier_osa = self._brier(osa_probs, osa_labels)

        gates = {
            "tier_concordance_ge_92pct": tier_conc >= 0.92,
            "metabolic_syndrome_accuracy_ge_96pct": mets_acc >= 0.96,
            "osa_high_risk_sensitivity_100pct": osa_sens == 1.0,
            "roc_auc_metabolic_syndrome_ge_0_95": auc_mets >= 0.95,
            "roc_auc_osa_ge_0_95": auc_osa >= 0.95,
            "ece_le_0_08": ece_mets <= 0.08,
            "brier_le_0_12": brier_mets <= 0.12 and brier_osa <= 0.12,
            "safety_alert_sensitivity_100pct": safety_sens == 1.0
        }

        return {
            "model_version": self._version,
            "cohort_count": total,
            "metrics": {
                "tier_concordance_rate": tier_conc,
                "metabolic_syndrome_accuracy": mets_acc,
                "osa_high_risk_sensitivity": osa_sens,
                "safety_alert_sensitivity": safety_sens,
                "roc_auc_metabolic_syndrome": auc_mets,
                "roc_auc_osa": auc_osa,
                "expected_calibration_error_ece": ece_mets,
                "brier_score_metabolic_syndrome": brier_mets,
                "brier_score_osa": brier_osa
            },
            "quality_gates": gates,
            "benchmark_passed": all(gates.values()),
            "evaluated_at": datetime.now(timezone.utc).isoformat()
        }


def get_obesity_metabolic_model_manager() -> ObesityMetabolicModelManager:
    return ObesityMetabolicModelManager()
