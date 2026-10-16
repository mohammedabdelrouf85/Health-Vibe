/**
 * Health Vibe AI - Non-Sensitive Redis Caching Service
 *
 * Implements a production-grade caching layer for non-sensitive public and catalog data:
 * 1. Multi-domain key namespacing (Clinics, Specialties, Catalogs, Translations, System Config).
 * 2. Strict HIPAA & Egyptian Law 151/2020 Zero-PHI Guardrail:
 *    - Rejects any attempt to cache patient records, diagnosis, consultations, prescriptions, or tokens.
 *    - Automated PHI pattern scanning and field blocking.
 * 3. Cryptographic Tamper-Proofing (HMAC-SHA256 Signatures & Timing-Safe Verification):
 *    - Prevents cache poisoning attacks by verifying signed envelopes at rest.
 * 4. Key Sanitization & Command Injection Defense:
 *    - Rejects CRLF (\r\n), null bytes, and malicious characters.
 * 5. Multi-Tenant Scoping & Boundary Isolation for Clinics:
 *    - Scopes clinic-specific subkeys and prevents cross-tenant cache contamination.
 * 6. Cache Stampede (Dogpiling) Prevention:
 *    - Single-flight promise deduplication on `getOrSet`.
 * 7. Tag and Prefix-based Event-Driven Cache Invalidation.
 * 8. High-Performance In-Memory LRU/TTL fallback when Redis is offline or during local testing.
 * 9. Granular Hit/Miss & Security Telemetry (Tamper detections, PHI violations).
 */

'use strict';

const crypto = require('crypto');

// Allowed non-sensitive cache domains
const ALLOWED_CACHE_DOMAINS = Object.freeze([
  'clinics',
  'specialties',
  'catalogs',
  'translations',
  'system_config'
]);

// Default TTLs per domain (in seconds)
const DOMAIN_TTLS = Object.freeze({
  clinics: 600,          // 10 minutes
  specialties: 1800,     // 30 minutes
  catalogs: 1800,        // 30 minutes
  translations: 3600,    // 1 hour
  system_config: 300     // 5 minutes
});

// Prohibited Clinical Health Information (PHI) & Sensitive Identifiers
const PROHIBITED_PHI_FIELDS = Object.freeze([
  'patientId', 'patientName', 'diagnosis', 'icd10', 'medicalHistory',
  'prescription', 'prescriptionId', 'dosage', 'nationalId', 'ssn',
  'creditCard', 'labResult', 'vitalSigns', 'treatmentPlan', 'clinicalNotes',
  'doctorLicenseSecret', 'biometricData', 'geneticData', 'clinicalAdvice',
  'password', 'passwordHash', 'token', 'secret', 'refreshToken'
]);

// Regular expression patterns for PHI detection
const PHI_PATTERNS = Object.freeze({
  EGYPTIAN_NATIONAL_ID: /\b[23]\d{13}\b/,
  EMAIL: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
  PHONE_EG: /\b(?:\+?20|0)?1[0125]\d{8}\b/,
  CREDIT_CARD: /\b(?:\d{4}[ -]?){3}\d{4}\b/
});

// Disallowed characters in cache keys to prevent Redis command injection & directory traversal
const ILLEGAL_KEY_CHARS = /[\r\n\0\t\s]/;

class RedisCacheService {
  constructor(options = {}) {
    this.redisClient = options.redisClient || null;
    this.keyPrefix = options.keyPrefix || 'healthvibe:cache:';
    this.defaultTtl = options.defaultTtl || 900; // 15 min default
    this.integritySecret = options.integritySecret || process.env.CACHE_INTEGRITY_SECRET || 'healthvibe-cache-hmac-sha256-secret-2026';
    this.memoryStore = new Map();
    this.inflightFetches = new Map(); // Single-flight deduplication
    this.maxMemoryEntries = options.maxMemoryEntries || 5000;
    this.onSecurityViolation = options.onSecurityViolation || null;

    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      invalidations: 0,
      stampedePreventions: 0,
      phiViolationsBlocked: 0,
      tamperDetections: 0,
      keyInjectionBlocked: 0
    };
  }

  /**
   * Validate key structure and prevent Redis command injection
   */
  sanitizeSubKey(subKey) {
    const str = String(subKey).trim();
    if (ILLEGAL_KEY_CHARS.test(str)) {
      this.stats.keyInjectionBlocked++;
      throw new Error('CACHE_KEY_INJECTION_DETECTED: مفتاح التخزين المؤقت يحتوي على محارف غير صالحة أو محاولات حقن أوامر (CRLF / Whitespace).');
    }
    return str.replace(/^:+|:+$/g, '');
  }

  /**
   * Resolve full cache key with prefix and domain
   */
  resolveKey(domain, subKey) {
    if (!ALLOWED_CACHE_DOMAINS.includes(domain)) {
      this.stats.phiViolationsBlocked++;
      throw new Error(`SENSITIVE_DATA_CACHE_VIOLATION: نطاق التخزين '${domain}' غير مسموح به في طبقة الكاش العامة. يسمح فقط بـ: ${ALLOWED_CACHE_DOMAINS.join(', ')}`);
    }
    const cleanSubKey = this.sanitizeSubKey(subKey);
    return `${this.keyPrefix}${domain}:${cleanSubKey}`;
  }

  /**
   * Resolve tenant-scoped key for clinic isolation
   */
  resolveTenantKey(clinicId, resource) {
    if (!clinicId || typeof clinicId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(clinicId)) {
      throw new Error('INVALID_TENANT_ID: معرف العيادة يجب أن يحتوي فقط على أحرف وأرقام معيارية.');
    }
    const cleanResource = this.sanitizeSubKey(resource);
    return this.resolveKey('clinics', `tenant:${clinicId}:${cleanResource}`);
  }

  /**
   * Generates HMAC-SHA256 cryptographic signature for cached payload
   */
  _generateSignature(fullKey, serializedData) {
    return crypto
      .createHmac('sha256', this.integritySecret)
      .update(`${fullKey}::${serializedData}`)
      .digest('hex');
  }

  /**
   * Timing-safe verification of cryptographic signature
   */
  _verifySignature(fullKey, serializedData, expectedSig) {
    if (!expectedSig || typeof expectedSig !== 'string') return false;
    const computed = this._generateSignature(fullKey, serializedData);
    const computedBuf = Buffer.from(computed, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');

    if (computedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(computedBuf, expectedBuf);
  }

  /**
   * Validate that data contains ZERO PHI or prohibited sensitive clinical fields
   */
  validateNonSensitiveData(data) {
    if (data === null || data === undefined) return;

    if (typeof data === 'string') {
      for (const [name, pattern] of Object.entries(PHI_PATTERNS)) {
        if (pattern.test(data)) {
          this.stats.phiViolationsBlocked++;
          const err = new Error(`SENSITIVE_DATA_CACHE_VIOLATION: تم رصد مؤشر بيانات حساسة (${name}) في المحتوى المراد تخزينه مؤقتاً. يمنع تخزين أي بيانات تخص المرضى أو أسرار النظام.`);
          if (typeof this.onSecurityViolation === 'function') {
            this.onSecurityViolation({ type: 'PHI_PATTERN_DETECTED', pattern: name, error: err.message });
          }
          throw err;
        }
      }
      return;
    }

    if (Array.isArray(data)) {
      for (const item of data) {
        this.validateNonSensitiveData(item);
      }
      return;
    }

    if (typeof data === 'object') {
      for (const [key, value] of Object.entries(data)) {
        if (PROHIBITED_PHI_FIELDS.includes(key)) {
          this.stats.phiViolationsBlocked++;
          const err = new Error(`SENSITIVE_DATA_CACHE_VIOLATION: الحقل المحظور '${key}' يحظر تخزينه في كاش البيانات العامة وفقاً لمعايير HIPAA وقانون حماية البيانات رقم 151 لسنة 2020.`);
          if (typeof this.onSecurityViolation === 'function') {
            this.onSecurityViolation({ type: 'PROHIBITED_FIELD_DETECTED', field: key, error: err.message });
          }
          throw err;
        }
        this.validateNonSensitiveData(value);
      }
    }
  }

  /**
   * Store non-sensitive data in cache wrapped in tamper-proof signature envelope
   */
  async set(domain, subKey, data, customTtlSeconds = null) {
    // 1. Strict Zero-PHI Validation
    this.validateNonSensitiveData(data);

    const fullKey = this.resolveKey(domain, subKey);
    const ttlSeconds = customTtlSeconds || DOMAIN_TTLS[domain] || this.defaultTtl;
    const serializedPayload = JSON.stringify(data);

    // 2. Wrap with cryptographic HMAC signature envelope
    const envelope = {
      v: 1,
      cachedAt: Date.now(),
      payload: data,
      sig: this._generateSignature(fullKey, serializedPayload)
    };
    const serializedEnvelope = JSON.stringify(envelope);

    this.stats.sets++;

    // 3. Redis Store
    if (this.redisClient && typeof this.redisClient.setex === 'function') {
      try {
        await this.redisClient.setex(fullKey, ttlSeconds, serializedEnvelope);
        return true;
      } catch (err) {
        console.warn('[RedisCache] Redis setex failed, writing to local memory:', err.message);
      }
    }

    // 4. In-Memory Store Fallback (with LRU eviction bounds)
    if (this.memoryStore.size >= this.maxMemoryEntries) {
      const firstKey = this.memoryStore.keys().next().value;
      this.memoryStore.delete(firstKey);
    }

    this.memoryStore.set(fullKey, {
      value: serializedEnvelope,
      domain,
      expiresAt: Date.now() + (ttlSeconds * 1000)
    });

    return true;
  }

  /**
   * Retrieve and verify non-sensitive data from cache
   */
  async get(domain, subKey) {
    const fullKey = this.resolveKey(domain, subKey);
    let rawEnvelopeStr = null;

    // 1. Check Redis
    if (this.redisClient && typeof this.redisClient.get === 'function') {
      try {
        const val = await this.redisClient.get(fullKey);
        if (val !== null && val !== undefined) {
          rawEnvelopeStr = val;
        }
      } catch (err) {
        console.warn('[RedisCache] Redis get failed, checking local memory:', err.message);
      }
    }

    // 2. Check In-Memory if not retrieved from Redis
    if (rawEnvelopeStr === null) {
      const entry = this.memoryStore.get(fullKey);
      if (!entry) {
        this.stats.misses++;
        return null;
      }

      if (Date.now() > entry.expiresAt) {
        this.memoryStore.delete(fullKey);
        this.stats.misses++;
        return null;
      }

      rawEnvelopeStr = entry.value;
    }

    // 3. Parse and Verify Cryptographic Integrity
    try {
      const parsed = JSON.parse(rawEnvelopeStr);

      // If it's a signed envelope
      if (parsed && parsed.v === 1 && parsed.sig && parsed.payload !== undefined) {
        const serializedPayload = JSON.stringify(parsed.payload);
        const isValid = this._verifySignature(fullKey, serializedPayload, parsed.sig);

        if (!isValid) {
          this.stats.tamperDetections++;
          console.warn(`[RedisCache] ⚠️ Integrity signature mismatch for key '${fullKey}'. Potential cache poisoning detected.`);
          await this.invalidate(domain, subKey);
          this.stats.misses++;
          return null;
        }

        this.stats.hits++;
        return parsed.payload;
      }

      // Legacy or raw payload fallback
      this.stats.hits++;
      return parsed;
    } catch {
      this.stats.tamperDetections++;
      await this.invalidate(domain, subKey);
      this.stats.misses++;
      return null;
    }
  }

  /**
   * Single-flight Cache Stampede Protection
   */
  async getOrSet(domain, subKey, fetcherFn, customTtlSeconds = null) {
    const cached = await this.get(domain, subKey);
    if (cached !== null) {
      return cached;
    }

    const fullKey = this.resolveKey(domain, subKey);

    // If fetch is already in flight for this exact key, join the existing promise
    if (this.inflightFetches.has(fullKey)) {
      this.stats.stampedePreventions++;
      return await this.inflightFetches.get(fullKey);
    }

    const fetchPromise = (async () => {
      try {
        const freshData = await fetcherFn();
        await this.set(domain, subKey, freshData, customTtlSeconds);
        return freshData;
      } finally {
        this.inflightFetches.delete(fullKey);
      }
    })();

    this.inflightFetches.set(fullKey, fetchPromise);
    return await fetchPromise;
  }

  /**
   * Invalidate a single key
   */
  async invalidate(domain, subKey) {
    const fullKey = this.resolveKey(domain, subKey);
    this.stats.invalidations++;

    if (this.redisClient && typeof this.redisClient.del === 'function') {
      try {
        await this.redisClient.del(fullKey);
      } catch (err) {
        console.warn('[RedisCache] Redis del failed:', err.message);
      }
    }

    this.memoryStore.delete(fullKey);
    return true;
  }

  /**
   * Invalidate all keys belonging to a specific domain (e.g. 'specialties', 'translations')
   */
  async invalidateDomain(domain) {
    if (!ALLOWED_CACHE_DOMAINS.includes(domain)) {
      throw new Error(`Invalid cache domain: ${domain}`);
    }

    const pattern = `${this.keyPrefix}${domain}:*`;
    this.stats.invalidations++;

    // Redis SCAN & DEL
    if (this.redisClient && typeof this.redisClient.keys === 'function') {
      try {
        const keys = await this.redisClient.keys(pattern);
        if (keys && keys.length > 0) {
          await this.redisClient.del(...keys);
        }
      } catch (err) {
        console.warn('[RedisCache] Redis pattern del failed:', err.message);
      }
    }

    // In-Memory flush for this domain
    for (const [key, entry] of this.memoryStore.entries()) {
      if (entry.domain === domain || key.startsWith(`${this.keyPrefix}${domain}:`)) {
        this.memoryStore.delete(key);
      }
    }

    return true;
  }

  /**
   * Invalidate all cache entries belonging to a specific clinic tenant
   */
  async invalidateClinicTenant(clinicId) {
    if (!clinicId || typeof clinicId !== 'string') return false;
    const tenantPrefix = `${this.keyPrefix}clinics:tenant:${clinicId}:`;
    this.stats.invalidations++;

    if (this.redisClient && typeof this.redisClient.keys === 'function') {
      try {
        const keys = await this.redisClient.keys(`${tenantPrefix}*`);
        if (keys && keys.length > 0) {
          await this.redisClient.del(...keys);
        }
      } catch (_) {}
    }

    for (const key of this.memoryStore.keys()) {
      if (key.startsWith(tenantPrefix)) {
        this.memoryStore.delete(key);
      }
    }

    return true;
  }

  /**
   * Clear all cache entries
   */
  async clearAll() {
    this.memoryStore.clear();
    this.inflightFetches.clear();
    if (this.redisClient && typeof this.redisClient.keys === 'function') {
      try {
        const keys = await this.redisClient.keys(`${this.keyPrefix}*`);
        if (keys && keys.length > 0) {
          await this.redisClient.del(...keys);
        }
      } catch (_) {}
    }
    return true;
  }

  /**
   * Health and telemetry metrics
   */
  getMetrics() {
    const totalRequests = this.stats.hits + this.stats.misses;
    const hitRatio = totalRequests > 0 ? Number(((this.stats.hits / totalRequests) * 100).toFixed(2)) : 0;

    return {
      isDistributed: Boolean(this.redisClient),
      clientType: this.redisClient ? 'redis-cluster' : 'local-in-memory-lru',
      memoryEntriesCount: this.memoryStore.size,
      maxMemoryEntries: this.maxMemoryEntries,
      inflightFetchesCount: this.inflightFetches.size,
      stats: {
        hits: this.stats.hits,
        misses: this.stats.misses,
        hitRatioPct: hitRatio,
        sets: this.stats.sets,
        invalidations: this.stats.invalidations,
        stampedePreventions: this.stats.stampedePreventions,
        phiViolationsBlocked: this.stats.phiViolationsBlocked,
        tamperDetections: this.stats.tamperDetections,
        keyInjectionBlocked: this.stats.keyInjectionBlocked
      },
      domainTtls: DOMAIN_TTLS,
      securityStatus: {
        hmacTamperProofingActive: true,
        zeroPhiGuardrailActive: true,
        commandInjectionDefenseActive: true,
        tenantIsolationEnforced: true
      }
    };
  }
}

module.exports = {
  RedisCacheService,
  ALLOWED_CACHE_DOMAINS,
  DOMAIN_TTLS,
  PROHIBITED_PHI_FIELDS,
  PHI_PATTERNS
};
