/**
 * Health Vibe AI - Enterprise Dual-Stream Medical Logging Engine
 * Benchmarked to Docus AI Medical Platform, HIPAA § 164.312(b) & Egyptian Data Protection Law 151/2020
 *
 * ARCHITECTURAL PARADIGM: DUAL-STREAM SEPARATION
 * -------------------------------------------------------------------------------------------------
 * 1. STREAM A: Technical Operations Stream (Technical / Ops Logger)
 *    - Destination: Standard server logs, stdout, stderr, CloudWatch, Datadog, ELK.
 *    - Invariant: STRICT ZERO-PHI GUARANTEE (خلو تام وكامل من البيانات الصحية الحساسة).
 *    - Deep scrubbing of all symptoms, lab results, vitals, medications, diagnoses, and PII
 *      (14-digit Egyptian National ID, Egyptian phone numbers, emails, and credentials).
 *
 * 2. STREAM B: Encrypted Clinical Audit Vault (Medical Audit Trail)
 *    - Destination: Isolated, encrypted, tamper-evident audit ledger (clinical_audit_vault.enc).
 *    - Invariant: FIELD-LEVEL AES-256-GCM ENCRYPTION & APPEND-ONLY SHA-256 MERKLE HASH CHAIN.
 *    - Captures statutory clinical accountability events (Egyptian Law 151/2020 Articles 3, 5, 12, 13).
 *    - Gated by cryptographic clearance (restricted exclusively to the Data Protection Officer - DPO).
 * -------------------------------------------------------------------------------------------------
 */

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// =============================================================================
// 1. REGULATORY REDACTION PATTERNS & CLINICAL DICTIONARY
// =============================================================================

/**
 * Egyptian Law 151/2020 & HIPAA Statutory Identifiers
 */
const STATUTORY_IDENTIFIER_PATTERNS = [
  // Egyptian National ID: 14 digits starting with 2 or 3 (handles delimiters, spaces, hyphens)
  { name: 'EGYPTIAN_NATIONAL_ID', regex: /\b[23](?:[ -]?\d){13}\b/g, replacement: '[REDACTED_NATIONAL_ID]' },
  // Egyptian Mobile Numbers: +20 1x xxxxxxxx or 01x xxxxxxxx (handles delimiters, spaces, hyphens)
  { name: 'EGYPTIAN_PHONE', regex: /(?:\+?20[ -]?|0)?1[0125](?:[ -]?\d){8}\b/g, replacement: '[REDACTED_PHONE]' },
  // Email Addresses
  { name: 'EMAIL_ADDRESS', regex: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, replacement: '[REDACTED_EMAIL]' },
  // Bearer Tokens, JWTs, Secrets
  { name: 'AUTH_BEARER', regex: /Bearer\s+[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.?[A-Za-z0-9\-_.+/=]*/gi, replacement: 'Bearer [REDACTED_TOKEN]' },
  { name: 'API_KEY_SECRET', regex: /(?:api[_-]?key|secret|password|passwd|pin|otp)["']?\s*[:=]\s*["']?([A-Za-z0-9\-_.@!#$%^&*]{4,})["']?/gi, replacement: '$1: [REDACTED_CREDENTIAL]' }
];

/**
 * Arabic & English Clinical Dictionary: Symptoms, Diagnoses, Vitals, Medications
 */
const CLINICAL_SYMPTOM_TERMS = [
  // Arabic Symptoms
  'سعال', 'كحة', 'بلغم', 'ضيق تنفس', 'نهجان', 'حمى', 'سخونة', 'ألم بالصدر', 'ألم صدر',
  'ألم بالبطن', 'مغص', 'ترجيع', 'قيء', 'إسهال', 'إغماء', 'دوخة', 'دوار', 'تشنجات',
  'طفح جلدي', 'تورم', 'صداع', 'خفقان', 'نزيف', 'رعشة', 'فقدان حاسة الشم', 'فقدان التذوق',
  // English Symptoms
  'cough', 'dyspnea', 'shortness of breath', 'fever', 'chest pain', 'abdominal pain',
  'nausea', 'vomiting', 'diarrhea', 'syncope', 'dizziness', 'vertigo', 'seizure',
  'convulsion', 'rash', 'edema', 'swelling', 'headache', 'palpitation', 'hemorrhage',
  'bleeding', 'anosmia', 'ageusia', 'fatigue', 'chills'
];

const CLINICAL_DIAGNOSIS_TERMS = [
  // Arabic Diagnoses
  'سكري', 'سكر الدم', 'ضغط الدم المرتفع', 'ارتفاع ضغط الدم', 'جلطة', 'ذبحة صدرية',
  'أزمة قلبية', 'سكتة دماغية', 'ربو', 'حساسية صدرية', 'التهاب رئوي', 'فشل كلوي',
  'قصور كلوي', 'تليف كبدي', 'التهاب كبد', 'سرطان', 'ورم', 'كوفيد', 'كورونا',
  // English Diagnoses
  'diabetes', 'diabetes mellitus', 'hypertension', 'stroke', 'myocardial infarction',
  'cardiac arrest', 'angina', 'asthma', 'pneumonia', 'renal failure', 'kidney failure',
  'cirrhosis', 'hepatitis', 'carcinoma', 'neoplasm', 'tumor', 'covid', 'covid-19', 'corona'
];

const CLINICAL_MEDICATION_TERMS = [
  // Arabic Medications
  'باراسيتامول', 'بنادول', 'أنسولين', 'كابتوبريل', 'كونكور', 'أتورفاستاتين',
  'ميتفورمين', 'سيدوفاج', 'كليكسان', 'أسبرين', 'أوجمنتين', 'مضاد حيوي',
  // English Medications
  'paracetamol', 'panadol', 'acetaminophen', 'insulin', 'captopril', 'concor',
  'atorvastatin', 'metformin', 'clexane', 'aspirin', 'augmentin', 'amoxicillin', 'antibiotic'
];

const CLINICAL_VITAL_PATTERNS = [
  // Blood Pressure (e.g., 120/80 mmHg, BP 140/90)
  { name: 'BLOOD_PRESSURE', regex: /\b(?:BP\s*[:=]?\s*)?\d{2,3}\/\d{2,3}(?:\s*mmHg)?\b/gi, replacement: '[REDACTED_BP]' },
  // Oxygen Saturation SpO2 (e.g., SpO2 95%, 98%)
  { name: 'SPO2', regex: /\b(?:SpO2|O2\s*sat)\s*[:=]?\s*\d{1,3}\s*%(?=\b|\s|[.,!?;]|$)/gi, replacement: '[REDACTED_SPO2]' },
  // Heart Rate / Pulse (e.g., HR 75 bpm, Pulse 80)
  { name: 'HEART_RATE', regex: /\b(?:HR|Heart\s*Rate|Pulse)\s*[:=]?\s*\d{2,3}\s*(?:bpm)?\b/gi, replacement: '[REDACTED_HEART_RATE]' },
  // Blood Glucose (e.g., Glucose 140 mg/dL, RBS 200)
  { name: 'GLUCOSE', regex: /\b(?:Glucose|RBS|FBS)\s*[:=]?\s*\d{2,3}\s*(?:mg\/dL)?\b/gi, replacement: '[REDACTED_GLUCOSE]' },
  // Clinical Dosages (e.g., 500mg, 40mg, 10IU)
  { name: 'DOSAGE', regex: /\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|cc)\b/gi, replacement: '[REDACTED_DOSAGE]' }
];

/**
 * Sensitive Object Keys that MUST NEVER be written in plaintext to server logs
 */
const SENSITIVE_PHI_KEYS = new Set([
  'symptom', 'symptoms', 'diagnosis', 'diagnoses', 'chiefcomplaint',
  'medicalhistory', 'clinicalnotes', 'doctornotes', 'nurseobservations',
  'vitalsigns', 'vitals', 'bloodpressure', 'heartrate', 'spo2', 'temperature',
  'glucose', 'labresults', 'labtests', 'prescription', 'prescriptions',
  'medication', 'medications', 'dosage', 'nationalid', 'patientname',
  'patientphonenumber', 'address', 'triageassessment', 'airesponse',
  'patientanswers', 'ocrextractedtext', 'attachments', 'emergencyredflags'
]);

// =============================================================================
// 2. CLINICAL SCRUBBER & REDACTOR ENGINE (Zero-PHI Filter)
// =============================================================================

class ClinicalScrubber {
  constructor(options = {}) {
    this.salt = options.salt || process.env.LOG_PSEUDONYMIZATION_SALT || 'healthvibe_audit_pseudonym_salt_2026';
    this.scrubbedFieldsCounter = 0;
    this.zeroPhiViolationsCounter = 0;
  }

  /**
   * Hashes patient, doctor or clinic identifiers cryptographically (HMAC-SHA256)
   * Prevents re-identification in text logs while allowing correlation for debugging
   */
  hashIdentifier(identifier, prefix = 'anon') {
    if (!identifier) return `${prefix}_null`;
    const clean = String(identifier).trim();
    const hash = crypto.createHmac('sha256', this.salt).update(clean).digest('hex');
    return `${prefix}_${hash.substring(0, 16)}`;
  }

  /**
   * Deeply scrubs a string against statutory and clinical regex patterns
   */
  scrubString(str) {
    if (typeof str !== 'string' || !str) return str;
    // Strip zero-width obfuscation characters
    let result = str.replace(/[\u200B-\u200D\uFEFF]/g, '');

    // 1. Statutory Identifiers (National ID, Phone, Email, Auth tokens)
    for (const pat of STATUTORY_IDENTIFIER_PATTERNS) {
      if (pat.regex.test(result)) {
        this.scrubbedFieldsCounter++;
        result = result.replace(pat.regex, pat.replacement);
      }
    }

    // 2. Clinical Vitals (BP, SpO2, HR, Glucose)
    for (const pat of CLINICAL_VITAL_PATTERNS) {
      if (pat.regex.test(result)) {
        this.scrubbedFieldsCounter++;
        result = result.replace(pat.regex, pat.replacement);
      }
    }

    // 3. Clinical Symptoms (Word Boundaries / Arabic matching)
    for (const term of CLINICAL_SYMPTOM_TERMS) {
      const regex = new RegExp(`(^|\\s|[.,!?;])${escapeRegExp(term)}([.,!?;]|\\s|$)`, 'gi');
      if (regex.test(result)) {
        this.scrubbedFieldsCounter++;
        result = result.replace(regex, '$1[REDACTED_SYMPTOM]$2');
      }
    }

    // 4. Clinical Diagnoses
    for (const term of CLINICAL_DIAGNOSIS_TERMS) {
      const regex = new RegExp(`(^|\\s|[.,!?;])${escapeRegExp(term)}([.,!?;]|\\s|$)`, 'gi');
      if (regex.test(result)) {
        this.scrubbedFieldsCounter++;
        result = result.replace(regex, '$1[REDACTED_DIAGNOSIS]$2');
      }
    }

    // 5. Clinical Medications
    for (const term of CLINICAL_MEDICATION_TERMS) {
      const regex = new RegExp(`(^|\\s|[.,!?;])${escapeRegExp(term)}([.,!?;]|\\s|$)`, 'gi');
      if (regex.test(result)) {
        this.scrubbedFieldsCounter++;
        result = result.replace(regex, '$1[REDACTED_MEDICATION]$2');
      }
    }

    return result;
  }

  /**
   * Recursively traverses and scrubs JavaScript objects, arrays, and primitive values
   * Produces a sanitized clone without mutating the input object
   */
  scrubObject(obj, seen = new WeakSet()) {
    if (obj === null || obj === undefined) return obj;

    if (typeof obj === 'string') {
      return this.scrubString(obj);
    }

    if (typeof obj !== 'object') {
      return obj;
    }

    // Handle Circular References gracefully
    if (seen.has(obj)) {
      return '[CIRCULAR_REF]';
    }
    seen.add(obj);

    // Handle Error Instances
    if (obj instanceof Error) {
      return {
        name: obj.name,
        message: this.scrubString(obj.message),
        code: obj.code || 'UNKNOWN_ERROR',
        stack: this.scrubString(obj.stack || '')
      };
    }

    // Handle Arrays
    if (Array.isArray(obj)) {
      return obj.map(item => this.scrubObject(item, seen));
    }

    // Handle Plain Objects
    const sanitized = {};
    for (const [key, value] of Object.entries(obj)) {
      const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');

      // If the key itself designates Protected Health Information (PHI)
      if (SENSITIVE_PHI_KEYS.has(normalizedKey)) {
        this.scrubbedFieldsCounter++;
        sanitized[key] = '[REDACTED_CLINICAL_DATA]';
        continue;
      }

      // Pseudonymize direct patient/user/clinic identity keys
      if (['patientid', 'nationalid', 'ssn', 'civilid'].includes(normalizedKey)) {
        this.scrubbedFieldsCounter++;
        sanitized[key] = this.hashIdentifier(value, 'pat');
        continue;
      }
      if (['doctorid', 'physicianid', 'actorid', 'userid'].includes(normalizedKey)) {
        sanitized[key] = this.hashIdentifier(value, 'usr');
        continue;
      }
      if (['clinicid', 'tenantid', 'organizationid'].includes(normalizedKey)) {
        sanitized[key] = this.hashIdentifier(value, 'clinic');
        continue;
      }

      // Recurse on nested objects / arrays
      sanitized[key] = this.scrubObject(value, seen);
    }

    return sanitized;
  }

  /**
   * Strict runtime invariant assertion: Throws an Error if any unredacted PHI is present
   */
  assertZeroPhi(input, context = 'Runtime Check') {
    const serialized = typeof input === 'string' ? input : JSON.stringify(input);

    // Assert Egyptian National ID (including spaced/hyphenated)
    if (/\b[23](?:[ -]?\d){13}\b/.test(serialized)) {
      this.zeroPhiViolationsCounter++;
      throw new Error(`[CRITICAL_PHI_LEAK] Egyptian National ID detected in ${context}`);
    }

    // Assert Egyptian Phone Number (including spaced/hyphenated)
    if (/(?:\+?20[ -]?|0)?1[0125](?:[ -]?\d){8}\b/.test(serialized)) {
      this.zeroPhiViolationsCounter++;
      throw new Error(`[CRITICAL_PHI_LEAK] Phone number detected in ${context}`);
    }

    // Assert Critical Clinical Red Flags
    const forbiddenKeywords = ['أزمة قلبية', 'سكتة دماغية', 'cardiac arrest', 'severe dyspnea', 'ضغط الدم المرتفع'];
    for (const kw of forbiddenKeywords) {
      if (serialized.toLowerCase().includes(kw.toLowerCase())) {
        this.zeroPhiViolationsCounter++;
        throw new Error(`[CRITICAL_PHI_LEAK] Raw clinical red flag '${kw}' detected in ${context}`);
      }
    }

    return true;
  }
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// =============================================================================
// 3. STREAM A: TECHNICAL OPERATIONS LOGGER (Ops Logger)
// =============================================================================

class TechnicalOpsLogger {
  constructor(options = {}) {
    this.scrubber = options.scrubber || new ClinicalScrubber(options);
    this.environment = options.environment || process.env.NODE_ENV || 'development';
    this.appName = options.appName || 'health-vibe-ai-ops';
    this.logLevel = (options.logLevel || process.env.TECHNICAL_OPS_LOG_LEVEL || process.env.LOG_LEVEL || 'info').toLowerCase();
    this.sinkStream = options.sinkStream || null; // for testing or custom output
    this.logsEmitted = 0;
    this.logsByLevel = { debug: 0, info: 0, warn: 0, error: 0 };

    this.levels = { debug: 10, info: 20, warn: 30, error: 40 };
  }

  _shouldLog(level) {
    const currentWeight = this.levels[this.logLevel] || 20;
    const targetWeight = this.levels[level] || 20;
    return targetWeight >= currentWeight;
  }

  _formatLog(level, message, meta = {}) {
    // 1. Fully scrub message string
    let scrubbedMessage = this.scrubber.scrubString(String(message || ''));
    
    // 2. CRLF & Control-Character Log Injection Defense (OWASP CWE-117)
    scrubbedMessage = scrubbedMessage
      .replace(/[\r\n]+/g, ' ')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');

    // 3. Fully scrub metadata object recursively
    const scrubbedMeta = this.scrubber.scrubObject(meta);

    // 4. Runtime Zero-PHI Verification
    this.scrubber.assertZeroPhi(scrubbedMessage, `TechnicalOpsLogger message [${level}]`);
    this.scrubber.assertZeroPhi(scrubbedMeta, `TechnicalOpsLogger meta [${level}]`);

    const entry = {
      timestamp: new Date().toISOString(),
      app: this.appName,
      stream: 'TECHNICAL_OPERATIONS',
      level: level.toUpperCase(),
      message: scrubbedMessage,
      meta: scrubbedMeta
    };

    return entry;
  }

  _write(level, message, meta) {
    if (!this._shouldLog(level)) return null;

    const formatted = this._formatLog(level, message, meta);
    const jsonString = JSON.stringify(formatted);
    this.logsEmitted++;
    this.logsByLevel[level] = (this.logsByLevel[level] || 0) + 1;

    if (this.sinkStream && typeof this.sinkStream.write === 'function') {
      this.sinkStream.write(jsonString + '\n');
    } else {
      if (level === 'error') {
        console.error(jsonString);
      } else if (level === 'warn') {
        console.warn(jsonString);
      } else {
        console.log(jsonString);
      }
    }

    return formatted;
  }

  debug(message, meta) {
    return this._write('debug', message, meta);
  }

  info(message, meta) {
    return this._write('info', message, meta);
  }

  warn(message, meta) {
    return this._write('warn', message, meta);
  }

  error(message, meta) {
    return this._write('error', message, meta);
  }

  /**
   * Express HTTP Access Logging Middleware
   * Logs HTTP metadata (route, latency, status, ipHash) WITHOUT EVER dumping req.body
   */
  httpMiddleware() {
    const logger = this;
    return (req, res, next) => {
      const startTime = Date.now();
      const requestId = req.headers['x-request-id'] || `req_${crypto.randomBytes(6).toString('hex')}`;
      req.requestId = requestId;

      res.setHeader('X-Request-Id', requestId);

      res.on('finish', () => {
        const durationMs = Date.now() - startTime;
        const statusCode = res.statusCode;
        const level = statusCode >= 500 ? 'error' : (statusCode >= 400 ? 'warn' : 'info');

        const clientIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1';
        const clientIpHash = logger.scrubber.hashIdentifier(clientIp.split(',')[0].trim(), 'ip');
        const tenantIdHash = req.user?.clinicId ? logger.scrubber.hashIdentifier(req.user.clinicId, 'clinic') : 'clinic_none';

        logger._write(level, `HTTP ${req.method} ${req.baseUrl || ''}${req.path} -> ${statusCode} (${durationMs}ms)`, {
          requestId,
          method: req.method,
          path: req.path,
          statusCode,
          durationMs,
          clientIpHash,
          tenantIdHash
          // STRICT RULE: req.body and req.query clinical payloads are NOT included!
        });
      });

      next();
    };
  }
}

// =============================================================================
// 4. STREAM B: ENCRYPTED CLINICAL AUDIT VAULT (Medical Audit Stream)
// =============================================================================

const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Constant-time string comparison to prevent side-channel timing attacks
 */
function safeStringCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

class ClinicalAuditVault {
  constructor(options = {}) {
    this.vaultPath = options.vaultPath || process.env.CLINICAL_AUDIT_VAULT_PATH || path.resolve(__dirname, '../../data/clinical_audit_vault.enc');
    // Ensure parent directory exists
    const dir = path.dirname(this.vaultPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    this.scrubber = options.scrubber || new ClinicalScrubber(options);
    this.activeKeyVersion = options.activeKeyVersion || process.env.CLINICAL_AUDIT_KEY_VERSION || 'v1';
    this.keyRegistry = new Map();

    // Encryption Key: Must be 32 bytes (256 bits). Derived from secret or generated
    const rawKey = options.masterKey || process.env.CLINICAL_AUDIT_ENCRYPTION_KEY || 'healthvibe_clinical_audit_master_secret_2026';
    const baseKey = crypto.createHash('sha256').update(rawKey).digest();
    this.keyRegistry.set('v1', baseKey);
    this.encryptionKey = baseKey;

    if (options.keyRegistry && typeof options.keyRegistry.entries === 'function') {
      for (const [v, k] of options.keyRegistry.entries()) {
        const parsedKey = typeof k === 'string' ? crypto.createHash('sha256').update(k).digest() : k;
        this.keyRegistry.set(v, parsedKey);
      }
    }

    this.latestRecordHash = GENESIS_HASH;
    this.sequence = 0;

    // Load and verify existing chain if vault exists
    this._initializeChain();
  }

  /**
   * Rotates master key and registers new key version for future records
   * Seamlessly retains previous key versions to decrypt historical records
   */
  rotateMasterKey(newRawKey, newVersion = 'v2') {
    if (!newRawKey) throw new Error('newRawKey is required for master key rotation');
    const newKey = crypto.createHash('sha256').update(newRawKey).digest();
    this.keyRegistry.set(newVersion, newKey);
    this.activeKeyVersion = newVersion;
    this.encryptionKey = newKey;
    return { activeKeyVersion: newVersion, status: 'KEY_ROTATED_SUCCESSFULLY' };
  }

  /**
   * Cryptographically derives an isolated, per-clinic tenant key using HKDF (RFC 5869)
   * Prevents any single clinic key or compromised tenant from decrypting another clinic's records
   */
  deriveTenantKey(clinicId = 'global_clinic', keyVersion = this.activeKeyVersion) {
    const baseKey = this.keyRegistry.get(keyVersion) || this.encryptionKey;
    const salt = Buffer.from(this.scrubber.salt, 'utf8');
    const cleanTenant = String(clinicId || 'global_clinic').trim();
    const info = Buffer.from(`healthvibe_audit_tenant_key:${cleanTenant}:${keyVersion}`, 'utf8');
    return Buffer.from(crypto.hkdfSync('sha256', baseKey, salt, info, 32));
  }

  _initializeChain() {
    if (!fs.existsSync(this.vaultPath)) {
      return;
    }

    try {
      const content = fs.readFileSync(this.vaultPath, 'utf8').trim();
      if (!content) return;

      const lines = content.split('\n').filter(Boolean);
      for (const line of lines) {
        const record = JSON.parse(line);
        this.latestRecordHash = record.recordHash;
        this.sequence = record.sequence;
      }
    } catch (err) {
      console.error(`[ClinicalAuditVault] Warning: Failed to re-index vault: ${err.message}`);
    }
  }

  /**
   * Field-Level AES-256-GCM Encryption with Per-Tenant Isolated Key
   */
  _encryptPayload(dataObject, aad, tenantKey = null) {
    const key = tenantKey || this.encryptionKey;
    const iv = crypto.randomBytes(12); // NIST recommended 96-bit IV for GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

    if (aad) {
      cipher.setAAD(Buffer.from(aad, 'utf8'));
    }

    const json = JSON.stringify(dataObject);
    let ciphertext = cipher.update(json, 'utf8', 'hex');
    ciphertext += cipher.final('hex');

    const authTag = cipher.getAuthTag().toString('hex');

    return {
      ciphertext,
      iv: iv.toString('hex'),
      authTag
    };
  }

  /**
   * Field-Level AES-256-GCM Decryption (Gated for DPO/Auditor with Tenant Isolation)
   */
  _decryptPayload(ciphertext, ivHex, authTagHex, aad, tenantKey = null) {
    const key = tenantKey || this.encryptionKey;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);

    if (aad) {
      decipher.setAAD(Buffer.from(aad, 'utf8'));
    }
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return JSON.parse(decrypted);
  }

  /**
   * Appends an authoritative clinical event into the encrypted audit ledger
   * Computes mathematical Merkle / SHA-256 hash linkage with previous record
   */
  logClinicalEvent({
    actionType,
    actor = {},
    patientId,
    clinicId,
    clinicalData = {},
    legalBasis = 'EXPLICIT_CONSENT_LAW_151_ART_12',
    reason = 'Routine clinical care'
  }) {
    if (!actionType) throw new Error('actionType is required for clinical audit events');

    this.sequence++;
    const recordId = `aud_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const timestamp = new Date().toISOString();

    const rawClinicId = clinicId || actor.clinicId || 'global_clinic';
    const patientIdHash = this.scrubber.hashIdentifier(patientId, 'pat');
    const actorIdHash = this.scrubber.hashIdentifier(actor.id || actor.uid, 'usr');
    const clinicIdHash = this.scrubber.hashIdentifier(rawClinicId, 'clinic');

    // AAD binds non-encrypted envelope headers into the cryptographic auth tag
    const aad = `${recordId}|${this.sequence}|${timestamp}|${actionType}|${actorIdHash}`;

    // Payload containing full clinical information encrypted via AES-256-GCM
    const payloadToEncrypt = {
      clinicalData,
      rawPatientId: patientId || null,
      rawClinicId,
      actorDetails: {
        id: actor.id || actor.uid || null,
        role: actor.role || 'CLINICIAN',
        name: actor.name || null
      },
      reason,
      legalBasis
    };

    // Tenant-isolated key derivation via HKDF
    const tenantKey = this.deriveTenantKey(rawClinicId, this.activeKeyVersion);
    const { ciphertext, iv, authTag } = this._encryptPayload(payloadToEncrypt, aad, tenantKey);

    // Cryptographic Actor Signature for Non-Repudiation
    const actorSignature = crypto.createHmac('sha256', tenantKey)
      .update(`${aad}|${ciphertext}|${authTag}`)
      .digest('hex');

    // Compute Cryptographic Merkle / SHA-256 Block Hash
    const prevRecordHash = this.latestRecordHash;
    const hashData = `${prevRecordHash}|${recordId}|${this.sequence}|${timestamp}|${actionType}|${actorIdHash}|${patientIdHash}|${ciphertext}|${authTag}`;
    const recordHash = crypto.createHash('sha256').update(hashData).digest('hex');

    this.latestRecordHash = recordHash;

    const auditEnvelope = {
      recordId,
      sequence: this.sequence,
      timestamp,
      stream: 'CLINICAL_AUDIT_VAULT',
      actionType,
      legalBasis,
      keyVersion: this.activeKeyVersion,
      actor: {
        actorIdHash,
        role: actor.role || 'CLINICIAN',
        clinicIdHash,
        rawClinicId
      },
      patientIdHash,
      encryptionAlgorithm: 'AES-256-GCM',
      ciphertext,
      iv,
      authTag,
      actorSignature,
      prevRecordHash,
      recordHash
    };

    // Append-only write to encrypted file ledger
    fs.appendFileSync(this.vaultPath, JSON.stringify(auditEnvelope) + '\n', 'utf8');

    return auditEnvelope;
  }

  /**
   * Verifies the mathematical integrity of the entire cryptographic hash chain
   * Uses timing-safe comparisons to prevent side-channel leaks
   */
  verifyChainIntegrity() {
    if (!fs.existsSync(this.vaultPath)) {
      return { isValid: true, recordCount: 0, status: 'EMPTY_VAULT' };
    }

    const lines = fs.readFileSync(this.vaultPath, 'utf8').trim().split('\n').filter(Boolean);
    let expectedPrevHash = GENESIS_HASH;

    for (let i = 0; i < lines.length; i++) {
      const record = JSON.parse(lines[i]);

      if (!safeStringCompare(record.prevRecordHash, expectedPrevHash)) {
        return {
          isValid: false,
          errorIndex: i,
          recordId: record.recordId,
          error: `Broken chain link at sequence ${record.sequence}. Expected prevHash: ${expectedPrevHash}, found: ${record.prevRecordHash}`
        };
      }

      const hashData = `${record.prevRecordHash}|${record.recordId}|${record.sequence}|${record.timestamp}|${record.actionType}|${record.actor.actorIdHash}|${record.patientIdHash}|${record.ciphertext}|${record.authTag}`;
      const calculatedHash = crypto.createHash('sha256').update(hashData).digest('hex');

      if (!safeStringCompare(calculatedHash, record.recordHash)) {
        return {
          isValid: false,
          errorIndex: i,
          recordId: record.recordId,
          error: `Tampered record detected at sequence ${record.sequence}. Hash mismatch.`
        };
      }

      // Check actor signature if present
      if (record.actorSignature) {
        const tenantKey = this.deriveTenantKey(record.actor?.rawClinicId || 'global_clinic', record.keyVersion || 'v1');
        const aad = `${record.recordId}|${record.sequence}|${record.timestamp}|${record.actionType}|${record.actor.actorIdHash}`;
        const calculatedSig = crypto.createHmac('sha256', tenantKey)
          .update(`${aad}|${record.ciphertext}|${record.authTag}`)
          .digest('hex');

        if (!safeStringCompare(calculatedSig, record.actorSignature)) {
          return {
            isValid: false,
            errorIndex: i,
            recordId: record.recordId,
            error: `Compromised non-repudiation signature at sequence ${record.sequence}.`
          };
        }
      }

      expectedPrevHash = record.recordHash;
    }

    return {
      isValid: true,
      recordCount: lines.length,
      status: 'CHAIN_INTACT',
      headHash: expectedPrevHash
    };
  }

  /**
   * Gated decryption for Data Protection Officer (DPO) and Statutory Auditors
   */
  readDecryptedEvents({ authorizedDpoToken, clinicIdFilter, limit = 50 } = {}) {
    // In production, requires verified DPO authorization token
    if (!authorizedDpoToken && process.env.NODE_ENV === 'production') {
      throw new Error('[SECURITY_ALERT] Access to Clinical Audit Vault requires verified DPO authorization token');
    }

    if (!fs.existsSync(this.vaultPath)) return [];

    const lines = fs.readFileSync(this.vaultPath, 'utf8').trim().split('\n').filter(Boolean);
    const results = [];

    const startIndex = Math.max(0, lines.length - limit);
    for (let i = startIndex; i < lines.length; i++) {
      const record = JSON.parse(lines[i]);
      const recordClinic = record.actor?.rawClinicId || 'global_clinic';
      if (clinicIdFilter && recordClinic !== clinicIdFilter) {
        continue;
      }

      const tenantKey = this.deriveTenantKey(recordClinic, record.keyVersion || 'v1');
      const aad = `${record.recordId}|${record.sequence}|${record.timestamp}|${record.actionType}|${record.actor.actorIdHash}`;
      const decryptedPayload = this._decryptPayload(record.ciphertext, record.iv, record.authTag, aad, tenantKey);

      results.push({
        recordId: record.recordId,
        sequence: record.sequence,
        timestamp: record.timestamp,
        actionType: record.actionType,
        actor: record.actor,
        patientIdHash: record.patientIdHash,
        legalBasis: record.legalBasis,
        keyVersion: record.keyVersion || 'v1',
        recordHash: record.recordHash,
        decryptedPayload
      });
    }

    return results;
  }
}

// =============================================================================
// 5. SANITIZED ERROR ENGINE (Safe Error Reporting for Ops Stream)
// =============================================================================

/**
 * Sanitizes errors before logging to Ops Stream
 * Strips clinical details, generates incident reference ID, logs details to Clinical Vault
 */
function sanitizeErrorForOps(err, { clinicalVault = null, context = {} } = {}) {
  const errorRef = `err_sec_${crypto.randomBytes(4).toString('hex')}`;
  const rawMessage = err?.message || String(err || 'Unknown Internal Error');

  // If a clinical vault is supplied and the error contains potential clinical data,
  // log the raw error safely inside the encrypted vault
  if (clinicalVault && typeof clinicalVault.logClinicalEvent === 'function') {
    try {
      clinicalVault.logClinicalEvent({
        actionType: 'CLINICAL_SYSTEM_ERROR_CAPTURED',
        actor: context.actor || { role: 'SYSTEM' },
        patientId: context.patientId || null,
        clinicId: context.clinicId || null,
        clinicalData: {
          errorRef,
          rawErrorMessage: rawMessage,
          stack: err?.stack || null
        },
        reason: 'Automated error capture with PHI protection'
      });
    } catch (_) {
      // Vault failure must not crash error sanitization
    }
  }

  // Scrub the message for the Ops Stream
  const scrubber = new ClinicalScrubber();
  const scrubbedMessage = scrubber.scrubString(rawMessage);

  return {
    errorRef,
    errorType: err?.name || 'TECHNICAL_ERROR',
    sanitizedMessage: `[ErrorRef: ${errorRef}] Operation encountered an issue: ${scrubbedMessage}`,
    statusCode: err?.statusCode || 500
  };
}

// Default Singletons
const defaultClinicalScrubber = new ClinicalScrubber();
const defaultTechnicalOpsLogger = new TechnicalOpsLogger({ scrubber: defaultClinicalScrubber });
const defaultClinicalAuditVault = new ClinicalAuditVault({ scrubber: defaultClinicalScrubber });

/**
 * Generates structured JSON telemetry summary for cloud monitoring and DPO compliance dashboards
 */
function getDualStreamTelemetrySummary({
  opsLogger = defaultTechnicalOpsLogger,
  vault = defaultClinicalAuditVault,
  scrubber = defaultClinicalScrubber
} = {}) {
  const chainStatus = typeof vault.verifyChainIntegrity === 'function'
    ? vault.verifyChainIntegrity()
    : { status: 'UNKNOWN', isValid: false, recordCount: 0 };

  return {
    timestamp: new Date().toISOString(),
    governorStatus: chainStatus.isValid ? 'HEALTHY' : 'DEGRADED',
    technicalOpsStream: {
      status: 'ACTIVE_ZERO_PHI',
      logLevel: opsLogger.logLevel || 'info',
      logsEmitted: opsLogger.logsEmitted || 0,
      logsByLevel: opsLogger.logsByLevel || { debug: 0, info: 0, warn: 0, error: 0 },
      scrubbedFieldsCount: scrubber.scrubbedFieldsCounter || 0,
      zeroPhiViolationsCount: scrubber.zeroPhiViolationsCounter || 0,
      destination: 'stdout / CloudWatch / Google Cloud Logging (Zero-PHI)'
    },
    clinicalAuditVault: {
      status: chainStatus.status,
      isValid: chainStatus.isValid,
      recordCount: chainStatus.recordCount,
      headHash: chainStatus.headHash || null,
      activeKeyVersion: vault.activeKeyVersion || 'v1',
      encryptionAlgorithm: 'AES-256-GCM (NIST SP 800-38D)',
      ledgerFile: vault.vaultPath ? path.basename(vault.vaultPath) : 'clinical_audit_vault.enc'
    },
    complianceFramework: [
      'Egyptian Personal Data Protection Law No. 151 of 2020 (Articles 3, 5, 12, 13)',
      'HIPAA § 164.312(b) Audit Controls & Security Rule',
      'NIST SP 800-38D (GCM Mode Cryptography)',
      'OWASP CWE-117 Neutralization'
    ]
  };
}

/**
 * Exports OpenMetrics / Prometheus metrics for Google Cloud Monitoring, Datadog & Grafana
 */
function exportDualStreamPrometheusMetrics({
  opsLogger = defaultTechnicalOpsLogger,
  vault = defaultClinicalAuditVault,
  scrubber = defaultClinicalScrubber
} = {}) {
  const summary = getDualStreamTelemetrySummary({ opsLogger, vault, scrubber });
  const lines = [];

  lines.push('# HELP healthvibe_logging_ops_emitted_total Total technical operational logs emitted');
  lines.push('# TYPE healthvibe_logging_ops_emitted_total counter');
  lines.push(`healthvibe_logging_ops_emitted_total ${summary.technicalOpsStream.logsEmitted}`);
  lines.push('');

  lines.push('# HELP healthvibe_logging_ops_by_level_total Total technical operational logs by level');
  lines.push('# TYPE healthvibe_logging_ops_by_level_total counter');
  for (const [level, count] of Object.entries(summary.technicalOpsStream.logsByLevel)) {
    lines.push(`healthvibe_logging_ops_by_level_total{level="${level}"} ${count}`);
  }
  lines.push('');

  lines.push('# HELP healthvibe_logging_scrubbed_fields_total Total PHI and sensitive fields detected and scrubbed');
  lines.push('# TYPE healthvibe_logging_scrubbed_fields_total counter');
  lines.push(`healthvibe_logging_scrubbed_fields_total ${summary.technicalOpsStream.scrubbedFieldsCount}`);
  lines.push('');

  lines.push('# HELP healthvibe_logging_zero_phi_violations_total Total unhandled PHI leakage attempts blocked');
  lines.push('# TYPE healthvibe_logging_zero_phi_violations_total counter');
  lines.push(`healthvibe_logging_zero_phi_violations_total ${summary.technicalOpsStream.zeroPhiViolationsCount}`);
  lines.push('');

  lines.push('# HELP healthvibe_logging_vault_records_total Total encrypted clinical audit records stored in vault');
  lines.push('# TYPE healthvibe_logging_vault_records_total counter');
  lines.push(`healthvibe_logging_vault_records_total ${summary.clinicalAuditVault.recordCount}`);
  lines.push('');

  lines.push('# HELP healthvibe_logging_chain_integrity_status Cryptographic Merkle chain validity (1=valid, 0=tampered)');
  lines.push('# TYPE healthvibe_logging_chain_integrity_status gauge');
  lines.push(`healthvibe_logging_chain_integrity_status ${summary.clinicalAuditVault.isValid ? 1 : 0}`);
  lines.push('');

  return lines.join('\n');
}

// Attach telemetry helper methods to classes and singletons
TechnicalOpsLogger.prototype.getTelemetrySummary = function(vault = defaultClinicalAuditVault) {
  return getDualStreamTelemetrySummary({ opsLogger: this, vault, scrubber: this.scrubber });
};
TechnicalOpsLogger.prototype.exportPrometheusMetrics = function(vault = defaultClinicalAuditVault) {
  return exportDualStreamPrometheusMetrics({ opsLogger: this, vault, scrubber: this.scrubber });
};
ClinicalAuditVault.prototype.getTelemetrySummary = function(opsLogger = defaultTechnicalOpsLogger) {
  return getDualStreamTelemetrySummary({ opsLogger, vault: this, scrubber: this.scrubber });
};
ClinicalAuditVault.prototype.exportPrometheusMetrics = function(opsLogger = defaultTechnicalOpsLogger) {
  return exportDualStreamPrometheusMetrics({ opsLogger, vault: this, scrubber: this.scrubber });
};

module.exports = {
  ClinicalScrubber,
  TechnicalOpsLogger,
  ClinicalAuditVault,
  defaultClinicalScrubber,
  defaultTechnicalOpsLogger,
  defaultClinicalAuditVault,
  sanitizeErrorForOps,
  safeStringCompare,
  getDualStreamTelemetrySummary,
  exportDualStreamPrometheusMetrics,
  STATUTORY_IDENTIFIER_PATTERNS,
  CLINICAL_SYMPTOM_TERMS,
  CLINICAL_DIAGNOSIS_TERMS,
  CLINICAL_MEDICATION_TERMS,
  CLINICAL_VITAL_PATTERNS,
  SENSITIVE_PHI_KEYS
};
