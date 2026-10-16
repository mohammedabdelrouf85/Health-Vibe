#!/usr/bin/env node
/**
 * Health Vibe AI - Horizontal Scaling & Load Balancing Architecture Validator
 *
 * Verifies:
 * 1. Nginx upstream clustering (least_conn, keepalive pool, failover retries).
 * 2. Multi-Core ClusterManager lifecycle (worker spawning, rolling restarts, crash limiter).
 * 3. DistributedStateService mutual exclusion locks and distributed cache.
 * 4. Docker compose scaling overlay configuration (replicas, resource quotas).
 */

'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '..');

console.log('\n============================================================');
console.log('⚖️  Health Vibe AI: Horizontal Scaling & Load Balancing Audit');
console.log('============================================================\n');

let totalChecks = 0;
let passedChecks = 0;

function check(title, fn) {
  totalChecks++;
  try {
    fn();
    console.log(`  ✅ [${title}]: PASSED`);
    passedChecks++;
  } catch (err) {
    console.error(`  ❌ [${title}]: FAILED - ${err.message}`);
    process.exitCode = 1;
  }
}

// -----------------------------------------------------------------------------
// [1/4] Upstream Load Balancer & Connection Pooling
// -----------------------------------------------------------------------------
console.log('[1/4] Validating Load Balancer Upstream Clusters & Failover Invariants...');

check('nginx_upstream_clusters', () => {
  const confPath = path.join(ROOT_DIR, 'deployments', 'docker', 'nginx.conf');
  assert.ok(fs.existsSync(confPath), 'deployments/docker/nginx.conf must exist');
  const conf = fs.readFileSync(confPath, 'utf8');

  assert.ok(conf.includes('upstream backend_cluster'), 'Must define upstream backend_cluster');
  assert.ok(conf.includes('upstream ml_cluster'), 'Must define upstream ml_cluster');
  assert.ok(conf.includes('least_conn'), 'Must configure least_conn load balancing algorithm');
  assert.ok(conf.includes('keepalive 64') || conf.includes('keepalive'), 'Must configure keepalive connection pool');
  assert.ok(conf.includes('proxy_next_upstream'), 'Must configure proxy_next_upstream failover');
});

check('nginx_dedicated_lb_conf', () => {
  const lbPath = path.join(ROOT_DIR, 'deployments', 'docker', 'nginx-lb.conf');
  assert.ok(fs.existsSync(lbPath), 'deployments/docker/nginx-lb.conf must exist');
  const lb = fs.readFileSync(lbPath, 'utf8');

  assert.ok(lb.includes('proxy_pass http://backend_cluster/api/'), 'nginx-lb.conf must proxy to backend_cluster');
  assert.ok(lb.includes('proxy_pass http://ml_cluster/api/v1/'), 'nginx-lb.conf must proxy to ml_cluster');
  assert.ok(lb.includes('limit_req_zone'), 'Must configure rate limiting zone for flood prevention');
  assert.ok(lb.includes('proxy_set_header Connection ""'), 'Must clear Connection header for HTTP/1.1 keepalive');
});

// -----------------------------------------------------------------------------
// [2/4] Multi-Core Cluster Manager
// -----------------------------------------------------------------------------
console.log('\n[2/4] Validating Node.js Multi-Core Cluster Manager & Auto-Healing...');

check('cluster_manager_module', () => {
  const clusterPath = path.join(ROOT_DIR, 'backend', 'scaling', 'cluster-manager.js');
  assert.ok(fs.existsSync(clusterPath), 'backend/scaling/cluster-manager.js must exist');

  const { ClusterManager } = require(clusterPath);
  assert.ok(typeof ClusterManager === 'function', 'ClusterManager must be an instantiable class');

  const cm = new ClusterManager({ workerCount: 3, gracePeriodMs: 5000 });
  assert.equal(cm.workerCount, 3, 'Worker count must be configured');
  assert.equal(typeof cm.startMaster, 'function', 'Must have startMaster method');
  assert.equal(typeof cm.rollingRestart, 'function', 'Must have rollingRestart method');
  assert.equal(typeof cm.shutdown, 'function', 'Must have shutdown method');
  assert.equal(typeof cm.getClusterStatus, 'function', 'Must have getClusterStatus method');

  const status = cm.getClusterStatus();
  assert.ok(status.targetWorkerCount === 3, 'Status must reflect targetWorkerCount');
  assert.ok(status.cpuCores >= 1, 'Status must report CPU cores');
});

// -----------------------------------------------------------------------------
// [3/4] Distributed State & Concurrency Governor
// -----------------------------------------------------------------------------
console.log('\n[3/4] Validating Distributed State & Concurrency Governor (Redlock)...');

check('distributed_state_lock_and_concurrency', async () => {
  const statePath = path.join(ROOT_DIR, 'backend', 'scaling', 'distributed-state-service.js');
  assert.ok(fs.existsSync(statePath), 'backend/scaling/distributed-state-service.js must exist');

  const { DistributedStateService } = require(statePath);
  const dss = new DistributedStateService();

  // Test Lock Acquisition
  const lock1 = await dss.acquireLock('appointment:slot:2026-10-18', 2000);
  assert.equal(lock1.acquired, true, 'Lock must be acquired on free resource');
  assert.ok(lock1.token, 'Must return cryptographically safe lock token');

  // Test Lock Conflict (Mutual Exclusion)
  const lock2 = await dss.acquireLock('appointment:slot:2026-10-18', 2000);
  assert.equal(lock2.acquired, false, 'Lock must be denied on busy resource');

  // Test Wrong Token Release
  const wrongRelease = await dss.releaseLock(lock1.lockKey, 'invalid-token-123');
  assert.equal(wrongRelease, false, 'Release must fail on invalid token');

  // Test Correct Token Release
  const validRelease = await dss.releaseLock(lock1.lockKey, lock1.token);
  assert.equal(validRelease, true, 'Release must succeed on owner token');

  // Test Re-acquisition after release
  const lock3 = await dss.acquireLock('appointment:slot:2026-10-18', 2000);
  assert.equal(lock3.acquired, true, 'Resource must be acquirable after clean release');
  await dss.releaseLock(lock3.lockKey, lock3.token);

  // Test Distributed Counter
  const count1 = await dss.increment('counter:active_patients', 5);
  assert.equal(count1, 5, 'Counter increment must equal 5');

  dss.destroy();
});

// -----------------------------------------------------------------------------
// [4/4] Docker Compose Horizontal Scaling Overlay
// -----------------------------------------------------------------------------
console.log('\n[4/4] Validating Docker Compose Horizontal Scaling Overlay...');

check('docker_compose_scaling_overlay', () => {
  const scalingYmlPath = path.join(ROOT_DIR, 'docker-compose.scaling.yml');
  assert.ok(fs.existsSync(scalingYmlPath), 'docker-compose.scaling.yml must exist');
  const yml = fs.readFileSync(scalingYmlPath, 'utf8');

  assert.ok(yml.includes('replicas: 3'), 'backend-node must be configured with 3 replicas');
  assert.ok(yml.includes('replicas: 2'), 'ml-service must be configured with 2 replicas');
  assert.ok(yml.includes('nginx-lb.conf'), 'frontend must mount nginx-lb.conf');
  assert.ok(yml.includes('limits:'), 'Must specify resource limits for scaled services');
});

console.log('\n============================================================');
if (passedChecks === totalChecks) {
  console.log(`🎉 Horizontal Scaling Architecture Audit: 100% PASSED (${passedChecks}/${totalChecks} Checks)`);
  console.log('   Nginx Upstream Pooling, Multi-Core Clustering & Distributed Locking Verified.');
} else {
  console.error(`❌ Audit Failed: ${totalChecks - passedChecks} checks did not pass.`);
  process.exit(1);
}
console.log('============================================================\n');
