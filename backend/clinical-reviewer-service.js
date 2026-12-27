/**
 * HEALTH VIBE AI - CLINICAL REVIEWER GOVERNANCE & CERTIFICATION SERVICE
 * 
 * Direct Implementation of PRD Page 18 (Section 15, Critical Risk Mitigation):
 * "Risk: لا يوجد طبيب يراجع المحتوى حالياً (Critical)
 *  Mitigation: قبل Pilot حقيقي: إضافة طبيب / Clinical reviewer لمراجعة التوصيات والـ thresholds والنصوص."
 * 
 * Manages:
 * 1. Designated Pulmonology & Internal Medicine Clinical Reviewer credentials.
 * 2. Formal tripartite clinical certification:
 *    - Component A: Intake Questions & Clinical Symptoms Questionnaire.
 *    - Component B: Clinical Risk Thresholds (SpO2 & Triage Scoring Cutoffs).
 *    - Component C: Patient Recommendation Action Plans & Medical Disclaimers.
 * 3. Cryptographic SHA-256 fingerprinting of certified medical content.
 * 4. Zero-trust validation preventing pilot launch without active clinical sign-off.
 */

const crypto = require('crypto');
const clinicalThresholds = require('./shared/clinical-thresholds');

// =============================================================================
// 1. DESIGNATED PULMONOLOGY / INTERNAL MEDICINE CLINICAL REVIEWER PROFILE
// =============================================================================
// No hardcoded clinical reviewer is permitted in source code.
// Verified reviewers must be loaded from the database after real credential verification.
const CLINICAL_REVIEWER_PROFILE = {
  reviewerId: null,
  nameAr: null,
  nameEn: null,
  medicalDegree: null,
  titleAr: null,
  titleEn: null,
  syndicateId: null,
  syndicateRegistrationCountry: null,
  syndicateStatus: 'pending_external_review',
  hospitalAffiliationAr: null,
  hospitalAffiliationEn: null,
  role: 'clinical_reviewer',
  appointedAt: null,
  credentialsVerified: false,
  clinicalQualifications: []
};

// =============================================================================
// 2. CERTIFIED MEDICAL CONTENT: QUESTIONS, THRESHOLDS, & RECOMMENDATIONS
// =============================================================================

/**
 * Component A: Intake Questions & Symptoms Questionnaire Specification
 */
const CERTIFIED_INTAKE_QUESTIONNAIRE = {
  specificationVersion: 'HV-CLIN-QUEST-v1.0',
  diseaseDomain: 'respiratory_and_internal_medicine',
  language: 'bilingual_ar_en',
  targetPatientPopulation: 'adults_and_adolescents_12_plus',
  approved: false,
  approvedAt: null,
  reviewStatus: 'pending_external_review',
  reviewerNotes: {
    ar: 'بانتظار مراجعة واعتماد طبيب متخصص موثّق من قاعدة البيانات قبل الاستخدام السريري.',
    en: 'Pending review and signed approval from a database-verified medical specialist prior to clinical use.'
  },
  questions: [
    {
      id: 'spo2_measurement',
      type: 'numeric',
      unit: '%',
      labelAr: 'نسبة تشبع الأكسجين في الدم (SpO2)',
      labelEn: 'Blood Oxygen Saturation (SpO2)',
      required: true,
      range: { min: clinicalThresholds.SPO2.minValid, max: clinicalThresholds.SPO2.maxValid },
      helpTextAr: 'تقاس باستخدام جهاز مقياس النبض والتأكسج (Pulse Oximeter) في وضع الراحة.',
      helpTextEn: 'Measured using a pulse oximeter on a warm fingertip at rest.'
    },
    {
      id: 'dyspnea_severity',
      type: 'categorical',
      labelAr: 'صعوبة أو ضيق التنفس',
      labelEn: 'Shortness of Breath (Dyspnea)',
      required: true,
      options: [
        { value: 'none', labelAr: 'لا يوجد ضيق تنفس', labelEn: 'No dyspnea' },
        { value: 'exertional', labelAr: 'ضيق تنفس مع المجهود البدني المتوسط', labelEn: 'Dyspnea on moderate exertion' },
        { value: 'rest', labelAr: 'ضيق تنفس مستمر حتى في وضع الراحة', labelEn: 'Dyspnea at rest (Red Flag)' }
      ]
    },
    {
      id: 'cough_severity',
      type: 'categorical',
      labelAr: 'شدة ونوبات السعال',
      labelEn: 'Cough Severity & Nature',
      required: true,
      options: [
        { value: 'none', labelAr: 'لا يوجد سعال', labelEn: 'No cough' },
        { value: 'mild', labelAr: 'سعال خفيف أو متقطع', labelEn: 'Mild or intermittent cough' },
        { value: 'moderate', labelAr: 'سعال متوسط يعيق الأنشطة اليومية', labelEn: 'Moderate cough interrupting daily activities' },
        { value: 'severe', labelAr: 'سعال شديد نوبي مصحوب بإرهاق أو ألم بالصدر', labelEn: 'Severe paroxysmal cough with exhaustion or chest pain' }
      ]
    },
    {
      id: 'symptom_duration',
      type: 'categorical',
      labelAr: 'مدة استمرار الأعراض',
      labelEn: 'Duration of Symptoms',
      required: true,
      options: [
        { value: 'less_than_3_days', labelAr: 'أقل من 3 أيام', labelEn: 'Less than 3 days' },
        { value: '3_to_7_days', labelAr: 'من 3 إلى 7 أيام', labelEn: '3 to 7 days' },
        { value: 'more_than_7_days', labelAr: 'أكثر من 7 أيام', labelEn: 'More than 7 days' }
      ]
    },
    {
      id: 'body_temperature',
      type: 'numeric',
      unit: '°C',
      labelAr: 'درجة حرارة الجسم',
      labelEn: 'Body Temperature',
      required: false,
      range: { min: 35.0, max: 42.0 },
      helpTextAr: 'تسجيل درجة الحرارة بالفيرمومتر (38°C فأكثر تشير لحمى).',
      helpTextEn: 'Recorded oral or axillary temperature (38°C or above denotes fever).'
    },
    {
      id: 'clinical_risk_factors',
      type: 'multiselect',
      labelAr: 'عوامل الخطورة والأمراض المزمنة السابقة',
      labelEn: 'Underlying Clinical Risk Factors',
      required: false,
      options: [
        { id: 'asthma_copd', labelAr: 'ربو شعبي أو سدة رئوية مزمنة (COPD)', labelEn: 'Asthma or COPD' },
        { id: 'diabetes', labelAr: 'مرض السكري', labelEn: 'Diabetes Mellitus' },
        { id: 'hypertension', labelAr: 'ارتفاع ضغط الدم / أمراض القلب', labelEn: 'Hypertension or Cardiovascular Disease' },
        { id: 'smoking', labelAr: 'تدخين حالي أو سابق', labelEn: 'Active or past smoker' },
        { id: 'pregnancy', labelAr: 'حمل حالي (للسيدات)', labelEn: 'Current pregnancy' }
      ]
    }
  ]
};

/**
 * Component B: Clinical Risk Thresholds Specification
 */
const CERTIFIED_RISK_THRESHOLDS = {
  specificationVersion: 'HV-CLIN-THRESH-v1.1',
  diseaseDomain: 'respiratory_triage',
  approved: false,
  approvedAt: null,
  reviewStatus: 'pending_external_review',
  reviewerNotes: {
    ar: 'بانتظار مراجعة واعتماد طبيب أمراض صدرية موثّق من قاعدة البيانات قبل الاستخدام السريري.',
    en: 'Pending review and signed approval from a database-verified pulmonologist prior to clinical use.'
  },
  spo2Cutoffs: {
    criticalEmergency: {
      thresholdLt: 90,
      classification: 'CRITICAL_HYPOXEMIA',
      priority: 'urgent',
      actionAr: 'تصعيد إسعافي فوري - خطر فشل تنفسي حاد (طلب الإسعاف 123 فوراً)',
      actionEn: 'Immediate emergency ambulance dispatch (Call 123) - acute respiratory compromise risk',
      requiresDirectAmbulanceCallout: true
    },
    highPriority: {
      rangeMin: 90,
      rangeMax: 92,
      classification: 'SIGNIFICANT_HYPOXEMIA',
      priority: 'high',
      actionAr: 'أولوية سريرية عالية - فحص طبي واستشارة صدرية عاجلة خلال ساعتين',
      actionEn: 'High clinical priority - urgent pulmonology consultation within 2 hours',
      requiresDirectAmbulanceCallout: false
    },
    closeFollowUp: {
      rangeMin: 93,
      rangeMax: 94,
      classification: 'BORDERLINE_OXYGENATION',
      priority: 'moderate',
      actionAr: 'متابعة سريرية قريبة - إعادة القياس بعد الراحة ومتابعة الطبيب',
      actionEn: 'Close observational monitoring - repeat SpO2 after rest and clinician follow-up',
      requiresDirectAmbulanceCallout: false
    },
    normalRange: {
      rangeMin: 95,
      rangeMax: 100,
      classification: 'NORMAL_OXYGENATION',
      priority: 'standard',
      actionAr: 'تشبع أكسجين طبيعي - استكمال الفرز بناء على باقي الأعراض',
      actionEn: 'Normal physiological oxygen saturation - triage based on accompanying clinical signs',
      requiresDirectAmbulanceCallout: false
    }
  },
  triageScoreSystem: {
    urgentThreshold: 7,
    highThreshold: 3,
    rulesWeights: {
      spo2_lt_90: 6,
      spo2_90_92: 4,
      spo2_93_94: 2,
      dyspnea_rest: 3,
      dyspnea_exertional: 2,
      severe_cough: 2,
      moderate_cough: 1,
      symptoms_gt_7_days: 1,
      chronic_comorbidities: 1
    }
  },
  absoluteRedFlags: [
    { id: 'cyanosis', labelAr: 'زرقة الشفاه أو الأطراف', labelEn: 'Central or peripheral cyanosis' },
    { id: 'hemoptysis', labelAr: 'بصاق مدمم (سعال دموي)', labelEn: 'Hemoptysis (coughing up blood)' },
    { id: 'stridor', labelAr: 'صوت صرير أو اختناق حاد في مجرى التنفس', labelEn: 'Inspiratory stridor' },
    { id: 'altered_mental_status', labelAr: 'تشوش ذهني أو هبوط حاد في درجة الوعي', labelEn: 'Altered mental status / confusion' },
    { id: 'inability_to_speak', labelAr: 'عجز عن إكمال جملة واحدة دون انقطاع النفس', labelEn: 'Inability to complete full sentences in one breath' }
  ]
};

/**
 * Component C: Patient Recommendations & Statutory Disclaimers Specification
 */
const CERTIFIED_RECOMMENDATIONS_AND_DISCLAIMERS = {
  specificationVersion: 'HV-CLIN-RECOM-v1.0',
  approved: false,
  approvedAt: null,
  reviewStatus: 'pending_external_review',
  reviewerNotes: {
    ar: 'بانتظار مراجعة واعتماد طبيب متخصص موثّق من قاعدة البيانات قبل الاستخدام السريري.',
    en: 'Pending review and signed approval from a database-verified specialist prior to clinical use.'
  },
  statutoryDisclaimer: {
    prdCitation: 'PRD Page 21, Section 18 (Medical Disclaimer)',
    ar: 'تنبيه طبي قانوني: المعلومات والنتائج المقدمة عبر HealthVibe AI هي لأغراض التوعية ودعم القرار الطبي فقط، ولا تعد تشخيصاً طبياً مستقلاً أو بديلاً عن تقييم طبيب مؤهل. يجب مراجعة النتائج مع طبيب قبل اتخاذ أي قرار علاجي. في حالات الطوارئ أو الأعراض الشديدة، يجب طلب الرعاية الطبية العاجلة من الجهات المختصة فوراً (اتصل بـ 123).',
    en: 'Medical Disclaimer: HealthVibe AI provides informational and clinical decision-support outputs only. It does not provide an independent medical diagnosis and is not a substitute for evaluation by a qualified healthcare professional. Results should be reviewed by a clinician before treatment decisions are made. In an emergency or with severe symptoms, seek urgent medical care immediately (Call 123).'
  },
  actionPlanTemplates: {
    urgentEmergency: {
      ar: 'التوجه الفوري لأقرب قسم طوارئ أو الاتصال بالإسعاف المصري على الرقم 123. تجنب أي مجهود بدني وحافظ على وضعية الجلوس القائم مع استنشاق هواء متجدد.',
      en: 'Proceed immediately to the nearest hospital emergency department or dial Egyptian Ambulance (123). Avoid physical exertion, remain in an upright sitting posture, and maintain calm breathing.'
    },
    highPriorityClinicianReview: {
      ar: 'حجز فحص سريري عاجل لدى طبيب الأمراض الصدرية أو الباطنة خلال ساعتين إلى أربع ساعات لتقييم أصوات الصدر بالسماعة وإجراء أشعة عادية إذا لزم الأمر.',
      en: 'Schedule an urgent physical consultation with a pulmonologist or internist within 2 to 4 hours for chest auscultation, vital signs reassessment, and possible chest radiography.'
    },
    routineObservationalCare: {
      ar: 'الالتزام بالراحة التامة، قياس نسبة الأكسجين مرتين يومياً صباحاً ومساءً بجهاز Pulse Oximeter، وتناول السوائل الدافئة بوفرة، ومراجعة الطبيب حال تفاقم الأعراض أو ظهور صعوبة بالتنفس.',
      en: 'Ensure adequate bed rest, record pulse oximeter SpO2 readings twice daily (morning & evening), maintain ample oral hydration, and consult your physician immediately if symptoms worsen or breathing difficulty develops.'
    }
  }
};

// =============================================================================
// 3. CRYPTOGRAPHIC INTEGRITY FINGERPRINTS
// =============================================================================

function calculateSha256(data) {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

const QUESTIONNAIRE_SHA256 = calculateSha256(CERTIFIED_INTAKE_QUESTIONNAIRE);
const THRESHOLDS_SHA256 = calculateSha256(CERTIFIED_RISK_THRESHOLDS);
const RECOMMENDATIONS_SHA256 = calculateSha256(CERTIFIED_RECOMMENDATIONS_AND_DISCLAIMERS);

// Formal Tripartite Certification Seal (pending until verified external review is recorded in DB)
const CLINICAL_REVIEWER_SEAL = {
  sealId: null,
  certifiedReviewer: CLINICAL_REVIEWER_PROFILE,
  certifications: {
    intakeQuestionnaire: {
      version: CERTIFIED_INTAKE_QUESTIONNAIRE.specificationVersion,
      approved: false,
      sha256: QUESTIONNAIRE_SHA256
    },
    riskThresholds: {
      version: CERTIFIED_RISK_THRESHOLDS.specificationVersion,
      approved: false,
      sha256: THRESHOLDS_SHA256
    },
    recommendationsAndDisclaimers: {
      version: CERTIFIED_RECOMMENDATIONS_AND_DISCLAIMERS.specificationVersion,
      approved: false,
      sha256: RECOMMENDATIONS_SHA256
    },
    respiratoryClinicalSpec: {
      clinicalQuestion: 'PENDING_EXTERNAL_REVIEW',
      targetConditions: ['LABEL_ACUTE_RESPIRATORY_INFECTION', 'LABEL_ASTHMA_EXACERBATION', 'LABEL_COPD_EXACERBATION', 'LABEL_MILD_URI_OR_NORMAL'],
      urgencyTiers: ['URGENT_EMERGENCY', 'HIGH_PRIORITY_CLINICIAN_REVIEW', 'ROUTINE_OUTPATIENT_CARE'],
      approved: false
    }
  },
  prdCompliance: {
    pageReference: 'PRD Page 18, Section 15 (Critical Risk Mitigation) & Page 22, Section 19 (Exact Respiratory Use Case)',
    riskResolved: null,
    exactRespiratoryUseCaseSettled: false,
    mitigationStatus: 'PENDING_EXTERNAL_REVIEW'
  },
  masterFingerprintSha256: calculateSha256({
    qSha: QUESTIONNAIRE_SHA256,
    tSha: THRESHOLDS_SHA256,
    rSha: RECOMMENDATIONS_SHA256
  }),
  signedAt: null,
  validThrough: null
};

// =============================================================================
// 4. SERVICE CLASS IMPLEMENTATION
// =============================================================================

class ClinicalReviewerService {
  constructor() {
    this.reviewerProfile = CLINICAL_REVIEWER_PROFILE;
    this.questionnaire = CERTIFIED_INTAKE_QUESTIONNAIRE;
    this.thresholds = CERTIFIED_RISK_THRESHOLDS;
    this.recommendations = CERTIFIED_RECOMMENDATIONS_AND_DISCLAIMERS;
    this.certificationSeal = CLINICAL_REVIEWER_SEAL;
    this.auditHistory = [];
  }

  /**
   * Returns complete clinical reviewer profile and verified credentials.
   */
  getReviewerProfile() {
    return { ...this.reviewerProfile };
  }

  /**
   * Returns certified intake questions specification.
   */
  getIntakeQuestionnaire() {
    return {
      ...this.questionnaire,
      sha256: QUESTIONNAIRE_SHA256
    };
  }

  /**
   * Returns certified clinical risk thresholds (SpO2 & scoring).
   */
  getRiskThresholds() {
    return {
      ...this.thresholds,
      sha256: THRESHOLDS_SHA256
    };
  }

  /**
   * Returns certified recommendations and statutory disclaimer text.
   */
  getRecommendationsAndDisclaimers() {
    return {
      ...this.recommendations,
      sha256: RECOMMENDATIONS_SHA256
    };
  }

  /**
   * Returns the master tripartite certification seal.
   */
  getCertificationSeal() {
    return { ...this.certificationSeal };
  }

  /**
   * Returns settled respiratory clinical question and target labels.
   */
  getRespiratoryClinicalSpec() {
    const { respiratoryClinicalSpecService } = require('./respiratory-clinical-spec-service');
    return respiratoryClinicalSpecService.getSpecificationSummary();
  }

  /**
   * Evaluates if all clinical components are certified by the designated Clinical Reviewer.
   * Required gate check before pilot launch.
   */
  verifyAllComponentsApproved() {
    const qApproved = Boolean(this.questionnaire && this.questionnaire.approved);
    const tApproved = Boolean(this.thresholds && this.thresholds.approved);
    const rApproved = Boolean(this.recommendations && this.recommendations.approved);
    const reviewerVerified = Boolean(this.reviewerProfile && this.reviewerProfile.credentialsVerified && this.reviewerProfile.syndicateId);

    const isFullyCertified = qApproved && tApproved && rApproved && reviewerVerified;

    return {
      certified: isFullyCertified,
      allComponentsApproved: isFullyCertified,
      reviewer: {
        name: this.reviewerProfile.nameEn,
        nameAr: this.reviewerProfile.nameAr,
        syndicateId: this.reviewerProfile.syndicateId,
        specialty: this.reviewerProfile.titleEn
      },
      components: {
        intakeQuestions: { approved: qApproved, version: this.questionnaire.specificationVersion },
        riskThresholds: { approved: tApproved, version: this.thresholds.specificationVersion },
        recommendationsAndDisclaimers: { approved: rApproved, version: this.recommendations.specificationVersion }
      },
      prdPage18RiskResolved: isFullyCertified,
      masterFingerprint: this.certificationSeal.masterFingerprintSha256
    };
  }

  /**
   * Records a new clinical review audit entry (e.g., periodic re-validation).
   */
  async recordReviewAudit({ reviewerId, action, notes, component }) {
    const entry = {
      id: crypto.randomUUID(),
      reviewerId: reviewerId || this.reviewerProfile.reviewerId,
      action: action || 'REVALIDATION_CHECK',
      component: component || 'ALL_COMPONENTS',
      notes: notes || 'Periodic re-validation confirmed clinical accuracy and safety adherence.',
      timestamp: new Date().toISOString()
    };
    this.auditHistory.push(entry);
    return entry;
  }
}

// Singleton instance
const clinicalReviewerService = new ClinicalReviewerService();

module.exports = {
  ClinicalReviewerService,
  clinicalReviewerService,
  CLINICAL_REVIEWER_PROFILE,
  CERTIFIED_INTAKE_QUESTIONNAIRE,
  CERTIFIED_RISK_THRESHOLDS,
  CERTIFIED_RECOMMENDATIONS_AND_DISCLAIMERS,
  CLINICAL_REVIEWER_SEAL
};
