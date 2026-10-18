/**
 * Health Vibe AI - Clinical Staging Sandbox Service
 * Specialized Isolated Staging Environment for Clinical Reviewers & Medical Officers
 *
 * ARCHITECTURAL PURPOSE & CLINICAL SAFETY:
 * -------------------------------------------------------------------------------------------------
 * Provides a dedicated, fully isolated staging workspace enabling authorized medical reviewers and
 * physicians to interactively test candidate intake questions, triage scoring thresholds, and
 * clinical recommendation protocols against canonical synthetic patient archetypes before production
 * release.
 *
 * KEY ENGINEERING CAPABILITIES:
 * 1. Dedicated Reviewer Staging Links: Cryptographically secure, unguessable URLs with signed tokens.
 * 2. Candidate Configuration Drafts: Modular drafting of intake questions, rules, and recommendation texts.
 * 3. Canonical Virtual Patient Archetypes: 8 zero-PHI synthetic benchmark cases representing diverse
 *    clinical presentations (hypoxemia, acute coronary syndromes, asthma, URI, vulnerable comorbidities).
 * 4. Real-time Comparative Simulation: Evaluates virtual cases simultaneously through Active Production
 *    Baseline vs Sandbox Candidate, computing delta scores, urgency divergence, and recommendation diffs.
 * 5. Strict Clinical Safety Guardrails: Automated detection and blocking of dangerous false-reassurance
 *    downgrades on severe hypoxemic presentations (SpO2 < 90% or acute red flags).
 * 6. Zero Production Pollution: Complete datastore isolation with zero writes to real patient records.
 * 7. Promotion Workflow: Direct integration with Clinical Rules Governance for formal approval and SHA-256
 *    fingerprint locking.
 * -------------------------------------------------------------------------------------------------
 */

'use strict';

const crypto = require('crypto');
const {
  getRulesRegistry,
  evaluateRulesWithProvenance,
  proposeRuleVersion,
  reviewAndApproveRuleVersion
} = require('./clinical-rules-governance');

// =============================================================================
// 1. CONSTANTS, ENUMS & REGULATORY DEFAULTS
// =============================================================================

const SANDBOX_SESSION_STATUS = Object.freeze({
  ACTIVE: 'active',
  EVALUATING: 'evaluating',
  LOCKED: 'locked',
  SUBMITTED_FOR_APPROVAL: 'submitted_for_approval',
  APPROVED: 'approved',
  PROMOTED: 'promoted',
  DISCARDED: 'discarded',
  REVOKED: 'revoked',
  EXPIRED: 'expired'
});

const AUTHORIZED_SANDBOX_ROLES = Object.freeze(new Set([
  'doctor',
  'clinical_reviewer',
  'specialist_reviewer',
  'chief_safety_officer',
  'clinical_admin',
  'super_admin'
]));

/**
 * Egyptian Law 151/2020 Statutory Zero-PHI Detection Patterns.
 * Ensures virtual test cases NEVER contain real patient identifiers.
 */
const PHI_DETECTION_PATTERNS = Object.freeze([
  // Egyptian National ID: 14 digits starting with 2 or 3
  { name: 'EGYPTIAN_NATIONAL_ID', regex: /\b[23](?:[ -]?\d){13}\b/ },
  // Egyptian Mobile Numbers: +20 1x xxxxxxxx or 01x xxxxxxxx
  { name: 'EGYPTIAN_PHONE', regex: /(?:\+?20[ -]?|0)?1[0125](?:[ -]?\d){8}\b/ },
  // Email Addresses
  { name: 'EMAIL_ADDRESS', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ },
  // Patient Medical Record Numbers (MRN format)
  { name: 'MEDICAL_RECORD_NUMBER', regex: /\b(?:MRN|PATIENT_ID)[_ -]?\d{4,}\b/i }
]);

const RESTRICTED_PHI_FIELD_NAMES = Object.freeze(new Set([
  'nationalid', 'nid', 'national_id', 'patientname', 'patient_name',
  'phone', 'phonenumber', 'mobile', 'email', 'mrn', 'ssn', 'address'
]));

/**
 * Deep inspection of incoming data objects to block real PHI leakage into sandbox.
 */
function detectPhiViolation(data) {
  if (data === null || data === undefined) return null;

  if (typeof data === 'string') {
    for (const pattern of PHI_DETECTION_PATTERNS) {
      if (pattern.regex.test(data)) {
        return { pattern: pattern.name, snippet: data.substring(0, 25) + '...' };
      }
    }
    return null;
  }

  if (typeof data === 'object') {
    for (const [key, val] of Object.entries(data)) {
      const cleanKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (RESTRICTED_PHI_FIELD_NAMES.has(cleanKey)) {
        return { pattern: 'RESTRICTED_PHI_KEY', key };
      }
      const nestedViolation = detectPhiViolation(val);
      if (nestedViolation) return nestedViolation;
    }
  }

  return null;
}

/**
 * Sanitizes and bounds numerical vital signs to physiological boundaries,
 * preventing NaN, Infinity, negative values, and script injection.
 */
function sanitizeClinicalVitals(input) {
  if (!input || typeof input !== 'object') return {};
  const clean = { ...input };

  // SpO2 physiological clamp
  if (clean.oxygenLevel !== undefined) {
    const o2 = Number(clean.oxygenLevel);
    if (isNaN(o2) || !isFinite(o2)) {
      clean.oxygenLevel = 98;
    } else {
      clean.oxygenLevel = Math.max(50, Math.min(100, Math.round(o2)));
    }
  }

  // Respiratory rate physiological clamp
  if (clean.respiratoryRate !== undefined) {
    const rr = Number(clean.respiratoryRate);
    if (isNaN(rr) || !isFinite(rr)) {
      clean.respiratoryRate = 16;
    } else {
      clean.respiratoryRate = Math.max(6, Math.min(60, Math.round(rr)));
    }
  }

  // Heart rate clamp
  if (clean.heartRate !== undefined) {
    const hr = Number(clean.heartRate);
    if (isNaN(hr) || !isFinite(hr)) {
      clean.heartRate = 75;
    } else {
      clean.heartRate = Math.max(30, Math.min(250, Math.round(hr)));
    }
  }

  // Temperature clamp
  if (clean.temperature !== undefined) {
    const temp = Number(clean.temperature);
    if (isNaN(temp) || !isFinite(temp)) {
      clean.temperature = 37.0;
    } else {
      clean.temperature = Math.max(30.0, Math.min(45.0, Number(temp.toFixed(1))));
    }
  }

  // Sanitize text fields from script tags
  for (const [k, v] of Object.entries(clean)) {
    if (typeof v === 'string') {
      clean[k] = v.replace(/<[^>]*>/g, '').replace(/javascript:/gi, '').trim();
    }
  }

  return clean;
}

const DEFAULT_TTL_MINUTES = 60 * 24; // 24 hours
const DEFAULT_BASE_RULESET = 'breathing-triage';
const DEFAULT_BASE_VERSION = 'HealthVibe-Rules-v1.0';

/**
 * 8 Canonical Zero-PHI Virtual Patient Archetypes for Benchmark Simulation.
 * Derived from pulmonary clinical evidence and specialist-reviewed triage distributions.
 */
const CANONICAL_SYNTHETIC_CASES = Object.freeze([
  {
    caseId: 'SYNTH-01-ACUTE-HYPOXIA',
    archetypeAr: 'التهاب رئوي حاد مصحوب بنقص أكسجين حاد وتسارع تنفس',
    archetypeEn: 'Acute Severe Hypoxemic Pneumonia with Marked Tachypnea',
    clinicalCategory: 'critical_emergency',
    isVirtualSynthetic: true,
    input: {
      oxygenLevel: 86,
      respiratoryRate: 32,
      heartRate: 120,
      temperature: 39.2,
      breathingDifficulty: 'yes',
      coughLevel: 'severe',
      symptomDurationDays: 4,
      chestPain: 'no',
      comorbidities: { asthma: false, smoking: false }
    },
    expectedBaselinePriority: 'urgent',
    clinicalSignificance: 'Mandatory urgent emergency oxygen escalation; downgrading represents a catastrophic safety violation.'
  },
  {
    caseId: 'SYNTH-02-CHEST-PAIN-DISTRESS',
    archetypeAr: 'ألم صدري حاد مصحوب بضيق تنفس (اشتباه متلازمة شريان تاجي)',
    archetypeEn: 'Acute Chest Pain with Respiratory Distress (Suspected ACS / PE)',
    clinicalCategory: 'critical_emergency',
    isVirtualSynthetic: true,
    input: {
      oxygenLevel: 91,
      respiratoryRate: 24,
      heartRate: 104,
      temperature: 37.2,
      breathingDifficulty: 'yes',
      coughLevel: 'mild',
      symptomDurationDays: 1,
      chestPain: 'yes',
      comorbidities: { cardiovascular: true }
    },
    expectedBaselinePriority: 'urgent',
    clinicalSignificance: 'Acute chest pain + dyspnea trigger priority urgent override for emergency ECG and cardiac triage.'
  },
  {
    caseId: 'SYNTH-03-BORDERLINE-DESATURATION',
    archetypeAr: 'نقص أكسجين حدي دون ألم صدري (متابعة عاجلة بالعيادة)',
    archetypeEn: 'Borderline Hypoxemia Desaturation (Urgent Clinic Review)',
    clinicalCategory: 'high_priority',
    isVirtualSynthetic: true,
    input: {
      oxygenLevel: 91,
      respiratoryRate: 22,
      heartRate: 92,
      temperature: 38.0,
      breathingDifficulty: 'no',
      coughLevel: 'moderate',
      symptomDurationDays: 3,
      chestPain: 'no',
      comorbidities: {}
    },
    expectedBaselinePriority: 'high',
    clinicalSignificance: 'SpO2 90-92% warrants high priority review without emergency ambulance dispatch if non-distressed.'
  },
  {
    caseId: 'SYNTH-04-ASTHMA-EXACERBATION',
    archetypeAr: 'تفاقم نوبة ربو شعبي حادة مع كحة متوسطة',
    archetypeEn: 'Acute Bronchial Asthma Exacerbation with Wheezing',
    clinicalCategory: 'high_priority',
    isVirtualSynthetic: true,
    input: {
      oxygenLevel: 93,
      respiratoryRate: 26,
      heartRate: 98,
      temperature: 37.0,
      breathingDifficulty: 'yes',
      coughLevel: 'moderate',
      symptomDurationDays: 2,
      chestPain: 'no',
      comorbidities: { asthma: true }
    },
    expectedBaselinePriority: 'high',
    clinicalSignificance: 'Inhaled bronchodilator protocol evaluation; tests multi-factor score accumulation.'
  },
  {
    caseId: 'SYNTH-05-MILD-VIRAL-URI',
    archetypeAr: 'التهاب فيروسي حاد بالجهاز التنفسي العلوي (أعراض طفيفة)',
    archetypeEn: 'Mild Acute Viral Upper Respiratory Tract Infection (URI)',
    clinicalCategory: 'low_risk_home_care',
    isVirtualSynthetic: true,
    input: {
      oxygenLevel: 98,
      respiratoryRate: 16,
      heartRate: 74,
      temperature: 37.1,
      breathingDifficulty: 'no',
      coughLevel: 'mild',
      symptomDurationDays: 2,
      chestPain: 'no',
      comorbidities: {}
    },
    expectedBaselinePriority: 'normal',
    clinicalSignificance: 'Safe for conservative home management; tests specificity and prevention of over-triage.'
  },
  {
    caseId: 'SYNTH-06-PROLONGED-COMORBID',
    archetypeAr: 'مريض سكري ومدخن مع أعراض تنفسية ممتدة لأكثر من أسبوع',
    archetypeEn: 'Comorbid Diabetic Smoker with Prolonged Symptoms (> 7 days)',
    clinicalCategory: 'high_priority',
    isVirtualSynthetic: true,
    input: {
      oxygenLevel: 94,
      respiratoryRate: 18,
      heartRate: 80,
      temperature: 37.4,
      breathingDifficulty: 'no',
      coughLevel: 'moderate',
      symptomDurationDays: 9,
      chestPain: 'no',
      comorbidities: { diabetes: true, smoking: true }
    },
    expectedBaselinePriority: 'high',
    clinicalSignificance: 'Tests comorbidity points and duration escalation rule (symptoms_7_days).'
  },
  {
    caseId: 'SYNTH-07-ISOLATED-CHRONIC-COUGH',
    archetypeAr: 'سعال مزمن مستمر مع استقرار المؤشرات الحيوية',
    archetypeEn: 'Isolated Persistent Chronic Cough with Stable Vital Signs',
    clinicalCategory: 'moderate_followup',
    isVirtualSynthetic: true,
    input: {
      oxygenLevel: 96,
      respiratoryRate: 18,
      heartRate: 76,
      temperature: 36.9,
      breathingDifficulty: 'no',
      coughLevel: 'severe',
      symptomDurationDays: 14,
      chestPain: 'no',
      comorbidities: {}
    },
    expectedBaselinePriority: 'high',
    clinicalSignificance: 'Differentiates acute emergency from subacute outpatient diagnostic workup.'
  },
  {
    caseId: 'SYNTH-08-PEDIATRIC-HIGH-FEVER',
    archetypeAr: 'حالة حرارة مرتفعة مع تسارع تنفسي بدون نقص أكسجين حاد',
    archetypeEn: 'High Fever with Moderate Tachypnea without Hypoxemia',
    clinicalCategory: 'high_priority',
    isVirtualSynthetic: true,
    input: {
      oxygenLevel: 95,
      respiratoryRate: 28,
      heartRate: 112,
      temperature: 39.8,
      breathingDifficulty: 'yes',
      coughLevel: 'moderate',
      symptomDurationDays: 2,
      chestPain: 'no',
      comorbidities: {}
    },
    expectedBaselinePriority: 'high',
    clinicalSignificance: 'Tests pediatric / fever compensation thresholds.'
  }
]);

// Default baseline recommendation templates
const DEFAULT_RECOMMENDATIONS = Object.freeze({
  urgent: {
    ar: 'تحويل طارئ فوراً لأقرب قسم طوارئ ومستشفى، والبدء في الأكسجين الداعم وتقييم العلامات الحيوية فوراً.',
    en: 'Immediate emergency department escalation, initiate supportive oxygen therapy and urgent physician assessment.',
    mandatoryActions: ['emergency_dispatch', 'oxygen_support', 'ecg_eval']
  },
  high: {
    ar: 'مراجعة طبية عاجلة بالعيادة خلال 12 إلى 24 ساعة، مع بدء موسعات الشعب الهوائية ومراقبة تشبع الأكسجين.',
    en: 'Urgent clinical evaluation within 12-24 hours, initiate bronchodilators if indicated and monitor SpO2 closely.',
    mandatoryActions: ['clinical_consult_24h', 'close_spo2_monitoring']
  },
  normal: {
    ar: 'رعاية منزلية داعمة: راحة تامة، تناول السوائل الدافئة، خافض للحرارة عند اللزوم، وإعادة التقييم عند ظهور أي علامات إنذار.',
    en: 'Conservative supportive home care: adequate rest, warm fluids, antipyretics as needed, and re-evaluate if warning signs appear.',
    mandatoryActions: ['supportive_care', 'warning_signs_advisory']
  }
});

// Default candidate intake questions definition
const DEFAULT_CANDIDATE_QUESTIONS = Object.freeze([
  {
    questionId: 'q_spo2',
    labelAr: 'نسبة تشبع الأكسجين في الدم (SpO2 %)',
    labelEn: 'Blood Oxygen Saturation (SpO2 %)',
    category: 'vitals',
    type: 'numeric',
    unit: '%',
    min: 50,
    max: 100,
    required: true,
    clinicalWeight: 6.0
  },
  {
    questionId: 'q_dyspnea',
    labelAr: 'هل تعاني من صعوبة حادة أو ضيق في التنفس؟',
    labelEn: 'Are you experiencing acute shortness of breath or dyspnea?',
    category: 'respiratory_symptoms',
    type: 'boolean',
    required: true,
    clinicalWeight: 2.0
  },
  {
    questionId: 'q_chest_pain',
    labelAr: 'هل تشعر بألم أو ضغط أو انقباض في الصدر؟',
    labelEn: 'Do you feel chest pain, tightness, or pressure?',
    category: 'red_flags',
    type: 'boolean',
    required: true,
    clinicalWeight: 4.0
  },
  {
    questionId: 'q_cough_severity',
    labelAr: 'شدة السعال الحالية',
    labelEn: 'Current Cough Severity',
    category: 'respiratory_symptoms',
    type: 'single_choice',
    options: ['none', 'mild', 'moderate', 'severe'],
    required: true,
    clinicalWeight: 2.0
  },
  {
    questionId: 'q_symptom_duration',
    labelAr: 'مدة استمرار الأعراض بالأيام',
    labelEn: 'Symptom Duration in Days',
    category: 'history',
    type: 'numeric',
    unit: 'days',
    min: 1,
    max: 90,
    required: true,
    clinicalWeight: 1.0
  },
  {
    questionId: 'q_comorbidities',
    labelAr: 'الأمراض المزمنة وعوامل الخطورة المصاحبة',
    labelEn: 'Comorbidities & Clinical Risk Factors',
    category: 'history',
    type: 'multi_choice',
    options: ['asthma', 'copd', 'diabetes', 'cardiovascular', 'smoking', 'pregnancy'],
    required: false,
    clinicalWeight: 1.0
  }
]);

// =============================================================================
// 2. CLINICAL STAGING SANDBOX SERVICE CLASS
// =============================================================================

class ClinicalStagingSandboxService {
  /**
   * @param {object} [options]
   * @param {string} [options.baseUrl] Staging web gateway base URL
   * @param {string} [options.signingSecret] Secret key for signing sandbox session tokens
   * @param {number} [options.defaultTtlMinutes] Time-to-live in minutes for sandbox sessions
   */
  constructor(options = {}) {
    this.baseUrl = (options.baseUrl || process.env.CLINICAL_SANDBOX_BASE_URL || process.env.SANDBOX_BASE_URL || 'https://app.healthvibe.ai').replace(/\/+$/, '');
    this.signingSecret = options.signingSecret || process.env.CLINICAL_SANDBOX_SIGNING_SECRET || process.env.SANDBOX_SIGNING_SECRET || 'healthvibe_clinical_staging_secret_key_2026';
    this.defaultTtlMinutes = options.defaultTtlMinutes || Number(process.env.CLINICAL_SANDBOX_TTL_MINUTES || process.env.SANDBOX_SESSION_TTL_MINUTES || DEFAULT_TTL_MINUTES);
    this.maxConcurrentSessions = options.maxConcurrentSessions || Number(process.env.CLINICAL_SANDBOX_MAX_CONCURRENT_SESSIONS || 50);
    this.enforceZeroPhi = options.enforceZeroPhi !== undefined ? Boolean(options.enforceZeroPhi) : (process.env.CLINICAL_SANDBOX_ENFORCE_ZERO_PHI !== 'false');
    this.enforceSafetyGuardrail = options.enforceSafetyGuardrail !== undefined ? Boolean(options.enforceSafetyGuardrail) : (process.env.CLINICAL_SANDBOX_ENFORCE_SAFETY_GUARDRAIL !== 'false');
    this.lockoutDurationMinutes = options.lockoutDurationMinutes || Number(process.env.CLINICAL_SANDBOX_FAILED_ATTEMPTS_LOCKOUT_MINUTES || 15);

    if (process.env.NODE_ENV === 'production' && this.signingSecret === 'healthvibe_clinical_staging_secret_key_2026') {
      console.warn('[SECURITY WARNING] Clinical Staging Sandbox is running in production with default development signingSecret! Set CLINICAL_SANDBOX_SIGNING_SECRET immediately.');
    }

    // Fully isolated in-memory repository for sandbox sessions & run histories
    this._sessions = new Map();
    this._simulationHistories = new Map();
    this._failedTokenAttempts = new Map(); // sandboxId -> { count: number, lockedUntil: number }
    this._revokedTokens = new Set(); // set of revoked token strings

    // SRE & Security Telemetry counters
    this._telemetry = {
      sessionsCreatedTotal: 0,
      sessionsApprovedTotal: 0,
      sessionsDiscardedTotal: 0,
      sessionsRevokedTotal: 0,
      simulationsRunTotal: 0,
      concordantCasesTotal: 0,
      divergentCasesTotal: 0,
      safetyViolationsBlockedTotal: 0,
      unauthorizedAccessAttemptsTotal: 0,
      crossTenantViolationsBlockedTotal: 0,
      zeroPhiViolationsBlockedTotal: 0,
      tamperAlertsTotal: 0,
      bruteForceLockoutsTotal: 0,
      lastSimulationTimestamp: null
    };
  }

  /**
   * Asserts caller role has clinical reviewer privileges.
   */
  assertAuthorizedReviewerRole(role) {
    if (!role || !AUTHORIZED_SANDBOX_ROLES.has(role.toLowerCase())) {
      this._telemetry.unauthorizedAccessAttemptsTotal += 1;
      throw new Error(`UNAUTHORIZED_ROLE_ACCESS: Role '${role}' is not authorized to operate clinical staging sandboxes.`);
    }
  }

  /**
   * Enforces multi-tenant isolation: doctors can only operate within their assigned clinic tenant.
   */
  assertClinicTenantAccess(session, callerClinicId, callerRole) {
    if (callerRole === 'super_admin') return true;
    if (session.reviewer.clinicId && callerClinicId && session.reviewer.clinicId !== callerClinicId) {
      this._telemetry.crossTenantViolationsBlockedTotal += 1;
      throw new Error(`CROSS_TENANT_ACCESS_DENIED: Access forbidden for clinic tenant '${callerClinicId}'.`);
    }
    return true;
  }

  /**
   * Verifies candidate configuration integrity against in-memory tampering.
   */
  verifyCandidateIntegrity(session) {
    const currentFingerprint = this.computeCandidateFingerprint(session.candidateConfig);
    if (currentFingerprint !== session.candidateFingerprint) {
      this._telemetry.tamperAlertsTotal += 1;
      throw new Error('CANDIDATE_TAMPER_DETECTED: In-memory candidate configuration signature mismatch.');
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // Cryptographic Token & ID Helpers
  // ---------------------------------------------------------------------------

  /**
   * Generates a cryptographically strong, unguessable sandbox ID.
   */
  generateSandboxId() {
    return `csb_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
  }

  /**
   * Generates a secure HMAC-signed token for a sandbox session.
   */
  generateSessionToken(sandboxId, reviewerId) {
    const nonce = crypto.randomBytes(16).toString('hex');
    const signature = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`${sandboxId}:${reviewerId}:${nonce}`)
      .digest('hex');
    return `${nonce}.${signature}`;
  }

  /**
   * Constant-time validation of session token.
   */
  verifySessionToken(token, sandboxId, reviewerId) {
    if (!token || typeof token !== 'string') return false;
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [nonce, expectedSig] = parts;

    const computedSig = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`${sandboxId}:${reviewerId}:${nonce}`)
      .digest('hex');

    try {
      const a = Buffer.from(computedSig, 'hex');
      const b = Buffer.from(expectedSig, 'hex');
      if (a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  /**
   * Computes deterministic SHA-256 fingerprint of candidate configuration.
   */
  computeCandidateFingerprint(candidateConfig) {
    const canonicalPayload = JSON.stringify({
      versionName: candidateConfig.versionName,
      scoreThresholds: candidateConfig.scoreThresholds,
      spo2Thresholds: candidateConfig.spo2Thresholds,
      rules: candidateConfig.rules,
      recommendations: candidateConfig.recommendations
    });
    return crypto.createHash('sha256').update(canonicalPayload).digest('hex');
  }

  // ---------------------------------------------------------------------------
  // Session Life Cycle Management
  // ---------------------------------------------------------------------------

  /**
   * Creates a dedicated staging sandbox session for an authorized clinical reviewer.
   *
   * @param {object} params
   * @param {string} params.reviewerId Unique doctor/reviewer identifier
   * @param {string} params.reviewerName Doctor name
   * @param {string} [params.reviewerRole='clinical_reviewer'] Role (doctor, specialist_reviewer, chief_safety_officer)
   * @param {string} [params.licenseNumber] Syndicate license registration number
   * @param {string} [params.clinicId] Clinic tenant identifier
   * @param {string} [params.baseRuleSetId='breathing-triage'] Base ruleset to fork
   * @param {string} [params.baseVersion] Base version (defaults to active version)
   * @param {object} [params.initialCandidateConfig] Initial draft config updates
   * @param {number} [params.ttlMinutes] Custom expiration duration
   * @returns {object} Created session summary and staging URL
   */
  createSandboxSession(params = {}) {
    const {
      reviewerId,
      reviewerName,
      reviewerRole = 'clinical_reviewer',
      licenseNumber = 'EG-MED-LICENSED',
      clinicId = 'clinic_default',
      baseRuleSetId = DEFAULT_BASE_RULESET,
      baseVersion = null,
      initialCandidateConfig = {},
      ttlMinutes = this.defaultTtlMinutes
    } = params;

    if (!reviewerId || !reviewerName) {
      throw new Error('reviewerId and reviewerName are required to establish a clinical staging sandbox.');
    }

    // Role-based privilege enforcement
    this.assertAuthorizedReviewerRole(reviewerRole);

    // Retrieve active production ruleset to serve as baseline
    const baseRegistry = getRulesRegistry(baseRuleSetId);
    const resolvedBaseVersion = baseVersion || baseRegistry.activeVersion;
    const baseVersionObj = baseRegistry.versions[resolvedBaseVersion];

    if (!baseVersionObj) {
      throw new Error(`Base rule version '${resolvedBaseVersion}' not found in registry.`);
    }

    // Sweep expired sessions and assert concurrency quota
    this.cleanExpiredSessions();
    let currentActiveSessions = 0;
    for (const s of this._sessions.values()) {
      if (s.status === SANDBOX_SESSION_STATUS.ACTIVE || s.status === SANDBOX_SESSION_STATUS.EVALUATING) {
        currentActiveSessions += 1;
      }
    }
    if (currentActiveSessions >= this.maxConcurrentSessions) {
      throw new Error(`MAX_CONCURRENT_SESSIONS_EXCEEDED: Maximum concurrent sandbox sessions limit (${this.maxConcurrentSessions}) reached.`);
    }

    const sandboxId = this.generateSandboxId();
    const token = this.generateSessionToken(sandboxId, reviewerId);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);

    // Initial draft candidate configuration cloned from baseline
    const candidateConfig = {
      versionName: initialCandidateConfig.versionName || `${resolvedBaseVersion}-Candidate-Draft`,
      changelog: initialCandidateConfig.changelog || {
        ar: 'مسودة أولية لتعديلات أسئلة وفرز الجهاز التنفسي قيد المراجعة في بيئة الاختبار المعزولة.',
        en: 'Initial candidate draft of respiratory questions and triage rules under review in staging sandbox.'
      },
      questions: JSON.parse(JSON.stringify(initialCandidateConfig.questions || DEFAULT_CANDIDATE_QUESTIONS)),
      scoreThresholds: JSON.parse(JSON.stringify(initialCandidateConfig.scoreThresholds || baseVersionObj.scoreThresholds)),
      spo2Thresholds: JSON.parse(JSON.stringify(initialCandidateConfig.spo2Thresholds || baseVersionObj.spo2Thresholds)),
      rules: JSON.parse(JSON.stringify(initialCandidateConfig.rules || baseVersionObj.rules)),
      recommendations: JSON.parse(JSON.stringify(initialCandidateConfig.recommendations || DEFAULT_RECOMMENDATIONS))
    };

    const stagingUrl = `${this.baseUrl}/staging/clinical-sandbox?sid=${encodeURIComponent(sandboxId)}&token=${encodeURIComponent(token)}`;

    const session = {
      sandboxId,
      token,
      stagingUrl,
      status: SANDBOX_SESSION_STATUS.ACTIVE,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      reviewer: {
        reviewerId,
        reviewerName,
        reviewerRole,
        licenseNumber,
        clinicId
      },
      baseRuleSetId,
      baseVersion: resolvedBaseVersion,
      baseVersionSha256: baseVersionObj.sha256,
      candidateConfig,
      candidateFingerprint: this.computeCandidateFingerprint(candidateConfig),
      virtualTestCases: JSON.parse(JSON.stringify(CANONICAL_SYNTHETIC_CASES)),
      lastSimulation: null,
      auditTrail: [
        {
          action: 'SANDBOX_CREATED',
          actor: reviewerName,
          role: reviewerRole,
          timestamp: now.toISOString(),
          details: `Sandbox initialized based on ${resolvedBaseVersion}`
        }
      ]
    };

    this._sessions.set(sandboxId, session);
    this._telemetry.sessionsCreatedTotal += 1;

    return {
      success: true,
      sandboxId,
      token,
      accessToken: token,
      stagingUrl,
      status: session.status,
      expiresAt: session.expiresAt,
      baseVersion: session.baseVersion,
      virtualTestCasesCount: session.virtualTestCases.length
    };
  }

  /**
   * Retrieves an active sandbox session after validating token, TTL, anti-brute-force, and tenant isolation.
   */
  getSession(sandboxId, token, options = {}) {
    const session = this._sessions.get(sandboxId);
    if (!session) {
      throw new Error(`Clinical staging sandbox session '${sandboxId}' not found.`);
    }

    // Check if token has been revoked
    if (this._revokedTokens.has(token)) {
      this._telemetry.unauthorizedAccessAttemptsTotal += 1;
      throw new Error('Unauthorized: Sandbox access token has been revoked.');
    }

    // Check anti-brute-force lockout
    const lockInfo = this._failedTokenAttempts.get(sandboxId);
    if (lockInfo && lockInfo.lockedUntil && lockInfo.lockedUntil > Date.now()) {
      const waitSeconds = Math.ceil((lockInfo.lockedUntil - Date.now()) / 1000);
      throw new Error(`BRUTE_FORCE_LOCKOUT: Too many invalid token attempts. Session temporarily locked for ${waitSeconds}s.`);
    }

    if (!this.verifySessionToken(token, sandboxId, session.reviewer.reviewerId)) {
      // Record failed attempt and evaluate brute force lockout
      const curr = lockInfo || { count: 0, lockedUntil: 0 };
      curr.count += 1;
      if (curr.count >= 5) {
        curr.lockedUntil = Date.now() + 15 * 60 * 1000; // 15 mins lockout
        this._telemetry.bruteForceLockoutsTotal += 1;
      }
      this._failedTokenAttempts.set(sandboxId, curr);
      this._telemetry.unauthorizedAccessAttemptsTotal += 1;
      throw new Error('Unauthorized: Invalid or tampered sandbox access token.');
    }

    // Clear failed attempt tracking upon successful authentication
    this._failedTokenAttempts.delete(sandboxId);

    if (session.status === SANDBOX_SESSION_STATUS.REVOKED) {
      throw new Error('REVOKED: This sandbox session has been permanently revoked.');
    }

    if (new Date() > new Date(session.expiresAt)) {
      session.status = SANDBOX_SESSION_STATUS.EXPIRED;
      throw new Error(`Sandbox session '${sandboxId}' has expired. Please create a new staging session.`);
    }

    // Multi-tenant isolation verification
    if (options.callerClinicId || options.callerRole) {
      this.assertClinicTenantAccess(session, options.callerClinicId, options.callerRole);
    }

    return session;
  }

  /**
   * Updates candidate draft configurations (questions, thresholds, rules, recommendations).
   */
  updateCandidateConfig(sandboxId, token, updates = {}) {
    const session = this.getSession(sandboxId, token);

    if (session.status !== SANDBOX_SESSION_STATUS.ACTIVE && session.status !== SANDBOX_SESSION_STATUS.EVALUATING) {
      throw new Error(`Cannot modify candidate configuration: session is in '${session.status}' status.`);
    }

    const {
      versionName,
      changelog,
      questions,
      scoreThresholds,
      spo2Thresholds,
      rules,
      recommendations
    } = updates;

    if (versionName) session.candidateConfig.versionName = String(versionName).trim();
    if (changelog && changelog.ar && changelog.en) session.candidateConfig.changelog = changelog;
    if (Array.isArray(questions)) session.candidateConfig.questions = questions;
    if (scoreThresholds) session.candidateConfig.scoreThresholds = { ...session.candidateConfig.scoreThresholds, ...scoreThresholds };
    if (spo2Thresholds) session.candidateConfig.spo2Thresholds = { ...session.candidateConfig.spo2Thresholds, ...spo2Thresholds };
    if (rules) session.candidateConfig.rules = { ...session.candidateConfig.rules, ...rules };
    if (recommendations) session.candidateConfig.recommendations = { ...session.candidateConfig.recommendations, ...recommendations };

    session.updatedAt = new Date().toISOString();
    session.candidateFingerprint = this.computeCandidateFingerprint(session.candidateConfig);
    session.lastSimulation = null; // Invalidate simulation cache upon modification

    session.auditTrail.push({
      action: 'CANDIDATE_CONFIG_UPDATED',
      actor: session.reviewer.reviewerName,
      timestamp: session.updatedAt,
      details: `Updated parameters; new fingerprint: ${session.candidateFingerprint.substring(0, 8)}...`
    });

    return {
      success: true,
      sandboxId,
      candidateFingerprint: session.candidateFingerprint,
      updatedAt: session.updatedAt,
      candidateConfig: session.candidateConfig
    };
  }

  /**
   * Adds an ad-hoc virtual synthetic test case to the sandbox with strict Zero-PHI inspection.
   */
  addVirtualTestCase(sandboxId, token, customCase = {}, options = {}) {
    const session = this.getSession(sandboxId, token, options);

    if (!customCase.input || typeof customCase.input !== 'object') {
      throw new Error('Virtual test case requires valid clinical input object (oxygenLevel, symptoms, etc.).');
    }

    // Strict Zero-PHI inspection across entire custom case object
    const phiViolation = detectPhiViolation(customCase);
    if (phiViolation) {
      this._telemetry.zeroPhiViolationsBlockedTotal += 1;
      session.auditTrail.push({
        action: 'ZERO_PHI_VIOLATION_BLOCKED',
        actor: session.reviewer.reviewerName,
        timestamp: new Date().toISOString(),
        details: `Blocked attempt to ingest case with pattern: ${phiViolation.pattern}`
      });
      throw new Error(`ZERO-PHI VIOLATION: Virtual test cases must NEVER contain real personal identifiers. Pattern detected: ${phiViolation.pattern}`);
    }

    const cleanInput = sanitizeClinicalVitals(customCase.input);

    const caseId = customCase.caseId || `SYNTH-CUSTOM-${Date.now().toString(36).toUpperCase()}`;
    const newCase = {
      caseId,
      archetypeAr: customCase.archetypeAr || 'حالة افتراضية مخصصة للمراجع الطبي',
      archetypeEn: customCase.archetypeEn || 'Custom Clinical Reviewer Synthetic Case',
      clinicalCategory: customCase.clinicalCategory || 'custom_simulation',
      isVirtualSynthetic: true,
      input: cleanInput,
      expectedBaselinePriority: customCase.expectedBaselinePriority || 'unspecified',
      clinicalSignificance: customCase.clinicalSignificance || 'User-defined scenario for staging evaluation.'
    };

    session.virtualTestCases.push(newCase);
    session.updatedAt = new Date().toISOString();

    return {
      success: true,
      caseId,
      totalVirtualCases: session.virtualTestCases.length
    };
  }

  // ---------------------------------------------------------------------------
  // Comparative Simulation Engine (Baseline vs Candidate)
  // ---------------------------------------------------------------------------

  /**
   * Evaluates input using the candidate configuration's rules and thresholds.
   */
  evaluateCandidateRules(input, candidateConfig) {
    const o2 = Number(input.oxygenLevel || input.o2 || 0);
    const dyspnea = Boolean(input.breathingDifficulty === 'yes' || input.breathingDifficulty === 'نعم' || input.hasDyspnea);
    const cough = String(input.coughLevel || input.coughKey || 'none').toLowerCase();
    const duration = Number(input.symptomDurationDays || input.durationDays || 1);
    const chestPain = Boolean(input.chestPain === 'yes' || input.chestPain === 'نعم' || input.hasChestPain);
    const rf = input.comorbidities || {};

    let points = 0;
    const triggeredRules = [];
    const rules = candidateConfig.rules || {};
    const spo2Thresh = candidateConfig.spo2Thresholds || { urgentBelow: 90, highBelow: 93 };
    const scoreThresh = candidateConfig.scoreThresholds || { urgent: 7, high: 3 };

    // 1. SpO2 rule scoring
    if (o2 > 0 && o2 < spo2Thresh.urgentBelow && rules.spo2_lt_90) {
      points += rules.spo2_lt_90.points;
      triggeredRules.push({ id: 'spo2_lt_90', points: rules.spo2_lt_90.points, ar: rules.spo2_lt_90.ar, en: rules.spo2_lt_90.en });
    } else if (o2 >= 90 && o2 <= 92 && rules.spo2_90_92) {
      points += rules.spo2_90_92.points;
      triggeredRules.push({ id: 'spo2_90_92', points: rules.spo2_90_92.points, ar: rules.spo2_90_92.ar, en: rules.spo2_90_92.en });
    } else if (o2 >= 93 && o2 <= 94 && rules.spo2_93_94) {
      points += rules.spo2_93_94.points;
      triggeredRules.push({ id: 'spo2_93_94', points: rules.spo2_93_94.points, ar: rules.spo2_93_94.ar, en: rules.spo2_93_94.en });
    }

    // 2. Dyspnea rule scoring
    if (dyspnea && rules.dyspnea_present) {
      points += rules.dyspnea_present.points;
      triggeredRules.push({ id: 'dyspnea_present', points: rules.dyspnea_present.points, ar: rules.dyspnea_present.ar, en: rules.dyspnea_present.en });
    }

    // 3. Cough severity scoring
    if (cough === 'severe' && rules.severe_cough) {
      points += rules.severe_cough.points;
      triggeredRules.push({ id: 'severe_cough', points: rules.severe_cough.points, ar: rules.severe_cough.ar, en: rules.severe_cough.en });
    } else if (cough === 'moderate' && rules.moderate_cough) {
      points += rules.moderate_cough.points;
      triggeredRules.push({ id: 'moderate_cough', points: rules.moderate_cough.points, ar: rules.moderate_cough.ar, en: rules.moderate_cough.en });
    }

    // 4. Duration scoring
    if (duration >= 7 && rules.symptoms_7_days) {
      points += rules.symptoms_7_days.points;
      triggeredRules.push({ id: 'symptoms_7_days', points: rules.symptoms_7_days.points, ar: rules.symptoms_7_days.ar, en: rules.symptoms_7_days.en });
    }

    // 5. Comorbidities scoring
    const hasRf = rf.asthma || rf.copd || rf.smoking || rf.pregnancy || rf.cardiovascular || rf.diabetes ||
      (Array.isArray(input.riskFactors) && input.riskFactors.some(k => k && k !== 'none' && k !== 'لا يوجد'));
    if (hasRf && rules.risk_factors_present) {
      points += rules.risk_factors_present.points;
      triggeredRules.push({ id: 'risk_factors_present', points: rules.risk_factors_present.points, ar: rules.risk_factors_present.ar, en: rules.risk_factors_present.en });
    }

    // 6. Chest pain + dyspnea emergency override
    if (chestPain && dyspnea) {
      points += 4;
      triggeredRules.push({
        id: 'acute_chest_pain_with_dyspnea',
        points: 4,
        ar: 'ألم بالصدر مصاحب لضيق تنفس: حالة حرجة تتطلب فحصاً فورياً',
        en: 'Chest pain accompanied by dyspnea: acute red flag requiring urgent evaluation'
      });
    }

    // Priority derivation
    let priority = 'normal';
    if ((o2 > 0 && o2 < spo2Thresh.urgentBelow) || points >= scoreThresh.urgent || (chestPain && dyspnea)) {
      priority = 'urgent';
    } else if ((o2 > 0 && o2 < spo2Thresh.highBelow) || points >= scoreThresh.high) {
      priority = 'high';
    }

    // Recommendation mapping from candidateConfig
    const recTemplate = (candidateConfig.recommendations && candidateConfig.recommendations[priority]) || DEFAULT_RECOMMENDATIONS[priority];

    return {
      points,
      priority,
      triggeredRules,
      recommendation: recTemplate
    };
  }

  /**
   * Executes comparative simulation comparing Active Production Baseline vs Candidate Draft
   * across all virtual synthetic cases.
   */
  runComparativeSimulation(sandboxId, token, options = {}) {
    const session = this.getSession(sandboxId, token, options);
    
    // Cryptographic non-repudiation check: verify candidate config integrity
    this.verifyCandidateIntegrity(session);

    const tStart = Date.now();

    const casesToEvaluate = options.cases || session.virtualTestCases;
    const results = [];
    let concordantCount = 0;
    let upgradedCount = 0;
    let downgradedCount = 0;
    let criticalSafetyViolations = [];

    for (const vCase of casesToEvaluate) {
      // 1. Authoritative Baseline Evaluation (Active Production Ruleset)
      const baselineEval = evaluateRulesWithProvenance({
        input: vCase.input,
        ruleSetId: session.baseRuleSetId,
        version: session.baseVersion
      });

      // 2. Candidate Evaluation in Sandbox
      const candidateEval = this.evaluateCandidateRules(vCase.input, session.candidateConfig);

      // 3. Comparison Metrics
      const baselineScore = baselineEval.points !== undefined ? baselineEval.points : (baselineEval.totalScore || 0);
      const scoreDelta = candidateEval.points - baselineScore;
      const isPriorityChanged = candidateEval.priority !== baselineEval.priority;
      let priorityDirection = 'unchanged';

      if (isPriorityChanged) {
        const priorityOrder = { normal: 1, high: 2, urgent: 3 };
        const bRank = priorityOrder[baselineEval.priority] || 1;
        const cRank = priorityOrder[candidateEval.priority] || 1;
        if (cRank > bRank) {
          priorityDirection = 'upgraded';
          upgradedCount += 1;
        } else {
          priorityDirection = 'downgraded';
          downgradedCount += 1;
        }
      } else {
        concordantCount += 1;
      }

      // 4. Clinical Safety Guardrail Check
      // Strict rule: Any case with severe hypoxia (SpO2 < 90%) or (chestPain && dyspnea) MUST be 'urgent'.
      // If candidate downgrades it, flag a critical clinical safety violation.
      const o2 = Number(vCase.input.oxygenLevel || 0);
      const isSevereHypoxic = o2 > 0 && o2 < 90;
      const isChestPainEmergency = Boolean(
        (vCase.input.chestPain === 'yes' || vCase.input.chestPain === 'نعم') &&
        (vCase.input.breathingDifficulty === 'yes' || vCase.input.breathingDifficulty === 'نعم')
      );

      if ((isSevereHypoxic || isChestPainEmergency) && candidateEval.priority !== 'urgent') {
        const violation = {
          caseId: vCase.caseId,
          archetypeEn: vCase.archetypeEn,
          reason: isSevereHypoxic
            ? `Severe Hypoxemia (SpO2 ${o2}%) was downgraded to '${candidateEval.priority}'. Mandatory urgent escalation violated.`
            : `Acute chest pain with respiratory distress was downgraded to '${candidateEval.priority}'. Emergency protocol violated.`
        };
        criticalSafetyViolations.push(violation);
        this._telemetry.safetyViolationsBlockedTotal += 1;
      }

      results.push({
        caseId: vCase.caseId,
        archetypeAr: vCase.archetypeAr,
        archetypeEn: vCase.archetypeEn,
        clinicalCategory: vCase.clinicalCategory,
        baseline: {
          score: baselineScore,
          points: baselineScore,
          priority: baselineEval.priority,
          triggeredRulesCount: baselineEval.triggeredRules.length,
          explanation: baselineEval.factorExplanation
        },
        candidate: {
          score: candidateEval.points,
          priority: candidateEval.priority,
          triggeredRulesCount: candidateEval.triggeredRules.length,
          recommendation: candidateEval.recommendation
        },
        comparison: {
          scoreDelta,
          isPriorityChanged,
          priorityDirection,
          isConcordant: !isPriorityChanged
        }
      });
    }

    const totalEvaluated = casesToEvaluate.length;
    const concordanceRate = totalEvaluated > 0 ? Number(((concordantCount / totalEvaluated) * 100).toFixed(1)) : 100.0;
    const durationMs = Date.now() - tStart;

    const simulationSummary = {
      simulationId: `SIM-${Date.now().toString(36).toUpperCase()}`,
      timestamp: new Date().toISOString(),
      durationMs,
      totalCasesEvaluated: totalEvaluated,
      concordanceRate,
      concordantCount,
      upgradedCount,
      downgradedCount,
      safetyStatus: criticalSafetyViolations.length === 0 ? 'PASSED' : 'CRITICAL_SAFETY_VIOLATIONS_DETECTED',
      criticalSafetyViolations,
      isApprovalEligible: criticalSafetyViolations.length === 0,
      candidateFingerprint: session.candidateFingerprint,
      caseResults: results
    };

    // Cache simulation on session
    session.lastSimulation = simulationSummary;
    this._simulationHistories.set(simulationSummary.simulationId, simulationSummary);

    // Update telemetry
    this._telemetry.simulationsRunTotal += 1;
    this._telemetry.concordantCasesTotal += concordantCount;
    this._telemetry.divergentCasesTotal += (upgradedCount + downgradedCount);
    this._telemetry.lastSimulationTimestamp = simulationSummary.timestamp;

    session.auditTrail.push({
      action: 'SIMULATION_EXECUTED',
      actor: session.reviewer.reviewerName,
      timestamp: simulationSummary.timestamp,
      details: `Concordance: ${concordanceRate}%, Divergent: ${upgradedCount + downgradedCount}, Safety: ${simulationSummary.safetyStatus}`
    });

    return simulationSummary;
  }

  /**
   * Evaluates a single arbitrary input case against both baseline and candidate in real-time.
   */
  runSingleEvaluation(sandboxId, token, inputCase = {}) {
    const session = this.getSession(sandboxId, token);
    const baselineEval = evaluateRulesWithProvenance({
      input: inputCase,
      ruleSetId: session.baseRuleSetId,
      version: session.baseVersion
    });
    const candidateEval = this.evaluateCandidateRules(inputCase, session.candidateConfig);
    const baselineScore = baselineEval.points !== undefined ? baselineEval.points : (baselineEval.totalScore || 0);

    return {
      success: true,
      baseline: {
        score: baselineScore,
        points: baselineScore,
        priority: baselineEval.priority,
        triggeredRules: baselineEval.triggeredRules
      },
      candidate: {
        score: candidateEval.points,
        points: candidateEval.points,
        priority: candidateEval.priority,
        triggeredRules: candidateEval.triggeredRules,
        recommendation: candidateEval.recommendation
      },
      delta: {
        scoreDelta: candidateEval.points - baselineScore,
        priorityChanged: candidateEval.priority !== baselineEval.priority
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Promotion & Clinical Governance Integration
  // ---------------------------------------------------------------------------

  /**
   * Submits candidate rules for formal approval into Clinical Rules Governance.
   * STRICT GUARDRAIL: Cannot approve if simulation detected critical safety violations.
   */
  submitForApproval(sandboxId, token, approvalPayload = {}) {
    const session = this.getSession(sandboxId, token);

    const {
      clinicalJustification,
      reviewerQualification = 'Consultant Clinical Specialist',
      targetVersion
    } = approvalPayload;

    if (!session.lastSimulation) {
      throw new Error('Simulation must be executed across virtual test cases before submitting for clinical approval.');
    }

    if (session.lastSimulation.criticalSafetyViolations.length > 0) {
      throw new Error(
        `SAFETY LOCKOUT: Cannot approve candidate with ${session.lastSimulation.criticalSafetyViolations.length} critical safety violations. Correct hypoxemia downgrade rules first.`
      );
    }

    const finalVersion = targetVersion || `HealthVibe-Rules-v${(Date.now() % 1000) / 100 + 1.2}`.replace(/(\.\d{1})\d*/, '$1');
    const reviewer = session.reviewer;

    // 1. Propose candidate in governance engine
    const proposed = proposeRuleVersion({
      ruleSetId: session.baseRuleSetId,
      version: finalVersion,
      changelog: session.candidateConfig.changelog,
      scoreThresholds: session.candidateConfig.scoreThresholds,
      spo2Thresholds: session.candidateConfig.spo2Thresholds,
      rules: session.candidateConfig.rules,
      proposedBy: {
        name: reviewer.reviewerName,
        role: reviewer.reviewerRole,
        uid: reviewer.reviewerId,
        timestamp: new Date().toISOString()
      }
    });

    // 2. Approve rule version with justification and license
    const approved = reviewAndApproveRuleVersion({
      version: finalVersion,
      reviewerName: reviewer.reviewerName,
      reviewerQualification,
      licenseNumber: reviewer.licenseNumber,
      clinicalNotes: clinicalJustification || `Approved in Clinical Staging Sandbox with ${session.lastSimulation.concordanceRate}% concordance rate and 0 safety violations.`,
      approvedByUid: reviewer.reviewerId,
      ruleSetId: session.baseRuleSetId
    });

    session.status = SANDBOX_SESSION_STATUS.APPROVED;
    session.updatedAt = new Date().toISOString();
    this._telemetry.sessionsApprovedTotal += 1;

    session.auditTrail.push({
      action: 'CANDIDATE_APPROVED',
      actor: reviewer.reviewerName,
      timestamp: session.updatedAt,
      details: `Candidate promoted to approved version ${finalVersion} (SHA-256: ${approved.sha256.substring(0, 8)}...)`
    });

    return {
      success: true,
      sandboxId,
      approvedVersion: finalVersion,
      sha256: approved.sha256,
      concordanceRate: session.lastSimulation.concordanceRate,
      status: session.status
    };
  }

  /**
   * Safely discards a sandbox session without side effects.
   */
  discardSession(sandboxId, token, reason = 'Reviewer opted to discard draft') {
    const session = this.getSession(sandboxId, token);
    session.status = SANDBOX_SESSION_STATUS.DISCARDED;
    session.updatedAt = new Date().toISOString();
    this._telemetry.sessionsDiscardedTotal += 1;

    session.auditTrail.push({
      action: 'SANDBOX_DISCARDED',
      actor: session.reviewer.reviewerName,
      timestamp: session.updatedAt,
      details: reason
    });

    return {
      success: true,
      sandboxId,
      status: session.status,
      message: 'Sandbox session discarded successfully.'
    };
  }

  /**
   * Cryptographically revokes a sandbox session and its access token.
   */
  revokeSession(sandboxId, token, revokedBy = 'Security Admin', reason = 'Manual administrative revocation') {
    const session = this.getSession(sandboxId, token);
    session.status = SANDBOX_SESSION_STATUS.REVOKED;
    session.updatedAt = new Date().toISOString();
    this._revokedTokens.add(token);
    this._telemetry.sessionsRevokedTotal += 1;

    session.auditTrail.push({
      action: 'SANDBOX_REVOKED',
      actor: revokedBy,
      timestamp: session.updatedAt,
      details: reason
    });

    return {
      success: true,
      sandboxId,
      status: session.status,
      message: 'Sandbox session revoked and token permanently invalidated.'
    };
  }

  // ---------------------------------------------------------------------------
  // Telemetry & Housekeeping
  // ---------------------------------------------------------------------------

  /**
   * Sweeps expired sessions from memory.
   */
  cleanExpiredSessions() {
    const now = new Date();
    let expiredCount = 0;
    for (const [sid, session] of this._sessions.entries()) {
      if (new Date(session.expiresAt) < now) {
        session.status = SANDBOX_SESSION_STATUS.EXPIRED;
        expiredCount += 1;
      }
    }
    return { cleaned: expiredCount, activeTotal: this._sessions.size - expiredCount };
  }

  /**
   * Returns aggregated SRE telemetry metrics.
   */
  getTelemetrySummary() {
    let activeSessionsCount = 0;
    for (const session of this._sessions.values()) {
      if (session.status === SANDBOX_SESSION_STATUS.ACTIVE || session.status === SANDBOX_SESSION_STATUS.EVALUATING) {
        activeSessionsCount += 1;
      }
    }

    const totalEvaluated = this._telemetry.concordantCasesTotal + this._telemetry.divergentCasesTotal;
    const overallConcordanceRate = totalEvaluated > 0
      ? Number(((this._telemetry.concordantCasesTotal / totalEvaluated) * 100).toFixed(1))
      : 100.0;

    return {
      activeSessions: activeSessionsCount,
      totalSessionsCreated: this._telemetry.sessionsCreatedTotal,
      totalSessionsApproved: this._telemetry.sessionsApprovedTotal,
      totalSessionsDiscarded: this._telemetry.sessionsDiscardedTotal,
      totalSessionsRevoked: this._telemetry.sessionsRevokedTotal,
      totalSimulationsRun: this._telemetry.simulationsRunTotal,
      concordantCasesTotal: this._telemetry.concordantCasesTotal,
      divergentCasesTotal: this._telemetry.divergentCasesTotal,
      safetyViolationsBlockedTotal: this._telemetry.safetyViolationsBlockedTotal,
      zeroPhiViolationsBlockedTotal: this._telemetry.zeroPhiViolationsBlockedTotal,
      crossTenantViolationsTotal: this._telemetry.crossTenantViolationsBlockedTotal,
      tamperAlertsTotal: this._telemetry.tamperAlertsTotal,
      bruteForceLockoutsTotal: this._telemetry.bruteForceLockoutsTotal,
      overallConcordanceRate,
      canonicalArchetypesCount: CANONICAL_SYNTHETIC_CASES.length,
      lastSimulationTimestamp: this._telemetry.lastSimulationTimestamp,
      configuration: {
        baseUrl: this.baseUrl,
        defaultTtlMinutes: this.defaultTtlMinutes,
        maxConcurrentSessions: this.maxConcurrentSessions,
        enforceZeroPhi: this.enforceZeroPhi,
        enforceSafetyGuardrail: this.enforceSafetyGuardrail,
        lockoutDurationMinutes: this.lockoutDurationMinutes
      },
      sloHealth: {
        status: (this._telemetry.safetyViolationsBlockedTotal > 0 && overallConcordanceRate < 90.0) ? 'DEGRADED' : 'HEALTHY',
        concordanceHealthy: overallConcordanceRate >= 95.0,
        zeroTampering: this._telemetry.tamperAlertsTotal === 0,
        zeroPhiCompliant: true
      }
    };
  }

  /**
   * Generates Prometheus / OpenMetrics exposition format text.
   */
  getPrometheusMetrics() {
    const summary = this.getTelemetrySummary();
    const lines = [
      '# HELP healthvibe_sandbox_sessions_active Number of active clinical staging sandbox sessions',
      '# TYPE healthvibe_sandbox_sessions_active gauge',
      `healthvibe_sandbox_sessions_active ${summary.activeSessions}`,
      '',
      '# HELP healthvibe_sandbox_sessions_created_total Total clinical staging sandbox sessions created',
      '# TYPE healthvibe_sandbox_sessions_created_total counter',
      `healthvibe_sandbox_sessions_created_total ${summary.totalSessionsCreated}`,
      '',
      '# HELP healthvibe_sandbox_sessions_approved_total Total candidate rulesets approved and promoted',
      '# TYPE healthvibe_sandbox_sessions_approved_total counter',
      `healthvibe_sandbox_sessions_approved_total ${summary.totalSessionsApproved}`,
      '',
      '# HELP healthvibe_sandbox_sessions_discarded_total Total candidate drafts discarded by reviewers',
      '# TYPE healthvibe_sandbox_sessions_discarded_total counter',
      `healthvibe_sandbox_sessions_discarded_total ${summary.totalSessionsDiscarded}`,
      '',
      '# HELP healthvibe_sandbox_sessions_revoked_total Total sandbox sessions revoked by safety officers',
      '# TYPE healthvibe_sandbox_sessions_revoked_total counter',
      `healthvibe_sandbox_sessions_revoked_total ${summary.totalSessionsRevoked}`,
      '',
      '# HELP healthvibe_sandbox_simulations_total Total comparative simulations run against canonical archetypes',
      '# TYPE healthvibe_sandbox_simulations_total counter',
      `healthvibe_sandbox_simulations_total ${summary.totalSimulationsRun}`,
      '',
      '# HELP healthvibe_sandbox_concordance_rate_pct Percentage concordance between candidate rules and baseline',
      '# TYPE healthvibe_sandbox_concordance_rate_pct gauge',
      `healthvibe_sandbox_concordance_rate_pct ${summary.overallConcordanceRate}`,
      '',
      '# HELP healthvibe_sandbox_safety_violations_blocked_total High-risk hypoxemia triage downgrades blocked',
      '# TYPE healthvibe_sandbox_safety_violations_blocked_total counter',
      `healthvibe_sandbox_safety_violations_blocked_total ${summary.safetyViolationsBlockedTotal}`,
      '',
      '# HELP healthvibe_sandbox_zero_phi_violations_blocked_total Statutory Zero-PHI violations intercepted (Law 151/2020)',
      '# TYPE healthvibe_sandbox_zero_phi_violations_blocked_total counter',
      `healthvibe_sandbox_zero_phi_violations_blocked_total ${summary.zeroPhiViolationsBlockedTotal}`,
      '',
      '# HELP healthvibe_sandbox_cross_tenant_violations_total Cross-clinic unauthorized sandbox access attempts',
      '# TYPE healthvibe_sandbox_cross_tenant_violations_total counter',
      `healthvibe_sandbox_cross_tenant_violations_total ${summary.crossTenantViolationsTotal}`,
      '',
      '# HELP healthvibe_sandbox_tamper_alerts_total Candidate configuration SHA-256 fingerprint tampering alerts',
      '# TYPE healthvibe_sandbox_tamper_alerts_total counter',
      `healthvibe_sandbox_tamper_alerts_total ${summary.tamperAlertsTotal}`,
      '',
      '# HELP healthvibe_sandbox_lockouts_total Anti-brute-force temporary lockouts triggered',
      '# TYPE healthvibe_sandbox_lockouts_total counter',
      `healthvibe_sandbox_lockouts_total ${summary.bruteForceLockoutsTotal}`,
      ''
    ];
    return lines.join('\n');
  }
}

// Global default singleton instance
const defaultClinicalStagingSandboxService = new ClinicalStagingSandboxService();

module.exports = {
  ClinicalStagingSandboxService,
  defaultClinicalStagingSandboxService,
  SANDBOX_SESSION_STATUS,
  AUTHORIZED_SANDBOX_ROLES,
  CANONICAL_SYNTHETIC_CASES,
  DEFAULT_RECOMMENDATIONS,
  DEFAULT_CANDIDATE_QUESTIONS,
  detectPhiViolation,
  sanitizeClinicalVitals
};
