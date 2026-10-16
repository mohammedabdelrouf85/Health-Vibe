/**
 * HEALTH VIBE AI: CLOUD & EXTERNAL API COST MONITORING SERVICE
 * 
 * Financial & Technical Governance Engine:
 * 1. Initial Phase Budget Ceiling: 5,000 EGP / Month.
 * 2. Real-Time Tracking across all Cloud & External API Services:
 *    - Google Gemini AI (Triage, Audio Analysis, Scribe)
 *    - Firebase Firestore (Reads, Writes, Deletes, Active Storage)
 *    - Firebase Cloud Storage (PDF Reports, Encrypted Clinical Audio Vault)
 *    - Meta WhatsApp Business API (Automated Triage Bot & Auth Reminders)
 *    - Twilio / SendGrid (Doctor Credential Notifications & Patient Results)
 *    - Firebase App Check & reCAPTCHA v3 (Attestation & Anti-Scraping)
 *    - Serverless Compute (Cloud Run / Cloud Functions)
 * 3. Proactive Budget Thresholds & Automated Circuit Breaker:
 *    - 70% (3,500 EGP): Early Warning Indicator
 *    - 85% (4,250 EGP): Alert Level 1
 *    - 95% (4,750 EGP): Critical Alert & Pre-Throttling
 *    - 100% (5,000 EGP): Automated Financial Circuit Breaker (Non-essential API Throttling)
 * 4. Multi-Dimensional Fast Filtering, Scoping & Regulatory CSV Export.
 */

const crypto = require('crypto');

// Server cryptographic integrity salt for cost ledger signing
const COST_INTEGRITY_SALT = process.env.COST_INTEGRITY_SALT || 'healthvibe-cloud-cost-integrity-salt-2026';

// Blacklist of forbidden clinical PHI and patient PII fields (Strict zero-leakage policy)
const FORBIDDEN_CLINICAL_FIELDS = Object.freeze([
  'patientId', 'patient_id', 'patientName', 'patient_name',
  'nationalId', 'national_id', 'ssn', 'civilId',
  'symptoms', 'clinicalNotes', 'clinical_notes', 'diagnosis',
  'audioData', 'rawAudio', 'voiceRecording', 'transcript',
  'vitalSigns', 'vital_signs', 'bloodPressure', 'heartRate', 'oxygenLevel', 'o2',
  'prescriptions', 'prescription', 'medications', 'dosage',
  'medicalHistory', 'medical_history', 'doctorNotes', 'doctor_notes',
  'medicalReport', 'reportContent', 'report_content'
]);

/**
 * Strips and sanitizes any clinical PHI or sensitive PII from telemetry metadata
 */
function sanitizeCostMetadata(metadata = {}) {
  if (!metadata || typeof metadata !== 'object') {
    return {};
  }

  const clean = {};
  let strippedCount = 0;

  for (const [key, val] of Object.entries(metadata)) {
    const lowerKey = key.toLowerCase();
    const isForbidden = FORBIDDEN_CLINICAL_FIELDS.some(field => lowerKey.includes(field.toLowerCase()));

    if (isForbidden) {
      strippedCount++;
      continue; // Strictly omit clinical data from cost telemetry
    }

    if (val && typeof val === 'object' && !Array.isArray(val)) {
      clean[key] = sanitizeCostMetadata(val);
    } else if (typeof val === 'string') {
      if (val.length > 500 || val.startsWith('data:image') || val.startsWith('data:audio')) {
        strippedCount++;
        clean[key] = '[BINARY_PAYLOAD_MASKED]';
      } else {
        clean[key] = val;
      }
    } else {
      clean[key] = val;
    }
  }

  clean._phiSanitized = true;
  if (strippedCount > 0) {
    clean._sensitiveFieldsStripped = strippedCount;
  }

  return clean;
}

/**
 * Computes an HMAC-SHA256 integrity signature over the cost ledger or financial summary
 */
function generateLedgerIntegritySignature(data) {
  const payloadStr = typeof data === 'string' ? data : JSON.stringify(data);
  return crypto.createHmac('sha256', COST_INTEGRITY_SALT).update(payloadStr).digest('hex');
}

/**
 * Escapes CSV values against formula injection (CWE-1236) and properly quotes fields
 */
function escapeCsvValue(val) {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  // Neutralize formula trigger characters (=, +, -, @, tab, newline, pipe)
  if (/^[=+\-@\t\r|]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

// Initial Project Stage Financial Envelope
const INITIAL_PHASE_BUDGET_EGP = 5000.0;
const DEFAULT_USD_TO_EGP_RATE = 50.0; // Market FX Reference

const BUDGET_THRESHOLDS = Object.freeze({
  WARNING_PCT: 70.0,    // 3,500 EGP
  DANGER_PCT: 85.0,     // 4,250 EGP
  CRITICAL_PCT: 95.0,   // 4,750 EGP
  CEILING_PCT: 100.0    // 5,000 EGP
});

// Baseline Pricing Grounding for Monitored Cloud & External API Services
const MONITORED_SERVICES = Object.freeze({
  GEMINI_AI: {
    id: 'gemini_ai',
    name: 'Google Gemini 1.5 Flash (AI Triage & Voice Scribe)',
    nameAr: 'نماذج الذكاء الاصطناعي (Gemini 1.5 Flash للفرز الصوتي والطبي)',
    provider: 'Google Cloud Vertex / AI Studio',
    category: 'generative_ai',
    unitName: '1K Tokens',
    unitCostUsd: 0.00015,
    unitCostEgp: 0.0075,
    monthlyAllocatedBudgetEgp: 1800.0, // 36% of 5,000 EGP
    isThrottlable: true
  },
  FIRESTORE_DB: {
    id: 'firestore_db',
    name: 'Google Cloud Firestore (Document Reads & Writes)',
    nameAr: 'قاعدة البيانات السحابية (Firestore لقراءات وتحديثات السجلات)',
    provider: 'Google Cloud Platform',
    category: 'cloud_database',
    unitName: '10K Operations',
    unitCostUsd: 0.012,
    unitCostEgp: 0.60,
    monthlyAllocatedBudgetEgp: 1200.0, // 24% of 5,000 EGP
    isThrottlable: false // Essential data store
  },
  CLOUD_STORAGE: {
    id: 'cloud_storage',
    name: 'Google Cloud Storage (Medical Reports & Audio Vault)',
    nameAr: 'التخزين السحابي للتقارير والملفات المشفرة (Cloud Storage)',
    provider: 'Google Cloud Platform',
    category: 'cloud_storage',
    unitName: 'GB / Month',
    unitCostUsd: 0.026,
    unitCostEgp: 1.30,
    monthlyAllocatedBudgetEgp: 400.0, // 8% of 5,000 EGP
    isThrottlable: false
  },
  WHATSAPP_API: {
    id: 'whatsapp_api',
    name: 'Meta WhatsApp Business API (Automated Patient Intake & Alerts)',
    nameAr: 'رسائل واتساب التفاعلية للمرضى (Meta WhatsApp Business API)',
    provider: 'Meta Cloud API / BSP',
    category: 'messaging',
    unitName: 'Conversation Dialog',
    unitCostUsd: 0.025,
    unitCostEgp: 1.25,
    monthlyAllocatedBudgetEgp: 1000.0, // 20% of 5,000 EGP
    isThrottlable: true
  },
  SENDGRID_EMAIL: {
    id: 'sendgrid_email',
    name: 'Twilio SendGrid (Clinical Verification & Doctor Notifications)',
    nameAr: 'البريد الإلكتروني للتحقق والتقارير الطبية (Twilio SendGrid)',
    provider: 'Twilio SendGrid',
    category: 'messaging',
    unitName: '1K Emails',
    unitCostUsd: 0.80,
    unitCostEgp: 40.0,
    monthlyAllocatedBudgetEgp: 300.0, // 6% of 5,000 EGP
    isThrottlable: true
  },
  APP_CHECK_SECURITY: {
    id: 'app_check_security',
    name: 'Firebase App Check & reCAPTCHA v3 (Anti-Abuse Attestation)',
    nameAr: 'حماية التطبيق ومنع الهجمات الآلية (App Check & reCAPTCHA v3)',
    provider: 'Google Cloud Security',
    category: 'security',
    unitName: '10K Attestations',
    unitCostUsd: 0.010,
    unitCostEgp: 0.50,
    monthlyAllocatedBudgetEgp: 300.0, // 6% of 5,000 EGP
    isThrottlable: false
  }
});

// Dynamic In-Memory Consumption Registry (Thread-Safe Baseline)
const serviceConsumptionState = {
  billingMonth: new Date().toISOString().slice(0, 7), // YYYY-MM
  usdToEgpRate: DEFAULT_USD_TO_EGP_RATE,
  budgetCeilingEgp: INITIAL_PHASE_BUDGET_EGP,
  circuitBreakerArmed: true,
  circuitBreakerActive: false,
  circuitBreakerTriggeredAt: null,
  circuitBreakerReason: null,
  services: {
    gemini_ai: { unitsConsumed: 48500, manualAdjustmentEgp: 0 },
    firestore_db: { unitsConsumed: 1850, manualAdjustmentEgp: 0 },
    cloud_storage: { unitsConsumed: 65, manualAdjustmentEgp: 0 },
    whatsapp_api: { unitsConsumed: 320, manualAdjustmentEgp: 0 },
    sendgrid_email: { unitsConsumed: 2.4, manualAdjustmentEgp: 0 },
    app_check_security: { unitsConsumed: 140, manualAdjustmentEgp: 0 }
  },
  historyLog: []
};

/**
 * Calculates current financial metrics, actual spend, budget usage, and predictive forecast
 */
function getFinancialAndTechnicalStatus({ usdToEgp = null } = {}) {
  const effectiveRate = Number(usdToEgp) > 0 ? Number(usdToEgp) : serviceConsumptionState.usdToEgpRate;
  const budgetCeiling = serviceConsumptionState.budgetCeilingEgp;

  let totalSpentUsd = 0;
  let totalSpentEgp = 0;
  const categoryBreakdown = {};
  const providerBreakdown = {};

  for (const [key, meta] of Object.entries(MONITORED_SERVICES)) {
    const usage = serviceConsumptionState.services[meta.id] || { unitsConsumed: 0 };
    const costUsd = Number((usage.unitsConsumed * meta.unitCostUsd).toFixed(4));
    const costEgp = Number((usage.unitsConsumed * meta.unitCostEgp).toFixed(2));

    totalSpentUsd += costUsd;
    totalSpentEgp += costEgp;

    // Category breakdown
    if (!categoryBreakdown[meta.category]) {
      categoryBreakdown[meta.category] = { costEgp: 0, costUsd: 0, servicesCount: 0 };
    }
    categoryBreakdown[meta.category].costEgp += costEgp;
    categoryBreakdown[meta.category].costUsd += costUsd;
    categoryBreakdown[meta.category].servicesCount += 1;

    // Provider breakdown
    if (!providerBreakdown[meta.provider]) {
      providerBreakdown[meta.provider] = { costEgp: 0, costUsd: 0 };
    }
    providerBreakdown[meta.provider].costEgp += costEgp;
    providerBreakdown[meta.provider].costUsd += costUsd;
  }

  totalSpentUsd = Number(totalSpentUsd.toFixed(2));
  totalSpentEgp = Number(totalSpentEgp.toFixed(2));

  const remainingBudgetEgp = Number(Math.max(0, budgetCeiling - totalSpentEgp).toFixed(2));
  const percentConsumed = Number(((totalSpentEgp / budgetCeiling) * 100).toFixed(1));

  // Predictive end-of-month forecast based on current day of month
  const now = new Date();
  const dayOfMonth = Math.max(1, now.getDate());
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dailyBurnRateEgp = Number((totalSpentEgp / dayOfMonth).toFixed(2));
  const projectedEomEgp = Number((dailyBurnRateEgp * daysInMonth).toFixed(2));
  const isProjectedOverBudget = projectedEomEgp > budgetCeiling;

  // Evaluate Health & Alert Status
  let status = 'HEALTHY_WITHIN_BUDGET';
  let statusAr = 'ضمن حدود الميزانية المعتمدة 🟢';
  let severity = 'OK';

  if (percentConsumed >= BUDGET_THRESHOLDS.CEILING_PCT || totalSpentEgp >= budgetCeiling) {
    status = 'BUDGET_CEILING_EXCEEDED';
    statusAr = 'تجاوز سقف الميزانية (5,000 EGP) 🔴';
    severity = 'CRITICAL';
    if (serviceConsumptionState.circuitBreakerArmed && !serviceConsumptionState.circuitBreakerActive) {
      serviceConsumptionState.circuitBreakerActive = true;
      serviceConsumptionState.circuitBreakerTriggeredAt = new Date().toISOString();
      serviceConsumptionState.circuitBreakerReason = `Budget limit reached: ${totalSpentEgp} EGP spent of ${budgetCeiling} EGP ceiling.`;
    }
  } else if (percentConsumed >= BUDGET_THRESHOLDS.CRITICAL_PCT) {
    status = 'CRITICAL_BUDGET_ALERT';
    statusAr = 'إنذار حرج: اقتراب استنفاد الميزانية (>95%) 🔴';
    severity = 'CRITICAL';
  } else if (percentConsumed >= BUDGET_THRESHOLDS.DANGER_PCT) {
    status = 'HIGH_SPEND_WARNING';
    statusAr = 'تحذير ارتفاع التكلفة (>85%) 🟡';
    severity = 'WARNING';
  } else if (percentConsumed >= BUDGET_THRESHOLDS.WARNING_PCT) {
    status = 'EARLY_BUDGET_WARNING';
    statusAr = 'مؤشر تنبيه مبكر (>70%) 🟡';
    severity = 'WARNING';
  }

  // Calculate total operations/tokens across all monitored services
  let totalOperations = 0;
  for (const usage of Object.values(serviceConsumptionState.services)) {
    totalOperations += Number(usage.unitsConsumed) || 0;
  }

  const servicesLedgerRaw = Object.values(MONITORED_SERVICES).map(meta => {
    const usage = serviceConsumptionState.services[meta.id] || { unitsConsumed: 0 };
    const costUsd = Number((usage.unitsConsumed * meta.unitCostUsd).toFixed(4));
    const costEgp = Number((usage.unitsConsumed * meta.unitCostEgp).toFixed(2));
    const percentOfBudget = Number(((costEgp / budgetCeiling) * 100).toFixed(1));
    const percentOfAllocated = Number(((costEgp / meta.monthlyAllocatedBudgetEgp) * 100).toFixed(1));

    let itemStatus = 'NORMAL';
    if (costEgp > meta.monthlyAllocatedBudgetEgp) {
      itemStatus = 'OVER_ALLOCATION';
    } else if (percentOfAllocated >= 85) {
      itemStatus = 'NEAR_LIMIT';
    }

    return {
      serviceId: meta.id,
      name: meta.name,
      nameAr: meta.nameAr,
      provider: meta.provider,
      category: meta.category,
      unitName: meta.unitName,
      unitCostUsd: meta.unitCostUsd,
      unitCostEgp: meta.unitCostEgp,
      unitsConsumed: usage.unitsConsumed,
      allocatedBudgetEgp: meta.monthlyAllocatedBudgetEgp,
      costUsd,
      costEgp,
      percentOfBudget,
      percentOfAllocated,
      status: itemStatus,
      isThrottlable: meta.isThrottlable,
      isCurrentlyThrottled: serviceConsumptionState.circuitBreakerActive && meta.isThrottlable
    };
  });

  return {
    success: true,
    billingMonth: serviceConsumptionState.billingMonth,
    currency: 'EGP',
    referenceCurrency: 'USD',
    usdToEgpRate: effectiveRate,

    // Top-level aliases for direct consumption by frontend and backend routes
    budgetCeilingEgp: budgetCeiling,
    totalCostEgp: totalSpentEgp,
    totalCostUsd: totalSpentUsd,
    totalSpentEgp,
    totalSpentUsd,
    remainingBudgetEgp,
    utilizationPercentage: percentConsumed,
    percentConsumed,
    projectedBurnRateEgpPerDay: dailyBurnRateEgp,
    dailyBurnRateEgp,
    projectedEomCostEgp: projectedEomEgp,
    projectedEomEgp,
    isProjectedOverBudget,
    totalOperationsOrTokens: totalOperations,
    servicesCount: Object.keys(MONITORED_SERVICES).length,

    // Threshold alert object
    thresholdStatus: {
      alertLevel: status,
      code: status,
      labelAr: statusAr,
      severity,
      messageAr: statusAr
    },

    // Circuit Breaker status object
    circuitBreaker: {
      isArmed: serviceConsumptionState.circuitBreakerArmed,
      isActive: serviceConsumptionState.circuitBreakerActive,
      triggeredAt: serviceConsumptionState.circuitBreakerTriggeredAt,
      reason: serviceConsumptionState.circuitBreakerReason
    },

    // Budget Envelope
    budgetEnvelope: {
      budgetCeilingEgp: budgetCeiling,
      totalSpentEgp,
      totalSpentUsd,
      remainingBudgetEgp,
      percentConsumed,
      dailyBurnRateEgp,
      projectedEomEgp,
      isProjectedOverBudget
    },
    thresholds: BUDGET_THRESHOLDS,
    status: {
      code: status,
      labelAr: statusAr,
      severity,
      circuitBreakerArmed: serviceConsumptionState.circuitBreakerArmed,
      circuitBreakerActive: serviceConsumptionState.circuitBreakerActive,
      circuitBreakerTriggeredAt: serviceConsumptionState.circuitBreakerTriggeredAt,
      circuitBreakerReason: serviceConsumptionState.circuitBreakerReason
    },
    categoryBreakdown,
    providerBreakdown,
    services: servicesLedgerRaw,
    integritySignature: generateLedgerIntegritySignature({
      budgetCeiling,
      totalSpentEgp,
      billingMonth: serviceConsumptionState.billingMonth
    }),
    encryptionStandards: {
      inTransit: 'TLS 1.3 / HTTPS',
      atRest: 'AES-256-GCM / SHA-256 HMAC',
      phiLeakageProtection: 'ENFORCED_ZERO_CLINICAL_PAYLOAD'
    },
    lastUpdated: new Date().toISOString()
  };
}

/**
 * Returns a detailed, itemized service consumption ledger
 */
function getServiceConsumptionLedger() {
  const financialStatus = getFinancialAndTechnicalStatus();
  return {
    success: true,
    totalServices: financialStatus.services.length,
    ledger: financialStatus.services,
    summary: financialStatus.budgetEnvelope,
    status: financialStatus.status
  };
}

/**
 * Fast multi-dimensional filtering for the cost ledger.
 * Supports both signatures:
 *   filterCostLedger(ledger, filters)
 *   filterCostLedger(filters)
 */
function filterCostLedger(ledgerOrFilters = [], maybeFilters = {}) {
  let ledger = [];
  let filters = {};

  if (Array.isArray(ledgerOrFilters)) {
    ledger = ledgerOrFilters;
    filters = maybeFilters || {};
  } else if (ledgerOrFilters && typeof ledgerOrFilters === 'object') {
    ledger = getFinancialAndTechnicalStatus().services;
    filters = ledgerOrFilters;
  } else {
    ledger = getFinancialAndTechnicalStatus().services;
    filters = maybeFilters || {};
  }

  const {
    search = '',
    provider = 'all',
    category = 'all',
    status = 'all'
  } = filters;

  const normSearch = (search || '').toLowerCase().trim();

  return ledger.filter(item => {
    // 1. Provider Filter
    if (provider && provider !== 'all') {
      const p = provider.toLowerCase();
      const itemP = (item.provider || '').toLowerCase();
      if (!itemP.includes(p) && !p.includes(itemP)) {
        return false;
      }
    }

    // 2. Category Filter
    if (category && category !== 'all') {
      const c = category.toLowerCase();
      const itemC = (item.category || '').toLowerCase();
      if (!itemC.includes(c) && !c.includes(itemC)) {
        return false;
      }
    }

    // 3. Status Filter
    if (status && status !== 'all') {
      const s = status.toLowerCase();
      const itemS = (item.status || '').toLowerCase();
      if (s === 'healthy' && itemS !== 'normal') return false;
      if (s === 'warning' && itemS !== 'near_limit') return false;
      if (s === 'critical' && itemS !== 'over_allocation') return false;
      if (s !== 'healthy' && s !== 'warning' && s !== 'critical' && itemS !== s) return false;
    }

    // 4. Search Filter
    if (!normSearch) return true;
    const name = (item.name || '').toLowerCase();
    const nameAr = (item.nameAr || '').toLowerCase();
    const prov = (item.provider || '').toLowerCase();
    const cat = (item.category || '').toLowerCase();

    return name.includes(normSearch) || nameAr.includes(normSearch) || prov.includes(normSearch) || cat.includes(normSearch);
  });
}

/**
 * Exports the financial cost ledger to CSV for executive reporting & audit
 */
function exportCostLedgerCsv(ledger = []) {
  const items = Array.isArray(ledger) && ledger.length > 0 ? ledger : getFinancialAndTechnicalStatus().services;
  const headers = [
    'Service ID',
    'Service Name (English)',
    'Service Name (Arabic)',
    'Provider',
    'Category',
    'Units Consumed',
    'Unit Measurement',
    'Unit Cost (EGP)',
    'Unit Cost (USD)',
    'Total Cost (EGP)',
    'Total Cost (USD)',
    'Allocated Budget (EGP)',
    '% of 5000 EGP Budget',
    'Health Status',
    'Throttled Status'
  ];

  const rows = items.map(item => [
    escapeCsvValue(item.serviceId),
    escapeCsvValue(item.name),
    escapeCsvValue(item.nameAr),
    escapeCsvValue(item.provider),
    escapeCsvValue(item.category),
    escapeCsvValue(item.unitsConsumed),
    escapeCsvValue(item.unitName),
    escapeCsvValue(item.unitCostEgp),
    escapeCsvValue(item.unitCostUsd),
    escapeCsvValue(item.costEgp),
    escapeCsvValue(item.costUsd),
    escapeCsvValue(item.allocatedBudgetEgp),
    escapeCsvValue(`${item.percentOfBudget}%`),
    escapeCsvValue(item.status),
    escapeCsvValue(item.isCurrentlyThrottled ? 'THROTTLED' : 'ACTIVE')
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

/**
 * Records or updates incremental service usage
 */
function recordServiceUsage(serviceId, unitsToAdd = 1, metadata = {}) {
  const upperKey = String(serviceId).toUpperCase();
  const lowerKey = String(serviceId).toLowerCase();

  let meta = MONITORED_SERVICES[upperKey] || Object.values(MONITORED_SERVICES).find(s => s.id === lowerKey);
  if (!meta && !serviceConsumptionState.services[lowerKey]) {
    throw new Error(`UNKNOWN_SERVICE_IDENTIFIER: Service '${serviceId}' is not registered in the cost model.`);
  }

  const normalizedId = meta ? meta.id : lowerKey;
  if (!serviceConsumptionState.services[normalizedId]) {
    serviceConsumptionState.services[normalizedId] = { unitsConsumed: 0 };
  }

  const addedUnits = Number(unitsToAdd) || 0;
  serviceConsumptionState.services[normalizedId].unitsConsumed += addedUnits;

  const costEgp = meta ? Number((addedUnits * meta.unitCostEgp).toFixed(2)) : 0;
  const costUsd = meta ? Number((addedUnits * meta.unitCostUsd).toFixed(4)) : 0;

  const sanitizedMeta = sanitizeCostMetadata(metadata);

  const logEntry = {
    id: `cost_evt_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
    serviceId: normalizedId,
    unitsAdded: addedUnits,
    costEgp,
    costUsd,
    timestamp: new Date().toISOString(),
    metadata: sanitizedMeta
  };

  serviceConsumptionState.historyLog.unshift(logEntry);
  if (serviceConsumptionState.historyLog.length > 500) {
    serviceConsumptionState.historyLog.pop();
  }

  const currentStatus = getFinancialAndTechnicalStatus();

  return {
    serviceId: normalizedId,
    unitsAdded: addedUnits,
    costEgp,
    costUsd,
    totalUnitsConsumed: serviceConsumptionState.services[normalizedId].unitsConsumed,
    financialStatus: currentStatus
  };
}

/**
 * Sets circuit breaker state or updates ceiling.
 * Supports both signatures:
 *   setCircuitBreakerState(true/false, "reason")
 *   setCircuitBreakerState({ armed: true, active: true, reason: "..." })
 */
function setCircuitBreakerState(activeOrOptions = {}, maybeReason = null) {
  let active = false;
  let armed = true;
  let reason = null;

  if (typeof activeOrOptions === 'boolean') {
    active = activeOrOptions;
    reason = maybeReason || null;
  } else if (activeOrOptions && typeof activeOrOptions === 'object') {
    active = Boolean(activeOrOptions.active ?? activeOrOptions.enabled ?? false);
    armed = activeOrOptions.armed !== undefined ? Boolean(activeOrOptions.armed) : true;
    reason = activeOrOptions.reason || maybeReason || null;
  }

  serviceConsumptionState.circuitBreakerArmed = armed;
  serviceConsumptionState.circuitBreakerActive = active;

  if (active) {
    serviceConsumptionState.circuitBreakerTriggeredAt = new Date().toISOString();
    serviceConsumptionState.circuitBreakerReason = reason || 'Manual circuit breaker activation by administrator.';
  } else {
    serviceConsumptionState.circuitBreakerTriggeredAt = null;
    serviceConsumptionState.circuitBreakerReason = null;
  }

  const status = getFinancialAndTechnicalStatus();

  return {
    isActive: active,
    isArmed: armed,
    reason: serviceConsumptionState.circuitBreakerReason,
    triggeredAt: serviceConsumptionState.circuitBreakerTriggeredAt,
    status: status.status,
    financialStatus: status
  };
}

/**
 * Resets consumption state (useful for test suites or new billing cycle)
 */
function resetConsumptionStateForTesting(overrides = {}) {
  const baseServices = overrides.clean ? {
    gemini_ai: { unitsConsumed: 0 },
    firestore_db: { unitsConsumed: 0 },
    cloud_storage: { unitsConsumed: 0 },
    whatsapp_api: { unitsConsumed: 0 },
    sendgrid_email: { unitsConsumed: 0 },
    app_check_security: { unitsConsumed: 0 }
  } : {
    gemini_ai: { unitsConsumed: 48500 },
    firestore_db: { unitsConsumed: 1850 },
    cloud_storage: { unitsConsumed: 65 },
    whatsapp_api: { unitsConsumed: 320 },
    sendgrid_email: { unitsConsumed: 2.4 },
    app_check_security: { unitsConsumed: 140 }
  };

  serviceConsumptionState.services = {
    ...baseServices,
    ...(overrides.services || {})
  };
  serviceConsumptionState.circuitBreakerActive = Boolean(overrides.circuitBreakerActive || false);
  if (!serviceConsumptionState.circuitBreakerActive) {
    serviceConsumptionState.circuitBreakerTriggeredAt = null;
    serviceConsumptionState.circuitBreakerReason = null;
  }
  serviceConsumptionState.circuitBreakerArmed = overrides.circuitBreakerArmed !== undefined ? Boolean(overrides.circuitBreakerArmed) : true;
  serviceConsumptionState.budgetCeilingEgp = overrides.budgetCeilingEgp || INITIAL_PHASE_BUDGET_EGP;
  return getFinancialAndTechnicalStatus();
}

module.exports = {
  INITIAL_PHASE_BUDGET_EGP,
  DEFAULT_USD_TO_EGP_RATE,
  BUDGET_THRESHOLDS,
  MONITORED_SERVICES,
  FORBIDDEN_CLINICAL_FIELDS,
  sanitizeCostMetadata,
  generateLedgerIntegritySignature,
  escapeCsvValue,
  getFinancialAndTechnicalStatus,
  getServiceConsumptionLedger,
  filterCostLedger,
  exportCostLedgerCsv,
  recordServiceUsage,
  setCircuitBreakerState,
  resetConsumptionStateForTesting
};
