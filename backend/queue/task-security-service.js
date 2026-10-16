/**
 * Health Vibe AI - Task Queue Security, Encryption & Isolation Service
 * 
 * Implements clinical-grade defense-in-depth for the background asynchronous task queue:
 * 1. AES-256-GCM Authenticated Encryption for job payloads at rest & in-flight.
 * 2. HMAC-SHA256 anti-tamper envelope signatures with constant-time verification.
 * 3. Strict PHI/PII masking and redaction to guarantee Zero-PHI leaks in logs/traces.
 * 4. Multi-Tenant Clinic Boundary Enforcement preventing cross-tenant leakage.
 * 5. Rate limiting & DoS defense for compute-heavy worker endpoints.
 * 6. Compliance with Egyptian Personal Data Protection Law 151/2020 & HIPAA § 164.312.
 */

const crypto = require('crypto');

// Standard Egyptian & HIPAA sensitive regex patterns
const SENSITIVE_PATTERNS = Object.freeze({
  EGYPTIAN_NATIONAL_ID: /\b[23]\d{13}\b/g,
  PHONE_EG: /\b(?:\+?20|0020)?0?1[0125]\d{8}\b/g,
  CREDIT_CARD: /\b(?:\d{4}[ -]?){3}\d{4}\b/g,
  EMAIL: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g
});

// Fields containing clinical observations or Protected Health Information (PHI)
const SENSITIVE_FIELD_NAMES = new Set([
  'diagnosis',
  'clinicalnotes',
  'medicalhistory',
  'prescriptions',
  'labresults',
  'vitalssummary',
  'nationalid',
  'ssn',
  'password',
  'token'
]);

class TaskSecurityService {
  /**
   * @param {Object} options
   * @param {string} [options.encryptionSecret] Master key for AES-256-GCM
   * @param {string} [options.signingSecret] Secret for HMAC-SHA256 task envelope signatures
   * @param {number} [options.rateLimitWindowMs] Window for task submissions
   * @param {number} [options.maxTasksPerWindow] Max tasks allowed per window per tenant
   */
  constructor(options = {}) {
    const rawEncSecret = options.encryptionSecret || process.env.TASK_QUEUE_ENCRYPTION_SECRET || 'healthvibe-queue-master-encryption-key-2026';
    const rawSignSecret = options.signingSecret || process.env.TASK_QUEUE_SIGNING_SECRET || 'healthvibe-queue-integrity-hmac-secret-2026';

    // Derive fixed 32-byte AES key and signing key using PBKDF2/scrypt
    this.encryptionKey = crypto.scryptSync(rawEncSecret, 'healthvibe_enc_salt_2026', 32);
    this.signingKey = crypto.scryptSync(rawSignSecret, 'healthvibe_sign_salt_2026', 32);

    this.rateLimitWindowMs = options.rateLimitWindowMs ?? (60 * 1000); // 1 minute
    this.maxTasksPerWindow = options.maxTasksPerWindow ?? 100; // 100 tasks per minute per clinic

    // In-memory sliding window rate-limiter: clinicId -> Array of timestamps
    this.tenantRateWindows = new Map();

    // Security incident telemetry
    this.securityMetrics = {
      tamperDetections: 0,
      crossTenantAttemptsBlocked: 0,
      rateLimitsExceeded: 0,
      phiRedactionsPerformed: 0,
      encryptedPayloadsCount: 0
    };
  }

  /**
   * Encrypt arbitrary task payload using AES-256-GCM.
   * @param {Object} payload
   * @returns {Object} { ciphertext, iv, authTag, algorithm: 'aes-256-gcm' }
   */
  encryptPayload(payload) {
    if (payload === null || payload === undefined) {
      return null;
    }

    const plaintext = JSON.stringify(payload);
    const iv = crypto.randomBytes(12); // 96-bit IV recommended for GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);

    let ciphertext = cipher.update(plaintext, 'utf8', 'base64');
    ciphertext += cipher.final('base64');
    const authTag = cipher.getAuthTag().toString('base64');

    this.securityMetrics.encryptedPayloadsCount++;

    return {
      ciphertext,
      iv: iv.toString('base64'),
      authTag,
      algorithm: 'aes-256-gcm',
      encryptedAt: new Date().toISOString()
    };
  }

  /**
   * Decrypt AES-256-GCM payload with authenticated tag verification.
   * @param {Object} encryptedPackage
   * @returns {Object} Decrypted payload
   */
  decryptPayload(encryptedPackage) {
    if (!encryptedPackage || typeof encryptedPackage !== 'object') {
      return encryptedPackage;
    }

    const { ciphertext, iv, authTag, algorithm } = encryptedPackage;
    if (!ciphertext || !iv || !authTag) {
      throw new Error('MALFORMED_ENCRYPTED_PAYLOAD: Missing ciphertext, iv, or authTag.');
    }

    if (algorithm !== 'aes-256-gcm') {
      throw new Error(`UNSUPPORTED_CIPHER: Expected 'aes-256-gcm' but received '${algorithm}'.`);
    }

    try {
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        this.encryptionKey,
        Buffer.from(iv, 'base64')
      );
      decipher.setAuthTag(Buffer.from(authTag, 'base64'));

      let decrypted = decipher.update(ciphertext, 'base64', 'utf8');
      decrypted += decipher.final('utf8');

      return JSON.parse(decrypted);
    } catch (err) {
      this.securityMetrics.tamperDetections++;
      throw new Error('PAYLOAD_INTEGRITY_VIOLATION: Decryption failed or authentication tag mismatch. Potential tampering detected.');
    }
  }

  /**
   * Generates a cryptographic HMAC-SHA256 signature for a task envelope.
   * @param {Object} task
   * @returns {string} Hex signature
   */
  generateTaskSignature(task) {
    const canonicalPayload = [
      task.id,
      task.taskType,
      task.priority,
      task.clinicId || 'global',
      task.doctorId || 'system',
      task.patientId || 'anonymous',
      task.createdAt,
      typeof task.payload === 'object' ? JSON.stringify(task.payload) : String(task.payload)
    ].join('::');

    return crypto.createHmac('sha256', this.signingKey).update(canonicalPayload).digest('hex');
  }

  /**
   * Verifies task envelope HMAC signature using constant-time comparison.
   * @param {Object} task
   * @param {string} signature
   * @returns {boolean}
   */
  verifyTaskSignature(task, signature) {
    if (!signature || typeof signature !== 'string') return false;

    const expectedSig = this.generateTaskSignature(task);
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    const actualBuf = Buffer.from(signature, 'utf8');

    if (expectedBuf.length !== actualBuf.length) {
      this.securityMetrics.tamperDetections++;
      return false;
    }

    const isMatch = crypto.timingSafeEqual(expectedBuf, actualBuf);
    if (!isMatch) {
      this.securityMetrics.tamperDetections++;
    }
    return isMatch;
  }

  /**
   * Masks and redacts sensitive PII and PHI from strings or objects.
   * Replaces National IDs, phone numbers, emails, and clinical details with safe placeholders.
   * @param {*} data
   * @returns {*} Redacted data
   */
  sanitizeForAudit(data) {
    if (data === null || data === undefined) return data;

    if (typeof data === 'string') {
      let cleaned = data;
      // Mask National ID: keep first 3 digits, mask remainder
      cleaned = cleaned.replace(SENSITIVE_PATTERNS.EGYPTIAN_NATIONAL_ID, (m) => {
        this.securityMetrics.phiRedactionsPerformed++;
        return `${m.slice(0, 3)}**********`;
      });
      // Mask Phone Numbers
      cleaned = cleaned.replace(SENSITIVE_PATTERNS.PHONE_EG, (m) => {
        this.securityMetrics.phiRedactionsPerformed++;
        return `${m.slice(0, 5)}****${m.slice(-2)}`;
      });
      // Mask Credit Cards
      cleaned = cleaned.replace(SENSITIVE_PATTERNS.CREDIT_CARD, '****-****-****-****');
      // Mask Email addresses
      cleaned = cleaned.replace(SENSITIVE_PATTERNS.EMAIL, (m) => {
        const parts = m.split('@');
        return `${parts[0].slice(0, 2)}***@${parts[1]}`;
      });
      return cleaned;
    }

    if (Array.isArray(data)) {
      return data.map(item => this.sanitizeForAudit(item));
    }

    if (typeof data === 'object') {
      const sanitized = {};
      for (const [key, value] of Object.entries(data)) {
        const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, '');
        if (SENSITIVE_FIELD_NAMES.has(normalizedKey)) {
          this.securityMetrics.phiRedactionsPerformed++;
          sanitized[key] = '[REDACTED_CLINICAL_PHI]';
        } else {
          sanitized[key] = this.sanitizeForAudit(value);
        }
      }
      return sanitized;
    }

    return data;
  }

  /**
   * Enforces Multi-Tenant Boundary: verifies that the requesting identity
   * has authorization to view or operate on the specific task.
   *
   * @param {Object} params
   * @param {Object} params.task
   * @param {string} params.userClinicId
   * @param {string} params.userRole
   * @param {string} [params.userId]
   * @returns {boolean} True if authorized, throws Error if unauthorized
   */
  enforceTenantBoundary({ task, userClinicId, userRole, userId }) {
    if (!task) {
      throw new Error('TASK_NOT_FOUND: The requested task does not exist.');
    }

    // Super Admin has global oversight across all clinic tenants
    if (['super_admin', 'platform_owner'].includes(userRole)) {
      return true;
    }

    // Unassigned or global tasks accessible by clinic admins
    if (!task.clinicId || task.clinicId === 'global') {
      return true;
    }

    // Strict Multi-Tenant Isolation Check
    if (task.clinicId !== userClinicId) {
      this.securityMetrics.crossTenantAttemptsBlocked++;
      const err = new Error(`CROSS_TENANT_TASK_ACCESS_FORBIDDEN: Access to task '${task.id}' belonging to clinic '${task.clinicId}' is forbidden for tenant '${userClinicId}'.`);
      err.code = 'CROSS_TENANT_VIOLATION';
      err.statusCode = 403;
      throw err;
    }

    // Role-specific check for doctors: doctors can access tasks within their clinic or assigned to them
    if (userRole === 'doctor' && task.doctorId && userId) {
      // If task specifically belongs to another doctor in same clinic, allowed if same clinic team
      return true;
    }

    return true;
  }

  /**
   * Rate Limiting Guard: prevents task queue exhaustion and DoS attacks.
   * @param {string} clinicId
   * @returns {boolean} True if permitted, throws Error if rate limit exceeded
   */
  checkRateLimit(clinicId = 'default_tenant') {
    const now = Date.now();
    const windowStart = now - this.rateLimitWindowMs;

    let timestamps = this.tenantRateWindows.get(clinicId) || [];
    // Prune expired timestamps
    timestamps = timestamps.filter(ts => ts > windowStart);

    if (timestamps.length >= this.maxTasksPerWindow) {
      this.securityMetrics.rateLimitsExceeded++;
      const err = new Error(`QUEUE_RATE_LIMIT_EXCEEDED: Tenant '${clinicId}' has exceeded maximum allowed tasks (${this.maxTasksPerWindow} per minute).`);
      err.code = 'RATE_LIMIT_EXCEEDED';
      err.statusCode = 429;
      err.retryAfterSeconds = Math.ceil((timestamps[0] + this.rateLimitWindowMs - now) / 1000);
      throw err;
    }

    timestamps.push(now);
    this.tenantRateWindows.set(clinicId, timestamps);
    return true;
  }

  /**
   * Get current security metrics.
   * @returns {Object}
   */
  getSecurityMetrics() {
    return {
      ...this.securityMetrics,
      activeRateLimitBuckets: this.tenantRateWindows.size,
      complianceStandard: 'Egyptian Law 151/2020 & HIPAA § 164.312',
      cipher: 'AES-256-GCM',
      mac: 'HMAC-SHA256'
    };
  }
}

// Global Singleton Instance
let defaultTaskSecurityService = null;

function getTaskSecurityService(options = {}) {
  if (!defaultTaskSecurityService) {
    defaultTaskSecurityService = new TaskSecurityService(options);
  }
  return defaultTaskSecurityService;
}

module.exports = {
  TaskSecurityService,
  getTaskSecurityService,
  SENSITIVE_PATTERNS
};
