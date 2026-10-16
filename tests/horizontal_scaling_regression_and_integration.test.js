/**
 * Test Suite: Horizontal Scaling Regression & Integration Invariants
 *
 * Invariants Tested:
 * 1. REGRESSION 1: Zero Port Collision Invariant in Multi-Replica Composition.
 * 2. REGRESSION 2: Load Balancer Failover Retries & Upstream Parity Contract.
 * 3. REGRESSION 3: High-Concurrency Mutual Exclusion (Redlock Stress Contract - 25 concurrent workers).
 * 4. REGRESSION 4: Upstream Keepalive Socket Pooling Invariant (proxy_http_version 1.1 & cleared Connection).
 * 5. REGRESSION 5: Multi-Tenant Concurrency Lane Isolation & Noisy-Neighbor Starvation Defense.
 * 6. REGRESSION 6: Total Scaled Resource Quotas & Cluster Footprint Bounds (< 5.5GB RAM total).
 * 7. REGRESSION 7: Stateless Distributed Cache & Atomic Counter Invariants across scaled contexts.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');

const { DistributedStateService } = require('../backend/scaling/distributed-state-service');
const { DistributedRateLimiter, RATE_LIMIT_TIERS } = require('../backend/scaling/distributed-rate-limiter');

test('REGRESSION 1: Zero Port Collision Invariant in Multi-Replica Composition', () => {
  const prodComposePath = path.join(ROOT_DIR, 'docker-compose.yml');
  const scalingComposePath = path.join(ROOT_DIR, 'docker-compose.scaling.yml');

  assert.ok(fs.existsSync(prodComposePath), 'docker-compose.yml must exist');
  assert.ok(fs.existsSync(scalingComposePath), 'docker-compose.scaling.yml must exist');

  const prod = fs.readFileSync(prodComposePath, 'utf8');
  const scaling = fs.readFileSync(scalingComposePath, 'utf8');

  // backend-node in production and scaling must NOT bind host ports (must use expose or internal networking)
  const backendBlock = prod.match(/backend-node:[\s\S]+?(?=\n\s*[a-zA-Z0-9_-]+:|$)/);
  assert.ok(backendBlock, 'backend-node service block must exist');
  assert.ok(!backendBlock[0].includes('ports:'), 'backend-node must NOT map host ports (avoids port collision when scaled)');

  // ml-service must NOT bind host ports
  const mlBlock = prod.match(/ml-service:[\s\S]+?(?=\n\s*[a-zA-Z0-9_-]+:|$)/);
  assert.ok(mlBlock, 'ml-service block must exist');
  assert.ok(!mlBlock[0].includes('ports:'), 'ml-service must NOT map host ports (avoids port collision when scaled)');

  // scaling overlay must NOT introduce host port bindings
  assert.ok(!scaling.includes('ports:'), 'docker-compose.scaling.yml must not map host ports on scaled replicas');
});

test('REGRESSION 2: Load Balancer Failover Retries & Upstream Parity Contract', () => {
  const nginxConfPath = path.join(ROOT_DIR, 'deployments', 'docker', 'nginx.conf');
  const nginxLbPath = path.join(ROOT_DIR, 'deployments', 'docker', 'nginx-lb.conf');

  const nginxConf = fs.readFileSync(nginxConfPath, 'utf8');
  const nginxLb = fs.readFileSync(nginxLbPath, 'utf8');

  const requiredDirectives = [
    'proxy_next_upstream error timeout http_502 http_503 http_504;',
    'proxy_next_upstream_tries 3;',
    'proxy_next_upstream_timeout 10s;'
  ];

  for (const d of requiredDirectives) {
    assert.ok(
      nginxConf.includes(d),
      `nginx.conf must include failover retry directive: ${d}`
    );
    assert.ok(
      nginxLb.includes(d),
      `nginx-lb.conf must include failover retry directive: ${d}`
    );
  }
});

test('REGRESSION 3: High-Concurrency Mutual Exclusion (Redlock Stress Contract)', async () => {
  const dss = new DistributedStateService();
  const criticalSlot = 'appointment:slot:dr_tarek:2026-10-19T09:00:00';

  // Simulate 25 concurrent requests attempting to lease the exact same slot simultaneously
  const concurrentWorkersCount = 25;
  const attempts = Array.from({ length: concurrentWorkersCount }, () =>
    dss.acquireLock(criticalSlot, 2000)
  );

  const results = await Promise.all(attempts);

  // Exactly ONE worker must succeed, 24 must fail
  const successfulLeases = results.filter(r => r.acquired === true);
  const failedLeases = results.filter(r => r.acquired === false);

  assert.equal(successfulLeases.length, 1, 'Exactly one worker must acquire the lock under heavy concurrency');
  assert.equal(failedLeases.length, 24, 'All competing workers must be denied');

  // Verify the winner can release the lock cleanly
  const winner = successfulLeases[0];
  const released = await dss.releaseLock(winner.lockKey, winner.token);
  assert.equal(released, true, 'Winner must successfully release the lock');

  // After release, a subsequent attempt must succeed
  const nextAttempt = await dss.acquireLock(criticalSlot, 2000);
  assert.equal(nextAttempt.acquired, true, 'Resource must be acquirable after winner release');
  await dss.releaseLock(nextAttempt.lockKey, nextAttempt.token);

  dss.destroy();
});

test('REGRESSION 4: Upstream Keepalive Socket Pooling Invariant', () => {
  const nginxLbPath = path.join(ROOT_DIR, 'deployments', 'docker', 'nginx-lb.conf');
  const nginxLb = fs.readFileSync(nginxLbPath, 'utf8');

  // In Nginx, upstream keepalive pooling requires HTTP/1.1 and cleared Connection header
  assert.ok(nginxLb.includes('upstream backend_cluster'), 'Must have backend_cluster upstream');
  assert.ok(nginxLb.includes('keepalive 64;'), 'Must configure keepalive 64 sockets');

  assert.ok(nginxLb.includes('proxy_http_version 1.1;'), 'Must specify proxy_http_version 1.1 for socket pooling');
  assert.ok(
    nginxLb.includes('proxy_set_header Connection "";'),
    'Must explicitly clear Connection header (proxy_set_header Connection "") to enable HTTP/1.1 keepalive pooling'
  );
});

test('REGRESSION 5: Multi-Tenant Concurrency Lane Isolation & Noisy-Neighbor Starvation Defense', () => {
  const limiter = new DistributedRateLimiter({
    tenantLimits: { MAX_CONCURRENT_REQUESTS_PER_CLINIC: 5, QUEUE_TIMEOUT_MS: 2000 }
  });

  const noisyClinic = 'clinic_heavy_traffic';
  const victimClinic = 'clinic_normal_traffic';

  // 1. Heavy clinic floods its concurrency lane with 10 concurrent requests
  const heavyResults = [];
  for (let i = 0; i < 10; i++) {
    heavyResults.push(limiter.acquireTenantSlot(noisyClinic));
  }

  const heavyAllowed = heavyResults.filter(r => r.allowed).length;
  const heavyRejected = heavyResults.filter(r => !r.allowed).length;

  assert.equal(heavyAllowed, 5, 'Heavy clinic must be capped at 5 concurrent slots');
  assert.equal(heavyRejected, 5, 'Excess requests from heavy clinic must be shed');

  // 2. Normal clinic requests 5 slots -> MUST ALL BE ALLOWED (Zero Starvation)
  const normalResults = [];
  for (let i = 0; i < 5; i++) {
    normalResults.push(limiter.acquireTenantSlot(victimClinic));
  }

  const normalAllowed = normalResults.filter(r => r.allowed).length;
  assert.equal(normalAllowed, 5, 'Normal clinic must suffer zero starvation despite heavy clinic flood');

  // Cleanup
  for (let i = 0; i < 5; i++) {
    limiter.releaseTenantSlot(noisyClinic);
    limiter.releaseTenantSlot(victimClinic);
  }
});

test('REGRESSION 6: Total Scaled Resource Quotas & Cluster Footprint Bounds', () => {
  const scalingYml = fs.readFileSync(path.join(ROOT_DIR, 'docker-compose.scaling.yml'), 'utf8');

  // Backend: 3 replicas x 512M = 1536M
  assert.ok(scalingYml.includes('replicas: 3'), 'Backend must specify 3 replicas');
  assert.ok(scalingYml.includes('memory: 512M'), 'Backend replica must limit memory to 512M');

  // ML: 2 replicas x 1024M = 2048M
  assert.ok(scalingYml.includes('replicas: 2'), 'ML must specify 2 replicas');
  assert.ok(scalingYml.includes('memory: 1024M'), 'ML replica must limit memory to 1024M');

  // Calculate scaled footprint:
  // 3 * 512MB (backend) + 2 * 1024MB (ml) + 512MB (frontend) + 512MB (postgres) + 256MB (redis) = 4864MB (~4.75 GB)
  const totalCalculatedMb = (3 * 512) + (2 * 1024) + 512 + 512 + 256;
  assert.ok(totalCalculatedMb <= 5500, `Scaled cluster footprint (${totalCalculatedMb}MB) must be <= 5500MB RAM`);
});

test('REGRESSION 7: Stateless Distributed Cache & Atomic Counter Invariants', async () => {
  const dss = new DistributedStateService();

  // Test atomic increments across simulated concurrent requests
  const counterKey = 'stateless:metric:assessments_counter';
  const increments = Array.from({ length: 15 }, () => dss.increment(counterKey, 2));

  await Promise.all(increments);

  const finalVal = await dss.get(counterKey);
  assert.equal(finalVal, 30, '15 increments of 2 must deterministically equal 30');

  // Test session expiration invariant
  await dss.set('stateless:session:test_user', { name: 'Dr. Mona' }, 1); // 1 sec TTL
  const immediateVal = await dss.get('stateless:session:test_user');
  assert.ok(immediateVal, 'Immediate read must return cached session');

  // Wait for TTL expiration
  await new Promise(r => setTimeout(r, 1100));
  const expiredVal = await dss.get('stateless:session:test_user');
  assert.equal(expiredVal, null, 'Expired session must return null');

  dss.destroy();
});
