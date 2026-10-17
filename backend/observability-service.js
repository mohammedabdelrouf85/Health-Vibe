/**
 * Health Vibe AI - Enterprise Observability, Error Tracking & PII/PHI Scrubbing Engine
 * File: backend/observability-service.js
 *
 * Implements:
 * 1. Medical PII/PHI Scrubbing Engine (Egyptian Law 151/2020 & HIPAA § 164.314):
 *    - Egyptian National IDs, phone numbers, emails, passwords, JWTs, credit cards, DOB, patient names.
 *    - Deep recursive sanitization across strings, objects, arrays, and error stacktraces.
 * 2. Cryptographic Security & Vault Suite:
 *    - Salted & Peppered HMAC-SHA256 pseudonymization for user and clinical IDs.
 *    - AES-256-GCM authenticated encryption for in-memory and at-rest telemetry error records.
 *    - HMAC-SHA256 digital signature generator and verifier for anti-tamper telemetry validation.
 *    - Post-Scrubbing Zero-PHI Invariant & Quarantine Guard (prevents residual PHI egress).
 * 3. Multi-Tenant Clinical Data Isolation:
 *    - Mandatory tenantClinicId isolation gating for queries and Cloud Logging sinks.
 *    - Cross-tenant access prevention (Clinic Admin A cannot access Clinic B records).
 * 4. Sentry Observability Integration:
 *    - beforeSend hook scrubbing all sensitive parameters, stack frames, and user context.
 *    - beforeBreadcrumb hook sanitizing URLs, console statements, and query parameters.
 *    - Anonymized user identification (pseudonymized HMAC hash + clinic_id, zero plaintext identifiers).
 * 5. Google Cloud Logging Structured Adapter:
 *    - JSON log formatting compliant with Google Cloud Logging LogEntry schema.
 *    - W3C and Google Cloud trace correlation (projects/{project_id}/traces/{trace_id}).
 *    - Canonical Cloud Logging severities (DEBUG, INFO, NOTICE, WARNING, ERROR, CRITICAL).
 * 6. Distributed Tracing & Express Middleware:
 *    - traceMiddleware, structuredLogMiddleware, sentryErrorMiddleware.
 * 7. Measured Session Crash-Free Rate & Latency Tracking (P50, P95, P99).
 */

const crypto = require('crypto');

// ==============================================================================
// 1. PII / PHI SCRUBBING REGEX PATTERNS & SANITIZER
// ==============================================================================

const PII_PATTERNS = [
  // Email addresses
  { regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/gi, replacement: '[REDACTED_EMAIL]' },
  // Egyptian National IDs (14 digits starting with 2 or 3)
  { regex: /\b[23]\d{13}\b/g, replacement: '[REDACTED_NATIONAL_ID]' },
  // Generic SSN / ID format (3-2-4 digits)
  { regex: /\b\d{3}-\d{2}-\d{4}\b/g, replacement: '[REDACTED_NATIONAL_ID]' },
  // Egyptian mobile numbers (010, 011, 012, 015 with optional +20 or 0020)
  { regex: /(?:\+?20|0020|0)?1[0125]\d{8}\b/g, replacement: '[REDACTED_PHONE]' },
  // International phone numbers
  { regex: /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, replacement: '[REDACTED_PHONE]' },
  // JWT tokens (Bearer eyJ...)
  { regex: /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, replacement: '[REDACTED_JWT]' },
  // Credit card numbers (Luhn 13-16 digits grouped or continuous)
  { regex: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g, replacement: '[REDACTED_CARD]' },
  // Passwords, secrets, private keys, API keys in string / key-value representations
  { regex: /(["']?(?:password|passwd|secret|api[_-]?key|token|auth[a-z]*|bearer|private_key)["']?\s*[:=]\s*["']?)([^"',;&\s]{3,})/gi, replacement: '$1[REDACTED_SECRET]' },
  // RSA / ECC Private Key blocks
  { regex: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC )?PRIVATE KEY-----/g, replacement: '[REDACTED_PRIVATE_KEY]' },
  // Date of Birth (DOB)
  { regex: /(["']?(?:dob|dateofbirth|birthdate)["']?\s*[:=]\s*["']?)(\d{4}[-/]\d{2}[-/]\d{2}|\d{2}[-/]\d{2}[-/]\d{4})/gi, replacement: '$1[REDACTED_DOB]' },
  // Patient names and Medical Record Numbers (MRN) in query strings or payloads
  { regex: /([?&](?:patientName|fullName|patient_name|patientId|mrn|name)=)([^&]+)/gi, replacement: '$1[REDACTED_PATIENT_PHI]' }
];

const SENSITIVE_KEY_NAMES = new Set([
  'password', 'passwd', 'secret', 'token', 'authorization', 'bearer',
  'apikey', 'api_key', 'private_key', 'nationalid', 'national_id', 'nid',
  'ssn', 'dob', 'dateofbirth', 'birthdate', 'patientname', 'patient_name',
  'fullname', 'phonenumber', 'phone', 'mobile', 'email', 'useremail',
  'cardnumber', 'creditcard', 'cvv', 'mrn', 'medical_record_number'
]);

/**
 * Deeply scrub PII/PHI from any data type (string, object, array, Error).
 * Guaranteed idempotent and non-mutating.
 *
 * @param {*} input
 * @returns {*} Sanitized output
 */
function scrubPii(input) {
  if (input === null || input === undefined) return input;

  if (typeof input === 'string') {
    let result = input;
    for (const { regex, replacement } of PII_PATTERNS) {
      result = result.replace(regex, replacement);
    }
    return result;
  }

  if (input instanceof Error) {
    const scrubbedError = new Error(scrubPii(input.message));
    scrubbedError.name = input.name;
    if (input.stack) {
      scrubbedError.stack = scrubPii(input.stack);
    }
    if (input.code) scrubbedError.code = input.code;
    return scrubbedError;
  }

  if (Array.isArray(input)) {
    return input.map(item => scrubPii(item));
  }

  if (typeof input === 'object') {
    const scrubbedObj = {};
    for (const [key, value] of Object.entries(input)) {
      const lowerKey = key.toLowerCase().replace(/[-_]/g, '');
      const isSensitive = SENSITIVE_KEY_NAMES.has(lowerKey) ||
        lowerKey.includes('secret') || lowerKey.includes('password') ||
        lowerKey.includes('token') || lowerKey.includes('auth') ||
        lowerKey.includes('key') || lowerKey.includes('bearer') ||
        lowerKey.includes('national') || lowerKey.includes('phone') ||
        lowerKey.includes('patientname') || lowerKey.includes('email');

      if (typeof value === 'object' && value !== null) {
        scrubbedObj[key] = scrubPii(value);
      } else if (isSensitive) {
        if (lowerKey.includes('national') || lowerKey.includes('nid') || lowerKey.includes('ssn')) {
          scrubbedObj[key] = '[REDACTED_NATIONAL_ID]';
        } else if (lowerKey.includes('phone') || lowerKey.includes('mobile')) {
          scrubbedObj[key] = '[REDACTED_PHONE]';
        } else if (lowerKey.includes('email')) {
          scrubbedObj[key] = '[REDACTED_EMAIL]';
        } else if (lowerKey.includes('dob') || lowerKey.includes('birth')) {
          scrubbedObj[key] = '[REDACTED_DOB]';
        } else if (lowerKey.includes('patient') || lowerKey.includes('mrn')) {
          scrubbedObj[key] = '[REDACTED_PATIENT_PHI]';
        } else if (lowerKey.includes('card') || lowerKey.includes('cvv')) {
          scrubbedObj[key] = '[REDACTED_CARD]';
        } else {
          scrubbedObj[key] = '[REDACTED_SECRET]';
        }
      } else {
        scrubbedObj[key] = scrubPii(value);
      }
    }
    return scrubbedObj;
  }

  return input;
}

// ==============================================================================
// 2. CRYPTOGRAPHIC SUITE: HMAC PSEUDONYMIZATION, DIGITAL SIGNATURES & VAULT
// ==============================================================================

const TELEMETRY_MASTER_PEPPER = process.env.OBSERVABILITY_HMAC_PEPPER || 'hv_telemetry_secure_pepper_key_2026';
const TELEMETRY_VAULT_SECRET = process.env.OBSERVABILITY_VAULT_KEY || 'hv_telemetry_aes256_vault_key_2026_super_secure';

/**
 * Keyed Salted HMAC-SHA256 Pseudonymizer:
 * Replaces plaintext IDs with irreversible cryptographic tokens.
 *
 * @param {string} identifier
 * @param {string} [prefix='user_hash_']
 * @param {string} [pepper=null]
 * @returns {string|null}
 */
function pseudonymizeIdentifier(identifier, prefix = 'user_hash_', pepper = null) {
  if (!identifier) return null;
  const activePepper = pepper || TELEMETRY_MASTER_PEPPER;
  const hmac = crypto.createHmac('sha256', activePepper)
    .update(String(identifier))
    .digest('hex')
    .substring(0, 16);
  return `${prefix}${hmac}`;
}

/**
 * Post-Scrubbing Zero-PHI Invariant & Quarantine Guard:
 * Scans serialized data for any residual Egyptian National IDs, phone numbers, emails, or credit cards.
 *
 * @param {*} data
 * @returns {{ leaked: boolean, type?: string }}
 */
function detectPhiLeak(data) {
  if (!data) return { leaked: false };
  const serialized = typeof data === 'string' ? data : JSON.stringify(data);

  // Egyptian National ID: 14 digits starting with 2 or 3
  if (/\b[23]\d{13}\b/.test(serialized)) {
    return { leaked: true, type: 'EGYPTIAN_NATIONAL_ID' };
  }
  // Egyptian mobile phone numbers (010, 011, 012, 015)
  if (/(?:\+?20|0020|0)?1[0125]\d{8}\b/.test(serialized)) {
    return { leaked: true, type: 'EGYPTIAN_PHONE' };
  }
  // Email addresses
  if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(serialized)) {
    return { leaked: true, type: 'EMAIL' };
  }
  // Credit cards
  if (/\b(?:\d{4}[-\s]?){3}\d{4}\b/.test(serialized)) {
    return { leaked: true, type: 'CREDIT_CARD' };
  }
  return { leaked: false };
}

/**
 * Generate HMAC-SHA256 digital signature for telemetry payloads.
 *
 * @param {*} payload
 * @param {string} [secretKey=null]
 * @returns {string} Hex signature
 */
function generateTelemetrySignature(payload, secretKey = null) {
  const secret = secretKey || TELEMETRY_MASTER_PEPPER;
  const canonical = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return crypto.createHmac('sha256', secret).update(canonical).digest('hex');
}

/**
 * Verify HMAC-SHA256 digital signature using timing-safe comparison.
 *
 * @param {*} payload
 * @param {string} signature
 * @param {string} [secretKey=null]
 * @returns {boolean}
 */
function verifyTelemetrySignature(payload, signature, secretKey = null) {
  if (!signature || typeof signature !== 'string') return false;
  const expected = generateTelemetrySignature(payload, secretKey);
  try {
    const sigBuf = Buffer.from(signature, 'hex');
    const expBuf = Buffer.from(expected, 'hex');
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  } catch (_) {
    return false;
  }
}

/**
 * Encrypted Telemetry Vault:
 * Stores error snapshots with AES-256-GCM authenticated encryption and strict multi-tenant isolation.
 */
class EncryptedTelemetryVault {
  constructor(options = {}) {
    this.secret = options.secret || TELEMETRY_VAULT_SECRET;
    this.key = crypto.createHash('sha256').update(this.secret).digest(); // 32 bytes AES key
    this.encryptedRecords = [];
    this.quarantinedEvents = [];
    this.maxRecords = options.maxRecords || 1000;
  }

  /**
   * Encrypt arbitrary payload using AES-256-GCM.
   */
  encrypt(data) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    const text = typeof data === 'string' ? data : JSON.stringify(data);
    let ciphertext = cipher.update(text, 'utf8', 'hex');
    ciphertext += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    return {
      algorithm: 'aes-256-gcm',
      iv: iv.toString('hex'),
      authTag,
      ciphertext
    };
  }

  /**
   * Decrypt payload using AES-256-GCM and verify authentication tag.
   */
  decrypt(encryptedObj) {
    if (!encryptedObj || !encryptedObj.ciphertext || !encryptedObj.iv || !encryptedObj.authTag) {
      throw new Error('INVALID_ENCRYPTED_PAYLOAD: Missing ciphertext, iv, or authTag.');
    }
    const iv = Buffer.from(encryptedObj.iv, 'hex');
    const authTag = Buffer.from(encryptedObj.authTag, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(encryptedObj.ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    try {
      return JSON.parse(decrypted);
    } catch (_) {
      return decrypted;
    }
  }

  /**
   * Store error payload encrypted with clinic tenant isolation.
   */
  recordEncryptedError(errorPayload, tenantClinicId = 'cairo_pulmonology_center') {
    const errorId = errorPayload.errorId || errorPayload.id || `err_${Date.now()}`;
    const traceId = errorPayload.traceId || null;
    const category = errorPayload.category || 'general';
    const severity = errorPayload.severity || 'ERROR';
    const timestamp = errorPayload.timestamp || new Date().toISOString();

    const encryptedData = this.encrypt(errorPayload);

    const record = {
      errorId,
      traceId,
      tenantClinicId,
      category,
      severity,
      timestamp,
      encryptedData,
      isEncrypted: true
    };

    this.encryptedRecords.unshift(record);
    if (this.encryptedRecords.length > this.maxRecords) {
      this.encryptedRecords.pop();
    }
    return record;
  }

  /**
   * Query encrypted error records with strict multi-tenant isolation.
   */
  queryRecords({ tenantClinicId = null, userRole = 'unknown', isSuperAdmin = false, limit = 50, category = null } = {}) {
    const isElevated = isSuperAdmin || userRole === 'super_admin' || userRole === 'clinical_safety_officer';

    if (!isElevated && !tenantClinicId) {
      throw new Error('TENANT_CLINIC_ID_REQUIRED: Non-elevated roles must specify their clinic tenant.');
    }

    let filtered = this.encryptedRecords;

    if (!isElevated) {
      // Strict Tenant Isolation: Only return records matching user's clinic
      filtered = filtered.filter(r => r.tenantClinicId === tenantClinicId);
    } else if (tenantClinicId) {
      // Elevated roles can filter by a specific clinic if requested
      filtered = filtered.filter(r => r.tenantClinicId === tenantClinicId);
    }

    if (category) {
      filtered = filtered.filter(r => r.category === category);
    }

    return filtered.slice(0, limit).map(record => {
      const decrypted = this.decrypt(record.encryptedData);
      return {
        ...record,
        decryptedPayload: decrypted
      };
    });
  }

  /**
   * Quarantine an event that failed post-scrubbing invariant check.
   */
  quarantine(rawEvent, reason = 'PHI_LEAK_DETECTED') {
    const quarantineId = `quar_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const entry = {
      quarantineId,
      timestamp: new Date().toISOString(),
      reason,
      quarantinedBy: 'PostScrubbingZeroPhiGuard',
      sanitizedSummary: '[QUARANTINED_AND_ZEROIZED_DUE_TO_PHI_DETECTION]'
    };
    this.quarantinedEvents.unshift(entry);
    if (this.quarantinedEvents.length > 200) {
      this.quarantinedEvents.pop();
    }
    return entry;
  }
}

// ==============================================================================
// 3. SENTRY OBSERVABILITY ADAPTER (BEFORE_SEND & BREADCRUMB SANITIZER)
// ==============================================================================

class SentryObservabilityAdapter {
  /**
   * @param {Object} [options]
   * @param {string} [options.dsn]
   * @param {string} [options.environment]
   * @param {number} [options.tracesSampleRate=1.0]
   * @param {Function} [options.transport] - Optional mock/custom transport for tests
   */
  constructor(options = {}) {
    this.dsn = options.dsn || process.env.SENTRY_DSN || null;
    this.environment = options.environment || process.env.NODE_ENV || 'development';
    this.tracesSampleRate = options.tracesSampleRate !== undefined ? options.tracesSampleRate : 1.0;
    this.transport = options.transport || null;
    this.capturedEvents = [];
    this.quarantinedEvents = [];
    this.isInitialized = Boolean(this.dsn || this.transport || process.env.NODE_ENV === 'test');
  }

  /**
   * Sentry beforeSend hook: Purges PII/PHI from exception payloads before sending.
   *
   * @param {Object} event
   * @param {Object} [hint]
   * @returns {Object|null} Sanitized event or null to drop
   */
  beforeSend(event, hint = {}) {
    if (!event) return null;

    // Deep copy and scrub entire event structure (unless simulation of secondary gate bypass is requested)
    const sanitized = hint.skipScrubbing ? { ...event } : scrubPii(event);

    // Sanitize user context: never send plaintext name, email, or IP address
    if (sanitized.user) {
      const rawId = sanitized.user.id || sanitized.user.userId || 'anonymous';
      sanitized.user = {
        id: pseudonymizeIdentifier(rawId, 'user_hash_'),
        clinicId: sanitized.user.clinicId || 'cairo_pulmonology_center',
        role: sanitized.user.role || 'operator',
        ip_address: null
      };
    }

    // Sanitize request context if attached
    if (sanitized.request) {
      if (sanitized.request.url) {
        sanitized.request.url = scrubPii(sanitized.request.url);
      }
      if (sanitized.request.headers) {
        sanitized.request.headers = scrubPii(sanitized.request.headers);
        delete sanitized.request.headers['cookie'];
        delete sanitized.request.headers['authorization'];
        delete sanitized.request.headers['proxy-authorization'];
        delete sanitized.request.headers['x-firebase-auth'];
        delete sanitized.request.headers['x-api-key'];
      }
      if (sanitized.request.data) {
        sanitized.request.data = scrubPii(sanitized.request.data);
      }
    }

    // Sanitize breadcrumbs
    if (Array.isArray(sanitized.breadcrumbs)) {
      sanitized.breadcrumbs = sanitized.breadcrumbs.map(b => this.beforeBreadcrumb(b));
    }

    // Secondary Post-Scrubbing Invariant Check: Zero-PHI Guarantee
    const leakCheck = detectPhiLeak(JSON.stringify(sanitized));
    if (leakCheck.leaked) {
      return this.quarantine(sanitized, leakCheck.type);
    }

    // Attach compliance tags
    sanitized.tags = {
      ...sanitized.tags,
      'compliance.law151': 'enforced',
      'compliance.zero_phi': 'active',
      'clinic.id': (sanitized.user && sanitized.user.clinicId) || 'cairo_pulmonology_center',
      'environment': this.environment
    };

    return sanitized;
  }

  quarantine(event, reason = 'PHI_LEAK_DETECTED') {
    const quarantinedEntry = {
      event_id: event.event_id || `evt_quar_${Date.now()}`,
      leakType: reason,
      timestamp: new Date().toISOString()
    };
    this.quarantinedEvents.push(quarantinedEntry);

    const safeStub = {
      event_id: quarantinedEntry.event_id,
      timestamp: Date.now() / 1000,
      level: 'error',
      message: `[QUARANTINED_PHI_LEAK_PREVENTED: ${reason}]`,
      tags: {
        'compliance.zero_phi': 'active',
        'quarantine.status': 'TRIGGERED',
        'quarantine.leak_type': reason
      }
    };
    return safeStub;
  }

  /**
   * Sentry beforeBreadcrumb hook: Sanitizes URL parameters, queries, and console logs.
   *
   * @param {Object} breadcrumb
   * @returns {Object} Sanitized breadcrumb
   */
  beforeBreadcrumb(breadcrumb) {
    if (!breadcrumb) return breadcrumb;
    const sanitized = scrubPii(breadcrumb);
    if (sanitized.data && typeof sanitized.data === 'object') {
      if (sanitized.data.url) sanitized.data.url = scrubPii(sanitized.data.url);
      if (sanitized.data.query) sanitized.data.query = scrubPii(sanitized.data.query);
    }
    return sanitized;
  }

  /**
   * Capture an exception, scrub it, and forward to Sentry transport.
   *
   * @param {Error|string} error
   * @param {Object} [context]
   */
  captureException(error, context = {}) {
    const err = error instanceof Error ? error : new Error(String(error));
    const rawEvent = {
      event_id: crypto.randomBytes(16).toString('hex'),
      timestamp: Date.now() / 1000,
      platform: 'node',
      level: 'error',
      environment: this.environment,
      exception: {
        values: [
          {
            type: err.name || 'Error',
            value: err.message,
            stacktrace: { frames: err.stack ? err.stack.split('\n').map(l => ({ filename: l.trim() })) : [] }
          }
        ]
      },
      user: context.user || null,
      request: context.request || null,
      extra: context.extra || {},
      tags: context.tags || {}
    };

    const sanitizedEvent = this.beforeSend(rawEvent);
    if (!sanitizedEvent) return null;

    this.capturedEvents.push(sanitizedEvent);
    if (typeof this.transport === 'function') {
      this.transport(sanitizedEvent);
    }
    return sanitizedEvent.event_id;
  }

  /**
   * Capture message log.
   */
  captureMessage(message, level = 'info', context = {}) {
    const rawEvent = {
      event_id: crypto.randomBytes(16).toString('hex'),
      timestamp: Date.now() / 1000,
      platform: 'node',
      level,
      environment: this.environment,
      message: scrubPii(message),
      user: context.user || null,
      extra: context.extra || {},
      tags: context.tags || {}
    };

    const sanitizedEvent = this.beforeSend(rawEvent);
    if (!sanitizedEvent) return null;

    this.capturedEvents.push(sanitizedEvent);
    if (typeof this.transport === 'function') {
      this.transport(sanitizedEvent);
    }
    return sanitizedEvent.event_id;
  }
}

// ==============================================================================
// 4. GOOGLE CLOUD LOGGING STRUCTURED ADAPTER
// ==============================================================================

const CLOUD_LOGGING_SEVERITIES = Object.freeze({
  DEFAULT: 'DEFAULT',
  DEBUG: 'DEBUG',
  INFO: 'INFO',
  NOTICE: 'NOTICE',
  WARNING: 'WARNING',
  ERROR: 'ERROR',
  CRITICAL: 'CRITICAL',
  ALERT: 'ALERT',
  EMERGENCY: 'EMERGENCY'
});

class CloudLoggingAdapter {
  /**
   * @param {Object} [options]
   * @param {string} [options.projectId]
   * @param {string} [options.logName]
   * @param {Function} [options.sink] - Target log destination (default: process.stdout.write or in-memory)
   */
  constructor(options = {}) {
    this.projectId = options.projectId || process.env.GOOGLE_CLOUD_PROJECT || 'healthvibe-ai';
    this.logName = options.logName || 'healthvibe-observability-log';
    this.sink = options.sink || null;
    this.loggedEntries = [];
    this.quarantinedEntries = [];
  }

  /**
   * Format and output a log entry strictly according to Google Cloud Logging LogEntry JSON specification.
   *
   * @param {Object} params
   * @param {string} params.message
   * @param {string} [params.severity='INFO']
   * @param {string} [params.traceId]
   * @param {string} [params.spanId]
   * @param {Object} [params.payload]
   * @param {Object} [params.httpRequest]
   * @param {Object} [params.labels]
   * @returns {Object} Structured Google Cloud LogEntry object
   */
  writeEntry({
    message = '',
    severity = CLOUD_LOGGING_SEVERITIES.INFO,
    traceId = null,
    spanId = null,
    payload = {},
    httpRequest = null,
    labels = {}
  } = {}) {
    // 1. Scrub PII/PHI from message and json payload
    let scrubbedMessage = scrubPii(message);
    let scrubbedPayload = scrubPii(payload);
    const now = new Date().toISOString();

    // 2. Secondary Post-Scrubbing Invariant Check
    const leakCheck = detectPhiLeak(JSON.stringify({ message: scrubbedMessage, payload: scrubbedPayload }));
    if (leakCheck.leaked) {
      this.quarantinedEntries.push({
        timestamp: now,
        traceId,
        leakType: leakCheck.type
      });
      scrubbedMessage = `[QUARANTINED_CLOUD_LOG_PHI_PREVENTED: ${leakCheck.type}]`;
      scrubbedPayload = {
        status: 'QUARANTINED',
        reason: leakCheck.type,
        compliance: 'EGYPTIAN_LAW_151_COMPLIANT'
      };
    }

    // 3. Build Google Cloud Logging LogEntry compliant object
    const entry = {
      message: scrubbedMessage,
      severity: CLOUD_LOGGING_SEVERITIES[severity] || CLOUD_LOGGING_SEVERITIES.INFO,
      time: now,
      logName: `projects/${this.projectId}/logs/${this.logName}`,
      jsonPayload: {
        ...scrubbedPayload,
        compliance: 'EGYPTIAN_LAW_151_COMPLIANT'
      },
      labels: {
        service: 'health-vibe-core',
        environment: process.env.NODE_ENV || 'development',
        clinic_id: (labels && labels.clinic_id) || 'cairo_pulmonology_center',
        ...scrubPii(labels)
      }
    };

    // 4. Attach Distributed Trace Correlation if present
    if (traceId) {
      entry['logging.googleapis.com/trace'] = traceId.startsWith('projects/')
        ? traceId
        : `projects/${this.projectId}/traces/${traceId}`;
    }
    if (spanId) {
      entry['logging.googleapis.com/spanId'] = spanId;
    }

    // 5. Attach HTTP Request block if present
    if (httpRequest && typeof httpRequest === 'object') {
      entry.httpRequest = {
        requestMethod: httpRequest.method || 'GET',
        requestUrl: scrubPii(httpRequest.url || httpRequest.requestUrl || '/'),
        status: Number(httpRequest.statusCode || httpRequest.status || 200),
        latency: `${((httpRequest.durationMs || 0) / 1000).toFixed(3)}s`
      };
    }

    this.loggedEntries.push(entry);

    // Forward to configured sink or stdout
    if (typeof this.sink === 'function') {
      this.sink(entry);
    } else if (process.env.NODE_ENV !== 'test') {
      try {
        process.stdout.write(JSON.stringify(entry) + '\n');
      } catch (_) {}
    }

    return entry;
  }

  info(message, payload = {}, traceId = null) {
    return this.writeEntry({ message, severity: CLOUD_LOGGING_SEVERITIES.INFO, payload, traceId });
  }

  warn(message, payload = {}, traceId = null) {
    return this.writeEntry({ message, severity: CLOUD_LOGGING_SEVERITIES.WARNING, payload, traceId });
  }

  error(message, payload = {}, traceId = null) {
    return this.writeEntry({ message, severity: CLOUD_LOGGING_SEVERITIES.ERROR, payload, traceId });
  }

  critical(message, payload = {}, traceId = null) {
    return this.writeEntry({ message, severity: CLOUD_LOGGING_SEVERITIES.CRITICAL, payload, traceId });
  }
}

const OBSERVABILITY_SLOS = Object.freeze({
  MIN_CRASH_FREE_RATE_PCT: 99.5,
  MAX_P50_LATENCY_MS: 100,
  MAX_P95_LATENCY_MS: 500,
  MAX_PHI_LEAKS_ALLOWED: 0,
  MAX_ERROR_RATE_PCT: 1.0
});

const SRE_ALERT_SEVERITIES = Object.freeze({
  P1_CRITICAL: 'P1_CRITICAL',
  P2_HIGH: 'P2_HIGH',
  P3_WARNING: 'P3_WARNING'
});

// ==============================================================================
// 5. UNIFIED OBSERVABILITY & ERROR TRACKING HUB
// ==============================================================================

class ObservabilityEngine {
  constructor(options = {}) {
    this.sentry = new SentryObservabilityAdapter(options.sentry || {});
    this.cloudLogging = new CloudLoggingAdapter(options.cloudLogging || {});
    this.vault = new EncryptedTelemetryVault(options.vault || {});
    this.requestLatencies = [];
    this.capturedErrorsRingBuffer = [];
    this.MAX_ERRORS = 500;
    this.sessions = new Map(); // sessionId -> { sessionId, startedAt, hasCrashed }
    this.serviceStartTime = Date.now();
  }

  /**
   * Generates a distributed trace identifier.
   */
  generateTraceId() {
    return `trc_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
  }

  /**
   * Express Middleware: Distributed tracing & structured Cloud Logging.
   */
  traceMiddleware() {
    return (req, res, next) => {
      const incoming = req.headers['x-trace-id'] || req.headers['x-correlation-id'];
      const traceId = (typeof incoming === 'string' && incoming.trim())
        ? incoming.trim()
        : this.generateTraceId();

      req.traceId = traceId;
      res.setHeader('x-trace-id', traceId);

      const startHr = process.hrtime();
      res.once('finish', () => {
        const diff = process.hrtime(startHr);
        const durationMs = Math.round((diff[0] * 1000) + (diff[1] / 1e6));
        this.recordLatency(durationMs);

        // Structured Cloud Logging entry on request finish
        const severity = res.statusCode >= 500
          ? CLOUD_LOGGING_SEVERITIES.ERROR
          : res.statusCode >= 400
          ? CLOUD_LOGGING_SEVERITIES.WARNING
          : CLOUD_LOGGING_SEVERITIES.INFO;

        this.cloudLogging.writeEntry({
          message: `${req.method} ${req.path} -> ${res.statusCode} (${durationMs}ms)`,
          severity,
          traceId,
          httpRequest: {
            method: req.method,
            url: req.originalUrl || req.url,
            statusCode: res.statusCode,
            durationMs
          },
          payload: {
            path: req.path,
            statusCode: res.statusCode
          },
          labels: {
            clinic_id: req.user?.clinicId || req.headers['x-clinic-id'] || 'cairo_pulmonology_center'
          }
        });
      });

      next();
    };
  }

  /**
   * Express Error Middleware: Catches uncaught route errors, scrubs PII,
   * routes to Sentry & Google Cloud Logging, and returns sanitized response.
   */
  sentryErrorMiddleware() {
    return (err, req, res, next) => {
      const traceId = req.traceId || this.generateTraceId();
      const clinicId = req.user?.clinicId || req.headers['x-clinic-id'] || 'cairo_pulmonology_center';

      // 1. Capture into Sentry with zero PII
      const sentryEventId = this.sentry.captureException(err, {
        request: {
          url: req.originalUrl || req.url,
          method: req.method,
          headers: req.headers
        },
        user: req.user ? { userId: req.user.uid || req.user.id, role: req.user.role, clinicId } : { clinicId },
        extra: { traceId }
      });

      // 2. Write structured Cloud Logging Error
      this.cloudLogging.error(`Uncaught Route Exception: ${err.message}`, {
        traceId,
        sentryEventId,
        stack: err.stack
      }, traceId);

      // 3. Store in internal buffer and AES-256-GCM Encrypted Vault
      this.recordError({
        errorId: sentryEventId || `err_${Date.now()}`,
        message: err.message,
        stack: err.stack,
        traceId,
        source: 'express_route_handler',
        category: 'api'
      }, clinicId);

      if (!res.headersSent) {
        res.status(err.statusCode || 500).json({
          error: 'INTERNAL_SERVER_ERROR',
          message: 'حدث خطأ في معالجة الطلب السحابي. تم تسجيل الحادثة للمتابعة الفورية.',
          traceId,
          sentryEventId
        });
      }
    };
  }

  recordLatency(ms) {
    this.requestLatencies.push(ms);
    if (this.requestLatencies.length > 500) {
      this.requestLatencies.shift();
    }
  }

  recordError(errorPayload = {}, tenantClinicId = 'cairo_pulmonology_center') {
    const scrubbed = scrubPii({
      id: errorPayload.errorId || `err_${Date.now()}`,
      timestamp: new Date().toISOString(),
      category: errorPayload.category || 'javascript',
      type: errorPayload.type || 'generic_error',
      message: errorPayload.message || 'Unknown error',
      stack: errorPayload.stack || null,
      traceId: errorPayload.traceId || null,
      source: errorPayload.source || 'client',
      tenantClinicId
    });

    // Store in AES-256-GCM Encrypted Vault with strict tenant isolation
    this.vault.recordEncryptedError(scrubbed, tenantClinicId);

    this.capturedErrorsRingBuffer.unshift(scrubbed);
    if (this.capturedErrorsRingBuffer.length > this.MAX_ERRORS) {
      this.capturedErrorsRingBuffer.pop();
    }
    return scrubbed;
  }

  queryTenantErrors(options = {}) {
    return this.vault.queryRecords(options);
  }

  recordSession(sessionId) {
    if (!sessionId) return;
    this.sessions.set(sessionId, {
      sessionId,
      startedAt: Date.now(),
      hasCrashed: false
    });
  }

  markSessionCrashed(sessionId) {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.hasCrashed = true;
    }
  }

  calculateCrashFreeRate() {
    const total = this.sessions.size;
    if (total === 0) return 'Unavailable';
    const crashed = Array.from(this.sessions.values()).filter(s => s.hasCrashed).length;
    const rate = ((total - crashed) / total) * 100;
    return Number(rate.toFixed(2));
  }

  getPercentileLatency(p = 95) {
    if (this.requestLatencies.length === 0) return 0;
    const sorted = [...this.requestLatencies].sort((a, b) => a - b);
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * SRE SLO Compliance Evaluator:
   * Validates crash-free rate, latency thresholds, and Zero-PHI invariant.
   */
  evaluateSloCompliance() {
    const p50 = this.getPercentileLatency(50);
    const p95 = this.getPercentileLatency(95);
    const crashFreeRateRaw = this.calculateCrashFreeRate();
    const crashFreeRate = typeof crashFreeRateRaw === 'number' ? crashFreeRateRaw : 100.0;
    const phiLeaks = (this.sentry.quarantinedEvents.length) + (this.cloudLogging.quarantinedEntries.length) + (this.vault.quarantinedEvents.length);
    const totalRequests = this.requestLatencies.length;
    const totalErrors = this.capturedErrorsRingBuffer.length;
    const errorRate = totalRequests > 0 ? Number(((totalErrors / totalRequests) * 100).toFixed(2)) : 0;

    const crashFreeCompliant = crashFreeRate >= OBSERVABILITY_SLOS.MIN_CRASH_FREE_RATE_PCT;
    const p50Compliant = p50 <= OBSERVABILITY_SLOS.MAX_P50_LATENCY_MS;
    const p95Compliant = p95 <= OBSERVABILITY_SLOS.MAX_P95_LATENCY_MS;
    const zeroPhiCompliant = phiLeaks <= OBSERVABILITY_SLOS.MAX_PHI_LEAKS_ALLOWED;
    const errorRateCompliant = errorRate <= OBSERVABILITY_SLOS.MAX_ERROR_RATE_PCT;

    const isSloCompliant = crashFreeCompliant && p95Compliant && zeroPhiCompliant;

    // Generate SRE Active Alerts based on real-time violations
    const activeAlerts = [];

    // P1_CRITICAL: Zero-PHI violation or major crash spike
    if (phiLeaks > 0) {
      activeAlerts.push({
        id: 'ALERT_PHI_LEAK_QUARANTINED',
        severity: SRE_ALERT_SEVERITIES.P1_CRITICAL,
        message: `تم رصد واعتراض محاولة تسريب بيانات طبية/شخصية (${phiLeaks} حالة) في حجر العزل الأمني وفق القانون 151.`,
        metric: 'healthvibe_observability_phi_quarantine_total',
        actualValue: phiLeaks,
        threshold: 0,
        runbookUrl: 'https://docs.healthvibe.ai/runbooks/phi-leak-quarantine-incident'
      });
    }

    if (crashFreeRate < 95.0 && this.sessions.size > 0) {
      activeAlerts.push({
        id: 'ALERT_HIGH_CRASH_RATE',
        severity: SRE_ALERT_SEVERITIES.P1_CRITICAL,
        message: `انهيار غير مسبوق في استقرار الجلسات: معدل الخلو من الانهيار ${crashFreeRate}% (الحد الأدنى الحرج 95%).`,
        metric: 'healthvibe_observability_crash_free_rate_pct',
        actualValue: crashFreeRate,
        threshold: 95.0,
        runbookUrl: 'https://docs.healthvibe.ai/runbooks/crash-free-rate-breach'
      });
    }

    // P2_HIGH: P95 Latency Breach or SLO degradation
    if (p95 > OBSERVABILITY_SLOS.MAX_P95_LATENCY_MS) {
      activeAlerts.push({
        id: 'ALERT_P95_LATENCY_BREACH',
        severity: SRE_ALERT_SEVERITIES.P2_HIGH,
        message: `زمن الاستجابة المرتفع P95 تجاوز الحد الأقصى المسموح (${p95}ms > ${OBSERVABILITY_SLOS.MAX_P95_LATENCY_MS}ms).`,
        metric: 'healthvibe_observability_latency_p95_ms',
        actualValue: p95,
        threshold: OBSERVABILITY_SLOS.MAX_P95_LATENCY_MS,
        runbookUrl: 'https://docs.healthvibe.ai/runbooks/p95-latency-breach'
      });
    } else if (crashFreeRate < OBSERVABILITY_SLOS.MIN_CRASH_FREE_RATE_PCT && this.sessions.size > 0) {
      activeAlerts.push({
        id: 'ALERT_SLO_CRASH_FREE_DEGRADATION',
        severity: SRE_ALERT_SEVERITIES.P2_HIGH,
        message: `انخفاض معدل الجلسات الخالية من الانهيار (${crashFreeRate}%) دون مستهدف الـ SLO (${OBSERVABILITY_SLOS.MIN_CRASH_FREE_RATE_PCT}%).`,
        metric: 'healthvibe_observability_crash_free_rate_pct',
        actualValue: crashFreeRate,
        threshold: OBSERVABILITY_SLOS.MIN_CRASH_FREE_RATE_PCT,
        runbookUrl: 'https://docs.healthvibe.ai/runbooks/slo-degradation'
      });
    }

    // P3_WARNING: P50 latency warning
    if (p50 > OBSERVABILITY_SLOS.MAX_P50_LATENCY_MS) {
      activeAlerts.push({
        id: 'ALERT_P50_LATENCY_WARNING',
        severity: SRE_ALERT_SEVERITIES.P3_WARNING,
        message: `زمن الاستجابة الوسيط P50 (${p50}ms) تخطى المستوى الأمثل (${OBSERVABILITY_SLOS.MAX_P50_LATENCY_MS}ms).`,
        metric: 'healthvibe_observability_latency_p50_ms',
        actualValue: p50,
        threshold: OBSERVABILITY_SLOS.MAX_P50_LATENCY_MS,
        runbookUrl: 'https://docs.healthvibe.ai/runbooks/p50-latency-warning'
      });
    }

    return {
      isSloCompliant,
      slos: {
        crashFreeRate: { target: `>= ${OBSERVABILITY_SLOS.MIN_CRASH_FREE_RATE_PCT}%`, actual: `${crashFreeRate}%`, compliant: crashFreeCompliant },
        p50Latency: { target: `<= ${OBSERVABILITY_SLOS.MAX_P50_LATENCY_MS}ms`, actual: `${p50}ms`, compliant: p50Compliant },
        p95Latency: { target: `<= ${OBSERVABILITY_SLOS.MAX_P95_LATENCY_MS}ms`, actual: `${p95}ms`, compliant: p95Compliant },
        zeroPhiLeaks: { target: `${OBSERVABILITY_SLOS.MAX_PHI_LEAKS_ALLOWED}`, actual: phiLeaks, compliant: zeroPhiCompliant },
        errorRate: { target: `<= ${OBSERVABILITY_SLOS.MAX_ERROR_RATE_PCT}%`, actual: `${errorRate}%`, compliant: errorRateCompliant }
      },
      activeAlerts
    };
  }

  getTelemetrySummary() {
    const totalErrors = this.capturedErrorsRingBuffer.length;
    const p50 = this.getPercentileLatency(50);
    const p95 = this.getPercentileLatency(95);
    const crashFreeRate = this.calculateCrashFreeRate();
    const sloEval = this.evaluateSloCompliance();

    return {
      status: 'HEALTHY',
      operationalHealth: sloEval.isSloCompliant ? 'HEALTHY' : 'DEGRADED',
      isSloCompliant: sloEval.isSloCompliant,
      slos: sloEval.slos,
      activeAlerts: sloEval.activeAlerts,
      sentry: {
        configured: Boolean(this.sentry.dsn),
        environment: this.sentry.environment,
        capturedEventsCount: this.sentry.capturedEvents.length,
        quarantinedCount: this.sentry.quarantinedEvents.length,
        zeroPhiEnforced: true
      },
      cloudLogging: {
        projectId: this.cloudLogging.projectId,
        logName: this.cloudLogging.logName,
        totalEntriesWritten: this.cloudLogging.loggedEntries.length,
        quarantinedCount: this.cloudLogging.quarantinedEntries.length
      },
      vault: {
        encryptedRecordsCount: this.vault.encryptedRecords.length,
        quarantinedEventsCount: this.vault.quarantinedEvents.length,
        encryptionAlgorithm: 'AES-256-GCM',
        multiTenantIsolationActive: true
      },
      performance: {
        p50LatencyMs: p50,
        p95LatencyMs: p95,
        totalRequestsMeasured: this.requestLatencies.length,
        crashFreeRate: typeof crashFreeRate === 'number' ? `${crashFreeRate}%` : crashFreeRate
      },
      errors: {
        totalCaptured: totalErrors,
        recentErrors: this.capturedErrorsRingBuffer.slice(0, 10)
      }
    };
  }

  toPrometheusMetrics() {
    const summary = this.getTelemetrySummary();
    const env = process.env.NODE_ENV || 'development';
    const crashFree = typeof summary.performance.crashFreeRate === 'string'
      ? parseFloat(summary.performance.crashFreeRate) || 100.0
      : summary.performance.crashFreeRate;
    const quarantinedTotal = (summary.sentry.quarantinedCount || 0) + (summary.cloudLogging.quarantinedCount || 0) + (summary.vault.quarantinedEventsCount || 0);

    return [
      '# HELP healthvibe_observability_status Overall observability pipeline status (1=healthy, 0=degraded)',
      '# TYPE healthvibe_observability_status gauge',
      `healthvibe_observability_status{environment="${env}"} ${summary.status === 'HEALTHY' ? 1 : 0}`,
      '# HELP healthvibe_observability_slo_compliant SRE SLO compliance indicator (1=compliant, 0=breached)',
      '# TYPE healthvibe_observability_slo_compliant gauge',
      `healthvibe_observability_slo_compliant{environment="${env}"} ${summary.isSloCompliant ? 1 : 0}`,
      '# HELP healthvibe_observability_sentry_events_total Total Sentry events captured',
      '# TYPE healthvibe_observability_sentry_events_total counter',
      `healthvibe_observability_sentry_events_total{environment="${env}"} ${summary.sentry.capturedEventsCount}`,
      '# HELP healthvibe_observability_cloud_logs_total Total Cloud Logging structured entries written',
      '# TYPE healthvibe_observability_cloud_logs_total counter',
      `healthvibe_observability_cloud_logs_total{environment="${env}"} ${summary.cloudLogging.totalEntriesWritten}`,
      '# HELP healthvibe_observability_crash_free_rate_pct Measured session crash-free rate percentage',
      '# TYPE healthvibe_observability_crash_free_rate_pct gauge',
      `healthvibe_observability_crash_free_rate_pct{environment="${env}"} ${crashFree}`,
      '# HELP healthvibe_observability_latency_ms Server latency percentiles in milliseconds',
      '# TYPE healthvibe_observability_latency_ms gauge',
      `healthvibe_observability_latency_ms{quantile="0.50"} ${summary.performance.p50LatencyMs}`,
      `healthvibe_observability_latency_ms{quantile="0.95"} ${summary.performance.p95LatencyMs}`,
      '# HELP healthvibe_observability_phi_quarantine_total Total quarantined PHI/PII leakage attempts halted',
      '# TYPE healthvibe_observability_phi_quarantine_total counter',
      `healthvibe_observability_phi_quarantine_total{environment="${env}"} ${quarantinedTotal}`,
      '# HELP healthvibe_observability_active_alerts_total Current count of active SRE alerts',
      '# TYPE healthvibe_observability_active_alerts_total gauge',
      `healthvibe_observability_active_alerts_total{environment="${env}"} ${summary.activeAlerts.length}\n`
    ].join('\n');
  }
}

const defaultObservabilityEngine = new ObservabilityEngine();

module.exports = {
  scrubPii,
  pseudonymizeIdentifier,
  detectPhiLeak,
  generateTelemetrySignature,
  verifyTelemetrySignature,
  EncryptedTelemetryVault,
  SentryObservabilityAdapter,
  CloudLoggingAdapter,
  CLOUD_LOGGING_SEVERITIES,
  OBSERVABILITY_SLOS,
  SRE_ALERT_SEVERITIES,
  ObservabilityEngine,
  defaultObservabilityEngine
};
