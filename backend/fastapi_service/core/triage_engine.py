"""
Health Vibe AI - Critical Clinical Triage & Severity Scoring Engine
Implements deterministic clinical assessment rules, vital signs stratification,
and emergency escalation protocols conforming to Egyptian MOHP and international triage standards.
"""

from typing import Dict, Any, List, Optional, Tuple
from dataclasses import dataclass, field
from ..schemas.assessments import (
    VitalSignsInput,
    SymptomsInput,
    PriorityLevel,
    CaseStatus,
    TriggeredRule,
    TriageEvaluationResponse
)

@dataclass
class TriageEvaluationResult:
    score: int
    priority: PriorityLevel
    priority_label_ar: str
    priority_label_en: str
    is_emergency: bool
    emergency_instructions_ar: Optional[str]
    triggered_rules: List[TriggeredRule] = field(default_factory=list)

class TriageEngine:
    """
    Deterministic clinical scoring engine.
    Calculates physiological risk points, triggers red flags, and stratifies priority.
    """

    @staticmethod
    def evaluate_vitals(vitals: VitalSignsInput) -> Tuple[int, List[TriggeredRule], bool, Optional[str]]:
        score = 0
        triggered: List[TriggeredRule] = []
        is_emergency = False
        emergency_instructions = None

        # 1. SpO2 Oxygen Saturation Stratification
        if vitals.spo2 < 88.0:
            score += 50
            is_emergency = True
            emergency_instructions = "🚨 تحذير سريري حرج: نسبة الأكسجين منخفضة للغاية. يلزم التوجه لأقرب طوارئ أو طلب الإسعاف (123) فوراً."
            triggered.append(TriggeredRule(
                rule_id="R-O2-CRITICAL",
                label_ar="نقص حاد في تشبع الأكسجين (أقل من 88%)",
                label_en="Severe Hypoxemia (SpO2 < 88%)",
                severity_points=50
            ))
        elif vitals.spo2 < 92.0:
            score += 30
            triggered.append(TriggeredRule(
                rule_id="R-O2-LOW",
                label_ar="نقص أكسجين معتدل يستلزم فحصاً عاجلاً (88-91%)",
                label_en="Moderate Hypoxemia (88-91%)",
                severity_points=30
            ))
        elif vitals.spo2 < 95.0:
            score += 15
            triggered.append(TriggeredRule(
                rule_id="R-O2-BORDERLINE",
                label_ar="أكسجين في الحد الأدنى المقبول (92-94%)",
                label_en="Borderline Oxygen Saturation (92-94%)",
                severity_points=15
            ))

        # 2. Respiratory Rate (Tachypnea / Bradypnea)
        if vitals.respiratory_rate is not None:
            if vitals.respiratory_rate > 24:
                score += 20
                triggered.append(TriggeredRule(
                    rule_id="R-TACHYPNEA",
                    label_ar="تسارع معدل التنفس (أكثر من 24 نفس/د)",
                    label_en="Tachypnea (>24 breaths/min)",
                    severity_points=20
                ))
            elif vitals.respiratory_rate < 10:
                score += 25
                is_emergency = True
                if not emergency_instructions:
                    emergency_instructions = "🚨 تنبيه حرج: تباطؤ خطير في معدل التنفس (أقل من 10 أنفاس/د). يلزم تدخل طبي فوري."
                triggered.append(TriggeredRule(
                    rule_id="R-BRADYPNEA",
                    label_ar="تباطؤ تنفسي حرج (أقل من 10 نفس/د)",
                    label_en="Bradypnea (<10 breaths/min)",
                    severity_points=25
                ))

        # 3. Heart Rate (Severe Tachycardia / Bradycardia)
        if vitals.heart_rate is not None:
            if vitals.heart_rate > 130:
                score += 25
                triggered.append(TriggeredRule(
                    rule_id="R-HR-TACHY-SEVERE",
                    label_ar="تسارع نبض شديد (أكثر من 130 نبضة/د)",
                    label_en="Severe Tachycardia (>130 bpm)",
                    severity_points=25
                ))
            elif vitals.heart_rate > 100:
                score += 10
                triggered.append(TriggeredRule(
                    rule_id="R-HR-TACHY-MODERATE",
                    label_ar="تسارع نبض معتدل (101-130 نبضة/د)",
                    label_en="Moderate Tachycardia (101-130 bpm)",
                    severity_points=10
                ))
            elif vitals.heart_rate < 50:
                score += 20
                triggered.append(TriggeredRule(
                    rule_id="R-HR-BRADY",
                    label_ar="تباطؤ نبض حاد (أقل من 50 نبضة/د)",
                    label_en="Bradycardia (<50 bpm)",
                    severity_points=20
                ))

        # 4. Temperature Extremes (High Fever / Hypothermia)
        if vitals.temperature is not None:
            if vitals.temperature >= 39.5:
                score += 20
                triggered.append(TriggeredRule(
                    rule_id="R-FEVER-HIGH",
                    label_ar="حمى شديدة الارتفاع (39.5°م فأكثر)",
                    label_en="Hyperpyrexia (>= 39.5°C)",
                    severity_points=20
                ))
            elif vitals.temperature < 35.5:
                score += 25
                is_emergency = True
                if not emergency_instructions:
                    emergency_instructions = "🚨 تنبيه حرج: انخفاض حرارة الجسم الشديد (أقل من 35.5°م). يستدعي تدفئة وتقييماً عاجلاً."
                triggered.append(TriggeredRule(
                    rule_id="R-HYPOTHERMIA",
                    label_ar="انخفاض حرارة الجسم الحرج (أقل من 35.5°م)",
                    label_en="Hypothermia (< 35.5°C)",
                    severity_points=25
                ))

        return score, triggered, is_emergency, emergency_instructions

    @staticmethod
    def evaluate_symptoms(symptoms: SymptomsInput) -> Tuple[int, List[TriggeredRule], bool, Optional[str]]:
        score = 0
        triggered: List[TriggeredRule] = []
        is_emergency = False
        emergency_instructions = None

        # 1. Chest Pain (Immediate red flag for Acute Coronary Syndrome / Pulmonary Embolism)
        if symptoms.chest_pain:
            score += 35
            is_emergency = True
            emergency_instructions = "🚨 تنبيه: ألم الصدر الحاد يستوجب تخطيط قلب وفحص سريري طارئ لنفي المتلازمة الإكليلية."
            triggered.append(TriggeredRule(
                rule_id="R-CHEST-PAIN",
                label_ar="ألم أو ضغط مستمر بالصدر",
                label_en="Acute Persistent Chest Pain",
                severity_points=35
            ))

        # 2. Breathing Difficulty (Dyspnea)
        if symptoms.breathing_difficulty:
            score += 20
            triggered.append(TriggeredRule(
                rule_id="R-DYSPNEA",
                label_ar="صعوبة ملحوظة في التنفس أو نهجان",
                label_en="Respiratory Dyspnea",
                severity_points=20
            ))

        # 3. Severe Cough
        if symptoms.cough_severity == "severe":
            score += 10
            triggered.append(TriggeredRule(
                rule_id="R-COUGH-SEVERE",
                label_ar="سعال حاد مستمر مع نوبات اختناق",
                label_en="Severe Persistent Cough",
                severity_points=10
            ))

        # 4. Fever Symptom
        if symptoms.has_fever:
            score += 5
            triggered.append(TriggeredRule(
                rule_id="R-FEVER-SYMPTOM",
                label_ar="شعور بالحمى والقشعريرة",
                label_en="Subjective Fever / Chills",
                severity_points=5
            ))

        return score, triggered, is_emergency, emergency_instructions

    @classmethod
    def calculate_triage_score(
        cls,
        vitals: VitalSignsInput,
        symptoms: SymptomsInput
    ) -> TriageEvaluationResult:
        """
        Combines vital signs and clinical symptoms to produce a definitive triage evaluation.
        """
        vitals_score, vitals_rules, vitals_emergency, vitals_instr = cls.evaluate_vitals(vitals)
        symp_score, symp_rules, symp_emergency, symp_instr = cls.evaluate_symptoms(symptoms)

        total_score = vitals_score + symp_score
        all_rules = vitals_rules + symp_rules
        is_emergency = vitals_emergency or symp_emergency

        # Choose the most urgent instructions
        emergency_instructions = vitals_instr or symp_instr

        # Priority Stratification
        if total_score >= 50 or is_emergency:
            priority = PriorityLevel.CRITICAL
            label_ar = "حالة حرجة - طوارئ مستعجلة"
            label_en = "Critical Emergency"
        elif total_score >= 30:
            priority = PriorityLevel.HIGH
            label_ar = "أولوية مرتفعة - فحص عاجل"
            label_en = "High Priority - Urgent"
        elif total_score >= 15:
            priority = PriorityLevel.MEDIUM
            label_ar = "أولوية معتادة"
            label_en = "Medium Priority"
        else:
            priority = PriorityLevel.LOW
            label_ar = "حالة مستقرة / فحص روتيني"
            label_en = "Low Priority - Stable"

        return TriageEvaluationResult(
            score=total_score,
            priority=priority,
            priority_label_ar=label_ar,
            priority_label_en=label_en,
            is_emergency=is_emergency,
            emergency_instructions_ar=emergency_instructions,
            triggered_rules=all_rules
        )

    @staticmethod
    def calculate_spo2_trend(
        current_spo2: float,
        previous_spo2: Optional[float]
    ) -> Tuple[Optional[float], str]:
        """
        Calculates longitudinal SpO2 delta and clinical trajectory.
        """
        if previous_spo2 is None:
            return None, "التقييم الأول المسجل للمريض"

        delta = round(current_spo2 - previous_spo2, 1)

        if delta >= 2.0:
            trend_ar = "تحسن ملحوظ في تشبع الأكسجين"
        elif delta <= -2.0:
            trend_ar = "تراجع سريري يستلزم التدخل العاجل"
        else:
            trend_ar = "استقرار نسبي في نسبة الأكسجين"

        return delta, trend_ar
