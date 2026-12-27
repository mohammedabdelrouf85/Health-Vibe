/**
 * Health Vibe AI - Shared Persistent State & TTL Store (Redis + Firestore)
 *
 * Eliminates process-local in-memory Maps for multi-instance deployments:
 * 1. Sliding-window rate limiting (Redis sorted sets -> Firestore transaction w/ TTL).
 * 2. Anti-brute-force auth/OTP lockouts (Redis / Firestore transaction w/ TTL).
 * 3. Ephemeral verification tokens / email OTPs (Redis / Firestore w/ TTL).
 * 4. Pure in-memory fallback is used ONLY when neither Redis nor Firestore is available
 *    (e.g. isolated unit tests with db = null).
 *
 * Firestore TTL Policy Recommendation:
 *   Configure TTL on field `expiresAt` for collections:
 *   - rate_limits
 *   - auth_lockouts
 *   - email_otps
 */

'use strict';

const crypto = require('crypto');

const DEFAULT_COLLECTIONS = Object.freeze({
  RATE_LIMITS: 'rate_limits',
  AUTH_LOCKOUTS: 'auth_lockouts',
  EMAIL_OTPS: 'email_otps'
});

function getSafeDocId(key) {
  return crypto.createHash('sha256').update(String(key || 'unknown')).digest('hex');
}

function buildTtlFields(ttlMs, nowMs = Date.now()) {
  const safeTtlMs = Math.max(1000, Number(ttlMs) || 60000);
  const expiresAtMs = nowMs + safeTtlMs;
  return {
    expiresAtMs,
    expiresAt: new Date(expiresAtMs)
  };
}

function resolveFirestoreDb(dbOrGetter) {
  if (!dbOrGetter) return null;
  const resolved = typeof dbOrGetter === 'function' ? dbOrGetter() : dbOrGetter;
  return resolved && typeof resolved.collection === 'function' ? resolved : null;
}

function resolveRedisClient(redisOrGetter) {
  if (!redisOrGetter) return null;
  return typeof redisOrGetter === 'function' ? redisOrGetter() : redisOrGetter;
}

function pruneFallbackMap(map, nowMs, maxEntries = 5000) {
  for (const [k, v] of map.entries()) {
    if (!v || (v.expiresAtMs && v.expiresAtMs <= nowMs)) {
      map.delete(k);
    }
  }
  if (map.size > maxEntries) {
    const excess = map.size - maxEntries;
    let removed = 0;
    for (const k of map.keys()) {
      map.delete(k);
      removed++;
      if (removed >= excess) break;
    }
  }
}

/**
 * Atomic sliding-window rate limit check + record.
 * Order of precedence: Redis -> Firestore transaction (with TTL) -> memory fallback.
 */
async function checkAndRecordSlidingWindow({
  db = null,
  redisClient = null,
  collection = DEFAULT_COLLECTIONS.RATE_LIMITS,
  key,
  windowMs = 60000,
  maxRequests = 100,
  nowMs = Date.now(),
  fallbackMap = null
}) {
  const safeId = getSafeDocId(key);
  const windowStart = nowMs - windowMs;
  const redis = resolveRedisClient(redisClient);
  const firestore = resolveFirestoreDb(db);

  // 1. Redis sorted-set sliding window (atomic when available)
  if (redis && typeof redis.zremrangebyscore === 'function' && typeof redis.zcard === 'function' && typeof redis.zadd === 'function') {
    const redisKey = `rl:${collection}:${safeId}`;
    await redis.zremrangebyscore(redisKey, '-inf', windowStart);
    const currentCount = Number(await redis.zcard(redisKey)) || 0;
    if (currentCount >= maxRequests) {
      let oldestMs = nowMs;
      if (typeof redis.zrange === 'function') {
        const oldest = await redis.zrange(redisKey, 0, 0, 'WITHSCORES');
        if (Array.isArray(oldest) && oldest.length >= 2) {
          oldestMs = Number(oldest[1]) || nowMs;
        }
      }
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestMs + windowMs - nowMs) / 1000));
      return {
        allowed: false,
        currentCount,
        limit: maxRequests,
        remaining: 0,
        retryAfterSeconds,
        backend: 'redis'
      };
    }
    const member = `${nowMs}:${crypto.randomBytes(4).toString('hex')}`;
    await redis.zadd(redisKey, nowMs, member);
    if (typeof redis.pexpire === 'function') {
      await redis.pexpire(redisKey, windowMs);
    }
    return {
      allowed: true,
      currentCount: currentCount + 1,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - currentCount - 1),
      retryAfterSeconds: Math.max(1, Math.ceil(windowMs / 1000)),
      backend: 'redis'
    };
  }

  // 2. Firestore transactional sliding window with TTL field `expiresAt`
  if (firestore && typeof firestore.runTransaction === 'function') {
    const docRef = firestore.collection(collection).doc(safeId);
    const ttlFields = buildTtlFields(windowMs, nowMs);
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      const data = snap && snap.exists ? (snap.data() || {}) : {};
      const existingTimestamps = Array.isArray(data.timestamps) ? data.timestamps : [];
      const fresh = existingTimestamps.filter(ts => Number(ts) > windowStart);

      if (fresh.length >= maxRequests) {
        const oldestMs = Number(fresh[0]) || nowMs;
        const retryAfterSeconds = Math.max(1, Math.ceil((oldestMs + windowMs - nowMs) / 1000));
        return {
          allowed: false,
          currentCount: fresh.length,
          limit: maxRequests,
          remaining: 0,
          retryAfterSeconds,
          backend: 'firestore'
        };
      }

      fresh.push(nowMs);
      // Bound stored array size to prevent oversized documents under high limits
      const bounded = fresh.length > maxRequests + 10 ? fresh.slice(-(maxRequests + 10)) : fresh;
      tx.set(docRef, {
        keyHash: safeId,
        timestamps: bounded,
        updatedAtMs: nowMs,
        ...ttlFields
      });

      const oldestMs = Number(bounded[0]) || nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldestMs + windowMs - nowMs) / 1000));
      return {
        allowed: true,
        currentCount: bounded.length,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - bounded.length),
        retryAfterSeconds,
        backend: 'firestore'
      };
    });
  }

  // 3. In-memory fallback (unit tests / local runs with no Redis or Firestore)
  const store = fallbackMap || new Map();
  const entry = store.get(safeId);
  const existing = entry && Array.isArray(entry.timestamps) ? entry.timestamps : [];
  const fresh = existing.filter(ts => Number(ts) > windowStart);

  if (fresh.length >= maxRequests) {
    const oldestMs = Number(fresh[0]) || nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldestMs + windowMs - nowMs) / 1000));
    return {
      allowed: false,
      currentCount: fresh.length,
      limit: maxRequests,
      remaining: 0,
      retryAfterSeconds,
      backend: 'memory'
    };
  }

  fresh.push(nowMs);
  store.set(safeId, { timestamps: fresh, expiresAtMs: nowMs + windowMs });
  if (store.size > 5000) {
    pruneFallbackMap(store, nowMs, 5000);
  }
  const oldestMs = Number(fresh[0]) || nowMs;
  return {
    allowed: true,
    currentCount: fresh.length,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - fresh.length),
    retryAfterSeconds: Math.max(1, Math.ceil((oldestMs + windowMs - nowMs) / 1000)),
    backend: 'memory'
  };
}

/**
 * Retrieve lockout state for a key (OTP or Auth anti-brute-force).
 */
async function getLockoutState({
  db = null,
  redisClient = null,
  collection = DEFAULT_COLLECTIONS.AUTH_LOCKOUTS,
  key,
  nowMs = Date.now(),
  fallbackMap = null
}) {
  const safeId = getSafeDocId(key);
  const redis = resolveRedisClient(redisClient);
  const firestore = resolveFirestoreDb(db);

  if (redis && typeof redis.get === 'function') {
    const raw = await redis.get(`lockout:${collection}:${safeId}`);
    if (raw) {
      const record = JSON.parse(raw);
      if (record.lockedUntil && nowMs < record.lockedUntil) {
        return {
          locked: true,
          waitSec: Math.max(1, Math.ceil((record.lockedUntil - nowMs) / 1000)),
          attempts: record.attempts || 0,
          lockedUntil: record.lockedUntil,
          backend: 'redis'
        };
      }
      return { locked: false, waitSec: 0, attempts: record.attempts || 0, lockedUntil: 0, backend: 'redis' };
    }
    return { locked: false, waitSec: 0, attempts: 0, lockedUntil: 0, backend: 'redis' };
  }

  if (firestore) {
    const snap = await firestore.collection(collection).doc(safeId).get();
    if (!snap || !snap.exists) {
      return { locked: false, waitSec: 0, attempts: 0, lockedUntil: 0, backend: 'firestore' };
    }
    const record = snap.data() || {};
    if (record.lockedUntil && nowMs < record.lockedUntil) {
      return {
        locked: true,
        waitSec: Math.max(1, Math.ceil((record.lockedUntil - nowMs) / 1000)),
        attempts: record.attempts || 0,
        lockedUntil: record.lockedUntil,
        backend: 'firestore'
      };
    }
    if (record.expiresAtMs && record.expiresAtMs <= nowMs) {
      return { locked: false, waitSec: 0, attempts: 0, lockedUntil: 0, backend: 'firestore' };
    }
    return { locked: false, waitSec: 0, attempts: record.attempts || 0, lockedUntil: 0, backend: 'firestore' };
  }

  const record = fallbackMap ? fallbackMap.get(key) : null;
  if (record && record.lockedUntil && nowMs < record.lockedUntil) {
    return {
      locked: true,
      waitSec: Math.max(1, Math.ceil((record.lockedUntil - nowMs) / 1000)),
      attempts: record.attempts || 0,
      lockedUntil: record.lockedUntil,
      backend: 'memory'
    };
  }
  return { locked: false, waitSec: 0, attempts: (record && record.attempts) || 0, lockedUntil: 0, backend: 'memory' };
}

/**
 * Atomically increment failure count and apply lockout TTL once threshold is reached.
 */
async function recordLockoutFailure({
  db = null,
  redisClient = null,
  collection = DEFAULT_COLLECTIONS.AUTH_LOCKOUTS,
  key,
  maxAttempts = 5,
  lockoutMs = 15 * 60 * 1000,
  nowMs = Date.now(),
  fallbackMap = null
}) {
  const safeId = getSafeDocId(key);
  const redis = resolveRedisClient(redisClient);
  const firestore = resolveFirestoreDb(db);
  const ttlMs = lockoutMs;

  if (redis && typeof redis.get === 'function' && typeof redis.setex === 'function') {
    const redisKey = `lockout:${collection}:${safeId}`;
    const raw = await redis.get(redisKey);
    const existing = raw ? JSON.parse(raw) : { attempts: 0, lockedUntil: 0 };
    const isExpired = existing.expiresAtMs && existing.expiresAtMs <= nowMs;
    const attempts = (isExpired ? 0 : (existing.attempts || 0)) + 1;
    const lockedUntil = attempts >= maxAttempts ? nowMs + lockoutMs : (existing.lockedUntil > nowMs ? existing.lockedUntil : 0);
    const record = { keyHash: safeId, attempts, lockedUntil, locked: lockedUntil > nowMs, updatedAtMs: nowMs, ...buildTtlFields(ttlMs, nowMs) };
    await redis.setex(redisKey, Math.max(1, Math.ceil(ttlMs / 1000)), JSON.stringify(record));
    return { ...record, backend: 'redis' };
  }

  if (firestore && typeof firestore.runTransaction === 'function') {
    const docRef = firestore.collection(collection).doc(safeId);
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      const existing = snap && snap.exists ? (snap.data() || {}) : { attempts: 0, lockedUntil: 0 };
      const isExpired = existing.expiresAtMs && existing.expiresAtMs <= nowMs;
      const attempts = (isExpired ? 0 : (existing.attempts || 0)) + 1;
      const lockedUntil = attempts >= maxAttempts ? nowMs + lockoutMs : (existing.lockedUntil > nowMs ? existing.lockedUntil : 0);
      const record = {
        keyHash: safeId,
        attempts,
        lockedUntil,
        updatedAtMs: nowMs,
        ...buildTtlFields(ttlMs, nowMs)
      };
      tx.set(docRef, record);
      return { ...record, locked: lockedUntil > nowMs, backend: 'firestore' };
    });
  }

  const existing = fallbackMap ? fallbackMap.get(key) : null;
  const isExpired = existing && existing.expiresAtMs && existing.expiresAtMs <= nowMs;
  const attempts = (isExpired ? 0 : ((existing && existing.attempts) || 0)) + 1;
  const lockedUntil = attempts >= maxAttempts ? nowMs + lockoutMs : ((existing && existing.lockedUntil > nowMs) ? existing.lockedUntil : 0);
  const record = { attempts, lockedUntil, updatedAtMs: nowMs, ...buildTtlFields(ttlMs, nowMs) };
  if (fallbackMap) fallbackMap.set(key, record);
  return { ...record, locked: lockedUntil > nowMs, backend: 'memory' };
}

/**
 * Clear lockout state for a key after successful verification.
 */
async function clearLockoutState({
  db = null,
  redisClient = null,
  collection = DEFAULT_COLLECTIONS.AUTH_LOCKOUTS,
  key,
  fallbackMap = null
}) {
  const safeId = getSafeDocId(key);
  const redis = resolveRedisClient(redisClient);
  const firestore = resolveFirestoreDb(db);

  if (redis && typeof redis.del === 'function') {
    await redis.del(`lockout:${collection}:${safeId}`);
  }
  if (firestore) {
    await firestore.collection(collection).doc(safeId).delete();
  }
  if (fallbackMap) {
    fallbackMap.delete(key);
  }
  return true;
}

/**
 * Ephemeral TTL document helpers (e.g., email OTP verification codes).
 */
async function setEphemeralDoc({
  db = null,
  redisClient = null,
  collection = DEFAULT_COLLECTIONS.EMAIL_OTPS,
  key,
  data,
  ttlMs = 10 * 60 * 1000,
  nowMs = Date.now(),
  fallbackMap = null
}) {
  const safeId = getSafeDocId(key);
  const payload = {
    ...data,
    keyHash: safeId,
    updatedAtMs: nowMs,
    ...buildTtlFields(ttlMs, nowMs)
  };
  const redis = resolveRedisClient(redisClient);
  const firestore = resolveFirestoreDb(db);

  if (redis && typeof redis.setex === 'function') {
    await redis.setex(`eph:${collection}:${safeId}`, Math.max(1, Math.ceil(ttlMs / 1000)), JSON.stringify(payload));
    return { stored: true, backend: 'redis', payload };
  }
  if (firestore) {
    await firestore.collection(collection).doc(safeId).set(payload);
    return { stored: true, backend: 'firestore', payload };
  }
  if (fallbackMap) {
    fallbackMap.set(key, payload);
  }
  return { stored: true, backend: 'memory', payload };
}

async function getEphemeralDoc({
  db = null,
  redisClient = null,
  collection = DEFAULT_COLLECTIONS.EMAIL_OTPS,
  key,
  nowMs = Date.now(),
  fallbackMap = null
}) {
  const safeId = getSafeDocId(key);
  const redis = resolveRedisClient(redisClient);
  const firestore = resolveFirestoreDb(db);

  if (redis && typeof redis.get === 'function') {
    const raw = await redis.get(`eph:${collection}:${safeId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.expiresAtMs && parsed.expiresAtMs <= nowMs) return null;
    return parsed;
  }
  if (firestore) {
    const snap = await firestore.collection(collection).doc(safeId).get();
    if (!snap || !snap.exists) return null;
    const parsed = snap.data() || {};
    if (parsed.expiresAtMs && parsed.expiresAtMs <= nowMs) return null;
    return parsed;
  }
  const entry = fallbackMap ? fallbackMap.get(key) : null;
  if (!entry) return null;
  if (entry.expiresAtMs && entry.expiresAtMs <= nowMs) {
    fallbackMap.delete(key);
    return null;
  }
  return entry;
}

async function deleteEphemeralDoc({
  db = null,
  redisClient = null,
  collection = DEFAULT_COLLECTIONS.EMAIL_OTPS,
  key,
  fallbackMap = null
}) {
  const safeId = getSafeDocId(key);
  const redis = resolveRedisClient(redisClient);
  const firestore = resolveFirestoreDb(db);

  if (redis && typeof redis.del === 'function') {
    await redis.del(`eph:${collection}:${safeId}`);
  }
  if (firestore) {
    await firestore.collection(collection).doc(safeId).delete();
  }
  if (fallbackMap) {
    fallbackMap.delete(key);
  }
  return true;
}

module.exports = {
  DEFAULT_COLLECTIONS,
  getSafeDocId,
  buildTtlFields,
  resolveFirestoreDb,
  resolveRedisClient,
  checkAndRecordSlidingWindow,
  getLockoutState,
  recordLockoutFailure,
  clearLockoutState,
  setEphemeralDoc,
  getEphemeralDoc,
  deleteEphemeralDoc
};
