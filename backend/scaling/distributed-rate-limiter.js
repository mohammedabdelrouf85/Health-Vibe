/**
 * Health Vibe AI - Distributed Rate Limiter & Multi-Tenant Concurrency Governor
 *
 * Implements:
 * 1. Clustered Sliding-Window Rate Limiting across scaled worker nodes.
 * 2. Role-Based & Tenant-Scoped Quota Tiers:
 *    - CLINICAL_STAFF (Doctors, Super Admin, CSO): 120 req/min with high burst allowance.
 *    - PATIENT_AUTHENTICATED: 60 req/min.
 *    - ANONYMOUS_PUBLIC: 20 req/min to defend against DDoS and credential stuffing.
 * 3. Multi-Tenant Concurrency Lanes (Egyptian Law 151/2020 & HIPAA § 164.312):
 *    - Limits active concurrent in-flight requests per clinic (Max: 50 concurrent).
 *    - Prevents noisy-neighbor starvation across clinics during peak load.
 * 4. Standard Rate Limit Response Headers (X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset).
 * 5. Localized Arabic error messages for clinical operator clarity.
 */

'use strict';

const { defaultDistributedStateService } = require('./distributed-state-service');

const RATE_LIMIT_TIERS = Object.freeze({
  CLINICAL_STAFF: {
    name: 'CLINICAL_STAFF',
    maxRequests: 120,
    windowSeconds: 60,
    burstAllowance: 30
  },
  PATIENT_AUTHENTICATED: {
    name: 'PATIENT_AUTHENTICATED',
    maxRequests: 60,
    windowSeconds: 60,
    burstAllowance: 15
  },
  ANONYMOUS_PUBLIC: {
    name: 'ANONYMOUS_PUBLIC',
    maxRequests: 20,
    windowSeconds: 60,
    burstAllowance: 5
  }
});

const TENANT_CONCURRENCY_LIMITS = Object.freeze({
  MAX_CONCURRENT_REQUESTS_PER_CLINIC: 50,
  QUEUE_TIMEOUT_MS: 3000
});

class DistributedRateLimiter {
  constructor(options = {}) {
    this.stateService = options.stateService || defaultDistributedStateService;
    this.tiers = options.tiers || RATE_LIMIT_TIERS;
    this.tenantLimits = options.tenantLimits || TENANT_CONCURRENCY_LIMITS;
    this.activeTenantRequests = new Map();
  }

  /**
   * Determine user tier from request context
   */
  resolveTier(req) {
    if (!req) return this.tiers.ANONYMOUS_PUBLIC;

    const user = req.user;
    if (!user) return this.tiers.ANONYMOUS_PUBLIC;

    const role = user.role || user.userRole;
    if (['doctor', 'super_admin', 'clinic_admin', 'clinical_safety_officer'].includes(role) || user.isOwner) {
      return this.tiers.CLINICAL_STAFF;
    }

    return this.tiers.PATIENT_AUTHENTICATED;
  }

  /**
   * Check rate limit for an identifier
   * @param {string} identifier - e.g. IP address, UID, or clinicId
   * @param {object} tier - Rate limit tier object
   * @returns {Promise<{allowed: boolean, limit: number, remaining: number, resetSeconds: number}>}
   */
  async checkRateLimit(identifier, tier = this.tiers.ANONYMOUS_PUBLIC) {
    const now = Date.now();
    const windowKey = `ratelimit:${tier.name}:${identifier}:${Math.floor(now / (tier.windowSeconds * 1000))}`;

    const currentCount = await this.stateService.increment(windowKey, 1, tier.windowSeconds);
    const limit = tier.maxRequests + (tier.burstAllowance || 0);
    const remaining = Math.max(0, limit - currentCount);
    const resetSeconds = tier.windowSeconds - (Math.floor(now / 1000) % tier.windowSeconds);

    return {
      allowed: currentCount <= limit,
      limit,
      remaining,
      resetSeconds,
      currentCount
    };
  }

  /**
   * Acquire a concurrency slot for a clinic tenant
   */
  acquireTenantSlot(clinicId) {
    const sanitizedId = String(clinicId || 'global_tenant').replace(/[^a-zA-Z0-9_-]/g, '_');
    const current = this.activeTenantRequests.get(sanitizedId) || 0;

    if (current >= this.tenantLimits.MAX_CONCURRENT_REQUESTS_PER_CLINIC) {
      return { allowed: false, current, max: this.tenantLimits.MAX_CONCURRENT_REQUESTS_PER_CLINIC };
    }

    this.activeTenantRequests.set(sanitizedId, current + 1);
    return { allowed: true, current: current + 1, max: this.tenantLimits.MAX_CONCURRENT_REQUESTS_PER_CLINIC };
  }

  /**
   * Release concurrency slot for a clinic tenant
   */
  releaseTenantSlot(clinicId) {
    const sanitizedId = String(clinicId || 'global_tenant').replace(/[^a-zA-Z0-9_-]/g, '_');
    const current = this.activeTenantRequests.get(sanitizedId) || 0;
    if (current <= 1) {
      this.activeTenantRequests.delete(sanitizedId);
    } else {
      this.activeTenantRequests.set(sanitizedId, current - 1);
    }
  }

  /**
   * Express Middleware for Distributed Rate Limiting & Multi-Tenant Concurrency
   */
  middleware() {
    return async (req, res, next) => {
      try {
        const tier = this.resolveTier(req);
        const clientIp = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.ip || req.socket.remoteAddress || 'unknown';
        const identifier = req.user?.uid ? `uid:${req.user.uid}` : `ip:${clientIp}`;

        // 1. Check Rate Limit
        const rateInfo = await this.checkRateLimit(identifier, tier);

        res.setHeader('X-RateLimit-Limit', rateInfo.limit);
        res.setHeader('X-RateLimit-Remaining', rateInfo.remaining);
        res.setHeader('X-RateLimit-Reset', rateInfo.resetSeconds);

        if (!rateInfo.allowed) {
          return res.status(429).json({
            error: 'TOO_MANY_REQUESTS',
            message: 'تم تجاوز الحد المسموح من الطلبات المتزامنة. يرجى الانتظار والمحاولة لاحقاً.',
            retryAfterSeconds: rateInfo.resetSeconds
          });
        }

        // 2. Check Multi-Tenant Concurrency Lane Isolation
        const clinicId = req.user?.clinicId || req.headers['x-clinic-id'] || 'default';
        const tenantSlot = this.acquireTenantSlot(clinicId);

        if (!tenantSlot.allowed) {
          return res.status(503).json({
            error: 'TENANT_CAPACITY_EXCEEDED',
            message: `تم الوصول للحد الأقصى للطلبات المتزامنة لعيادتك (${tenantSlot.max} طلب متزامن). جاري موازنة الحمل، يرجى المحاولة بعد لحظات.`
          });
        }

        // Ensure slot is released upon request finish
        res.on('finish', () => this.releaseTenantSlot(clinicId));
        res.on('close', () => this.releaseTenantSlot(clinicId));

        next();
      } catch (err) {
        console.warn('[DistributedRateLimiter] Error in middleware, failing open for safety:', err.message);
        next();
      }
    };
  }
}

const defaultDistributedRateLimiter = new DistributedRateLimiter();

module.exports = {
  DistributedRateLimiter,
  defaultDistributedRateLimiter,
  RATE_LIMIT_TIERS,
  TENANT_CONCURRENCY_LIMITS
};
