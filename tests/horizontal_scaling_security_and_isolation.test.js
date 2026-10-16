/**
 * Test Suite: Horizontal Scaling Security, Encryption & Multi-Tenant Isolation
 *
 * Verifies:
 * 1. Load Balancer In-Transit Encryption & RFC 8446 TLS 1.2/1.3 ciphers.
 * 2. 2-Year HSTS enforcement with subdomains and preload.
 * 3. Reverse proxy header sanitization (strip X-Original-URL, X-Rewrite-URL, hide X-Powered-By, Server).
 * 4. DDoS mitigation & rate-limiting zones (api_rate_limit, ml_rate_limit, addr_conn_limit).
 * 5. DistributedRateLimiter:
 *    - Role-based tier resolution (Clinical Staff, Patient, Anonymous).
 *    - Rate limit window evaluation and HTTP 429 behavior.
 *    - Multi-tenant concurrency lanes (Max 50 active requests per clinic).
 * 6. Cryptographic lock token integrity:
 *    - 32-byte cryptographically safe random tokens.
 *    - Timing-safe comparison (crypto.timingSafeEqual) on release.
 * 7. Tenant-scoped Redlock isolation:
 *    - Clinic A lock does not block Clinic B for same resource name.
 * 8. Zero-Trust network segregation and kernel hardening in docker-compose.scaling.yml.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { DistributedStateService } = require('../backend/scaling/distributed-state-service');
const { DistributedRateLimiter, RATE_LIMIT_TIERS } = require('../backend/scaling/distributed-rate-limiter');

test('Scaling Security: Nginx Load Balancer enforces TLS 1.2/1.3, HSTS, and cipher hardening', () => {
  const lbConfPath = path.join(__dirname, '../deployments/docker/nginx-lb.conf');
  assert.ok(fs.existsSync(lbConfPath), 'nginx-lb.conf must exist');

  const conf = fs.readFileSync(lbConfPath, 'utf8');

  // Verify TLS protocols
  assert.ok(conf.includes('ssl_protocols TLSv1.2 TLSv1.3;'), 'Must enforce TLSv1.2 and TLSv1.3');
  assert.ok(conf.includes('ssl_prefer_server_ciphers on;'), 'Must prefer server ciphers');
  assert.ok(conf.includes('ECDHE-ECDSA-AES256-GCM-SHA384'), 'Must support PFS AEAD ciphers');

  // Verify HSTS
  assert.ok(
    conf.includes('Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"'),
    'Must enforce 2-year HSTS with preload'
  );
});

test('Scaling Security: Reverse proxy header sanitization & spoofing defenses', () => {
  const lbConf = fs.readFileSync(path.join(__dirname, '../deployments/docker/nginx-lb.conf'), 'utf8');

  // Strip rewrite and original URL headers
  assert.ok(lbConf.includes('proxy_set_header X-Original-URL "";'), 'Must strip X-Original-URL');
  assert.ok(lbConf.includes('proxy_set_header X-Rewrite-URL "";'), 'Must strip X-Rewrite-URL');

  // Hide server fingerprinting headers
  assert.ok(lbConf.includes('proxy_hide_header X-Powered-By;'), 'Must hide X-Powered-By');
  assert.ok(lbConf.includes('proxy_hide_header Server;'), 'Must hide Server header');
});

test('Scaling Security: DDoS mitigation & rate-limiting zones in Load Balancer', () => {
  const lbConf = fs.readFileSync(path.join(__dirname, '../deployments/docker/nginx-lb.conf'), 'utf8');

  assert.ok(lbConf.includes('limit_req_zone $binary_remote_addr zone=api_rate_limit:10m rate=100r/s;'), 'Must define api_rate_limit');
  assert.ok(lbConf.includes('limit_req_zone $binary_remote_addr zone=ml_rate_limit:10m rate=30r/s;'), 'Must define ml_rate_limit');
  assert.ok(lbConf.includes('limit_conn_zone $binary_remote_addr zone=addr_conn_limit:10m;'), 'Must define addr_conn_limit');

  assert.ok(lbConf.includes('limit_req zone=api_rate_limit burst=50 nodelay;'), 'Must apply rate limit to /api/');
  assert.ok(lbConf.includes('limit_req zone=ml_rate_limit burst=20 nodelay;'), 'Must apply rate limit to /api/v1/');
});

test('Scaling Security: DistributedRateLimiter resolves tiers and enforces limits', async () => {
  const limiter = new DistributedRateLimiter();

  // 1. Tier Resolution
  const anonTier = limiter.resolveTier({});
  assert.equal(anonTier.name, 'ANONYMOUS_PUBLIC');

  const doctorTier = limiter.resolveTier({ user: { role: 'doctor' } });
  assert.equal(doctorTier.name, 'CLINICAL_STAFF');

  const patientTier = limiter.resolveTier({ user: { role: 'patient' } });
  assert.equal(patientTier.name, 'PATIENT_AUTHENTICATED');

  // 2. Rate limit checking
  const testId = `test_ip_${Date.now()}`;
  const r1 = await limiter.checkRateLimit(testId, RATE_LIMIT_TIERS.ANONYMOUS_PUBLIC);
  assert.equal(r1.allowed, true);
  assert.equal(r1.currentCount, 1);
  assert.ok(r1.remaining > 0);
  assert.ok(r1.resetSeconds > 0);
});

test('Scaling Security: Multi-tenant concurrency governor isolates clinics and prevents starvation', () => {
  const limiter = new DistributedRateLimiter({
    tenantLimits: { MAX_CONCURRENT_REQUESTS_PER_CLINIC: 3, QUEUE_TIMEOUT_MS: 1000 }
  });

  const clinicA = 'clinic_cairo_north';
  const clinicB = 'clinic_alex_sea';

  // Acquire slots for Clinic A up to limit
  assert.equal(limiter.acquireTenantSlot(clinicA).allowed, true);
  assert.equal(limiter.acquireTenantSlot(clinicA).allowed, true);
  assert.equal(limiter.acquireTenantSlot(clinicA).allowed, true);

  // 4th slot for Clinic A -> MUST BE REJECTED
  const rejectedA = limiter.acquireTenantSlot(clinicA);
  assert.equal(rejectedA.allowed, false, 'Clinic A must be blocked when exceeding tenant concurrency lane');

  // Clinic B -> MUST NOT BE BLOCKED (Complete Tenant Isolation)
  const allowedB = limiter.acquireTenantSlot(clinicB);
  assert.equal(allowedB.allowed, true, 'Clinic B must have its own isolated concurrency lane');

  // Release slot for Clinic A
  limiter.releaseTenantSlot(clinicA);
  assert.equal(limiter.acquireTenantSlot(clinicA).allowed, true, 'Clinic A can acquire slot after release');
});

test('Scaling Security: Timing-safe token verification & Tenant-isolated Redlock', async () => {
  const dss = new DistributedStateService();

  // 1. Acquire tenant-scoped lock for Clinic 1
  const lockClinic1 = await dss.acquireTenantLock('clinic_100', 'patient:pt_555:assessment', 3000);
  assert.equal(lockClinic1.acquired, true);
  assert.ok(lockClinic1.token.length >= 64, 'Token must be at least 32 bytes (64 hex characters)');

  // 2. Clinic 2 accessing same patient ID should have separate tenant namespace
  const lockClinic2 = await dss.acquireTenantLock('clinic_200', 'patient:pt_555:assessment', 3000);
  assert.equal(lockClinic2.acquired, true, 'Different clinic namespaces must not block each other');

  // 3. Timing-Safe Release Verification:
  // Tampered token of different length or content must fail safely
  const tamperedToken = '0'.repeat(lockClinic1.token.length);
  const releaseTampered = await dss.releaseLock(lockClinic1.lockKey, tamperedToken);
  assert.equal(releaseTampered, false, 'Tampered token must fail release');

  // Valid token release succeeds
  const releaseValid = await dss.releaseLock(lockClinic1.lockKey, lockClinic1.token);
  assert.equal(releaseValid, true, 'Valid token must succeed');

  dss.destroy();
});

test('Scaling Security: docker-compose.scaling.yml enforces kernel hardening and zero DB exposure', () => {
  const ymlPath = path.join(__dirname, '../docker-compose.scaling.yml');
  const yml = fs.readFileSync(ymlPath, 'utf8');

  // Cap drop ALL and no-new-privileges
  assert.ok(yml.includes('cap_drop:\n      - ALL'), 'All scaled services must drop ALL capabilities');
  assert.ok(yml.includes('security_opt:\n      - no-new-privileges:true'), 'All scaled services must enforce no-new-privileges');
  assert.ok(yml.includes('read_only: true'), 'All scaled services must enforce read_only: true');

  // Verify network isolation: ML service cannot reach data_isolated_tier
  const mlMatch = yml.match(/ml-service:[\s\S]+?(?=\n\s*[a-zA-Z0-9_-]+:|$)/);
  assert.ok(mlMatch, 'ml-service configuration must exist');
  assert.ok(!mlMatch[0].includes('data_isolated_tier'), 'ml-service must not access data_isolated_tier');

  // Verify frontend cannot reach data_isolated_tier
  const frontendMatch = yml.match(/frontend:[\s\S]+?(?=\n\s*[a-zA-Z0-9_-]+:|$)/);
  assert.ok(frontendMatch, 'frontend configuration must exist');
  assert.ok(!frontendMatch[0].includes('data_isolated_tier'), 'frontend must not access data_isolated_tier');
});
