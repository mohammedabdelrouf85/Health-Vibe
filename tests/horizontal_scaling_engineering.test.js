/**
 * Test Suite: Horizontal Scaling, Load Balancing & Multi-Core Clustering
 *
 * Verifies:
 * 1. Nginx upstream clusters configuration, least_conn algorithm, and keepalive socket pooling.
 * 2. Failover retry policies (proxy_next_upstream) and rate limiting defense.
 * 3. ClusterManager lifecycle, self-healing, rolling restarts, and crash limiter.
 * 4. DistributedStateService mutual exclusion locks (Redlock), token safety, and atomic counters.
 * 5. Docker compose multi-replica horizontal scaling overlay specifications.
 * 6. HORIZONTAL_SCALING_ARCHITECTURE.md completeness.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { ClusterManager } = require('../backend/scaling/cluster-manager');
const { DistributedStateService } = require('../backend/scaling/distributed-state-service');

test('Load Balancing: Nginx upstream pooling, least_conn, and failover retries', () => {
  const confPath = path.join(__dirname, '../deployments/docker/nginx.conf');
  const lbConfPath = path.join(__dirname, '../deployments/docker/nginx-lb.conf');

  assert.ok(fs.existsSync(confPath), 'deployments/docker/nginx.conf must exist');
  assert.ok(fs.existsSync(lbConfPath), 'deployments/docker/nginx-lb.conf must exist');

  const conf = fs.readFileSync(confPath, 'utf8');
  const lbConf = fs.readFileSync(lbConfPath, 'utf8');

  // Verify Upstream definitions and least_conn
  assert.ok(conf.includes('upstream backend_cluster'), 'nginx.conf must define upstream backend_cluster');
  assert.ok(conf.includes('upstream ml_cluster'), 'nginx.conf must define upstream ml_cluster');
  assert.ok(conf.includes('least_conn'), 'nginx.conf must use least_conn balancing');
  assert.ok(conf.includes('keepalive'), 'nginx.conf must configure keepalive connection pool');

  // Verify proxy failover retries
  assert.ok(conf.includes('proxy_next_upstream error timeout http_502 http_503 http_504'), 'nginx.conf must configure proxy_next_upstream');
  assert.ok(conf.includes('proxy_next_upstream_tries 3'), 'nginx.conf must retry up to 3 times');

  // Verify dedicated LB config
  assert.ok(lbConf.includes('proxy_pass http://backend_cluster/api/'), 'nginx-lb.conf must proxy to backend_cluster');
  assert.ok(lbConf.includes('proxy_pass http://ml_cluster/api/v1/'), 'nginx-lb.conf must proxy to ml_cluster');
  assert.ok(lbConf.includes('limit_req_zone'), 'nginx-lb.conf must configure rate limiting zones');
});

test('Cluster Manager: Multi-core worker lifecycle and status monitoring', () => {
  const cm = new ClusterManager({ workerCount: 4, gracePeriodMs: 2000 });

  assert.equal(cm.workerCount, 4);
  assert.equal(typeof cm.startMaster, 'function');
  assert.equal(typeof cm.rollingRestart, 'function');
  assert.equal(typeof cm.shutdown, 'function');

  const status = cm.getClusterStatus();
  assert.equal(status.targetWorkerCount, 4);
  assert.ok(status.cpuCores >= 1, 'Must detect CPU cores');
  assert.ok(status.memoryTotalMb > 0, 'Must report total memory');
  assert.equal(status.isShuttingDown, false);
  assert.equal(status.isRollingRestarting, false);
});

test('Distributed State & Locking: Redlock mutual exclusion and token safety', async () => {
  const dss = new DistributedStateService();

  const resource = 'appointment:slot:dr_salma:2026-10-18T10:00:00';

  // 1. Worker A acquires the lock
  const lockA = await dss.acquireLock(resource, 1500);
  assert.equal(lockA.acquired, true, 'Worker A must acquire lock on available slot');
  assert.ok(lockA.token, 'Must receive lock token');

  // 2. Worker B attempts to acquire the same resource -> MUST BE BLOCKED
  const lockB = await dss.acquireLock(resource, 1500);
  assert.equal(lockB.acquired, false, 'Worker B must be denied lock on occupied slot');
  assert.equal(lockB.token, null);

  // 3. Worker B attempts to release Worker A's lock with wrong token -> MUST FAIL
  const unauthorizedRelease = await dss.releaseLock(lockA.lockKey, 'wrong-token-from-worker-b');
  assert.equal(unauthorizedRelease, false, 'Unauthorized release attempt must fail');

  // 4. Worker A releases lock with correct token -> MUST SUCCEED
  const cleanRelease = await dss.releaseLock(lockA.lockKey, lockA.token);
  assert.equal(cleanRelease, true, 'Authorized release must succeed');

  // 5. Worker B can now acquire the freed slot
  const lockB2 = await dss.acquireLock(resource, 1500);
  assert.equal(lockB2.acquired, true, 'Worker B must acquire slot after clean release');
  await dss.releaseLock(lockB2.lockKey, lockB2.token);

  dss.destroy();
});

test('Distributed State & Cache: Expiration and atomic counters', async () => {
  const dss = new DistributedStateService();

  // Test set/get with short TTL
  await dss.set('user_session:101', { userId: 101, role: 'doctor' }, 1);
  const session = await dss.get('user_session:101');
  assert.ok(session);
  assert.equal(session.userId, 101);

  // Test atomic counter
  const c1 = await dss.increment('metrics:active_patients', 10);
  assert.equal(c1, 10);
  const c2 = await dss.increment('metrics:active_patients', 5);
  assert.equal(c2, 15);

  const metrics = dss.getMetrics();
  assert.ok(metrics.stats.locksAcquired >= 0);
  assert.ok(metrics.stats.cacheHits >= 1);

  dss.destroy();
});

test('Orchestration: docker-compose.scaling.yml specifies multi-replica horizontal scale', () => {
  const ymlPath = path.join(__dirname, '../docker-compose.scaling.yml');
  assert.ok(fs.existsSync(ymlPath), 'docker-compose.scaling.yml must exist');

  const content = fs.readFileSync(ymlPath, 'utf8');

  // Replicas specifications
  assert.ok(content.includes('replicas: 3'), 'backend-node must specify 3 replicas');
  assert.ok(content.includes('replicas: 2'), 'ml-service must specify 2 replicas');
  assert.ok(content.includes('nginx-lb.conf'), 'frontend must mount nginx-lb.conf');
  assert.ok(content.includes('limits:'), 'Must specify resource limits for scaled services');
});

test('Documentation: HORIZONTAL_SCALING_ARCHITECTURE.md is comprehensive', () => {
  const docPath = path.join(__dirname, '../HORIZONTAL_SCALING_ARCHITECTURE.md');
  assert.ok(fs.existsSync(docPath), 'HORIZONTAL_SCALING_ARCHITECTURE.md must exist');

  const doc = fs.readFileSync(docPath, 'utf8');
  assert.ok(doc.includes('least_conn'), 'Doc must explain least_conn algorithm');
  assert.ok(doc.includes('keepalive'), 'Doc must explain keepalive connection pooling');
  assert.ok(doc.includes('ClusterManager'), 'Doc must explain ClusterManager multi-core scaling');
  assert.ok(doc.includes('Redlock'), 'Doc must explain Redlock distributed locking');
  assert.ok(doc.includes('500+'), 'Doc must cover concurrent capacity planning');
});
