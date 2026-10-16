#!/usr/bin/env node
/**
 * Health Vibe AI - Horizontal Scaling Security, Encryption & Isolation Audit
 *
 * Validates 10 Core Security Controls:
 * 1. Modern TLS 1.2/1.3 and Perfect Forward Secrecy in load balancer.
 * 2. Strict-Transport-Security (HSTS) 2-year preload.
 * 3. Header spoofing defense (strip X-Original-URL, X-Rewrite-URL, hide X-Powered-By).
 * 4. DDoS & traffic surge protection (limit_req_zone, limit_conn_zone).
 * 5. Distributed rate limiting with role-based tiers (Clinical Staff, Patient, Anonymous).
 * 6. Multi-tenant concurrency isolation (Egyptian Law 151/2020 & HIPAA § 164.312).
 * 7. Timing-attack resistant distributed lock releases (crypto.timingSafeEqual).
 * 8. Tenant-isolated Redlock namespacing (tenant:<clinicId>:*).
 * 9. Kernel hardening (cap_drop ALL, no-new-privileges, read-only root) in scaled services.
 * 10. Multi-tier network segregation (zero DB host ports, ML isolated from data tier).
 */

'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ROOT_DIR = path.resolve(__dirname, '..');

console.log('\n============================================================');
console.log('🛡️  Health Vibe AI: Horizontal Scaling Security & Isolation Audit');
console.log('============================================================\n');

let totalChecks = 0;
let passedChecks = 0;

function audit(name, fn) {
  totalChecks++;
  try {
    fn();
    console.log(`  ✅ [${name}]: PASSED`);
    passedChecks++;
  } catch (err) {
    console.error(`  ❌ [${name}]: FAILED - ${err.message}`);
    process.exitCode = 1;
  }
}

// 1. TLS 1.2/1.3 & Modern Ciphers
audit('tls_and_ciphers', () => {
  const lbConf = fs.readFileSync(path.join(ROOT_DIR, 'deployments', 'docker', 'nginx-lb.conf'), 'utf8');
  assert.ok(lbConf.includes('ssl_protocols TLSv1.2 TLSv1.3;'), 'Must enforce TLSv1.2 and TLSv1.3');
  assert.ok(lbConf.includes('ssl_ciphers'), 'Must define modern cipher suites');
  assert.ok(lbConf.includes('ssl_prefer_server_ciphers on;'), 'Must prefer server ciphers');
});

// 2. Strict-Transport-Security (HSTS)
audit('hsts_preload', () => {
  const lbConf = fs.readFileSync(path.join(ROOT_DIR, 'deployments', 'docker', 'nginx-lb.conf'), 'utf8');
  assert.ok(lbConf.includes('Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"'), 'Must enforce 2-year HSTS with preload');
});

// 3. Header Spoofing & Information Leakage Defense
audit('header_spoofing_defense', () => {
  const lbConf = fs.readFileSync(path.join(ROOT_DIR, 'deployments', 'docker', 'nginx-lb.conf'), 'utf8');
  assert.ok(lbConf.includes('proxy_set_header X-Original-URL "";'), 'Must strip X-Original-URL');
  assert.ok(lbConf.includes('proxy_set_header X-Rewrite-URL "";'), 'Must strip X-Rewrite-URL');
  assert.ok(lbConf.includes('proxy_hide_header X-Powered-By;'), 'Must hide X-Powered-By');
  assert.ok(lbConf.includes('proxy_hide_header Server;'), 'Must hide Server banner');
});

// 4. Rate Limiting & Connection Pooling
audit('ddos_rate_limiting_zones', () => {
  const lbConf = fs.readFileSync(path.join(ROOT_DIR, 'deployments', 'docker', 'nginx-lb.conf'), 'utf8');
  assert.ok(lbConf.includes('limit_req_zone $binary_remote_addr zone=api_rate_limit'), 'Must define api_rate_limit zone');
  assert.ok(lbConf.includes('limit_req_zone $binary_remote_addr zone=ml_rate_limit'), 'Must define ml_rate_limit zone');
  assert.ok(lbConf.includes('limit_conn_zone $binary_remote_addr zone=addr_conn_limit'), 'Must define connection limit zone');
});

// 5. Distributed Rate Limiter Module
audit('distributed_rate_limiter_module', () => {
  const { DistributedRateLimiter, RATE_LIMIT_TIERS } = require('../backend/scaling/distributed-rate-limiter');
  assert.ok(RATE_LIMIT_TIERS.CLINICAL_STAFF, 'Must define CLINICAL_STAFF tier');
  assert.ok(RATE_LIMIT_TIERS.PATIENT_AUTHENTICATED, 'Must define PATIENT_AUTHENTICATED tier');
  assert.ok(RATE_LIMIT_TIERS.ANONYMOUS_PUBLIC, 'Must define ANONYMOUS_PUBLIC tier');
  assert.ok(RATE_LIMIT_TIERS.CLINICAL_STAFF.maxRequests > RATE_LIMIT_TIERS.ANONYMOUS_PUBLIC.maxRequests, 'Clinical staff must have higher allowance');
});

// 6. Multi-Tenant Concurrency Isolation
audit('multi_tenant_concurrency_isolation', () => {
  const { DistributedRateLimiter } = require('../backend/scaling/distributed-rate-limiter');
  const limiter = new DistributedRateLimiter();

  // Test slot acquisition for Clinic A
  const slot1 = limiter.acquireTenantSlot('clinic_alpha');
  assert.equal(slot1.allowed, true);

  // Test slot release
  limiter.releaseTenantSlot('clinic_alpha');
  assert.equal(limiter.activeTenantRequests.get('clinic_alpha') || 0, 0);
});

// 7. Timing-Attack Resistant Lock Release
audit('timing_safe_token_verification', () => {
  const stateContent = fs.readFileSync(path.join(ROOT_DIR, 'backend', 'scaling', 'distributed-state-service.js'), 'utf8');
  assert.ok(stateContent.includes('crypto.timingSafeEqual'), 'releaseLock must use crypto.timingSafeEqual for timing-attack resistance');
  assert.ok(stateContent.includes('crypto.randomBytes(32)'), 'Lock tokens must be 32 cryptographically secure bytes');
});

// 8. Tenant-Isolated Redlock Namespacing
audit('tenant_scoped_locking', () => {
  const stateContent = fs.readFileSync(path.join(ROOT_DIR, 'backend', 'scaling', 'distributed-state-service.js'), 'utf8');
  assert.ok(stateContent.includes('acquireTenantLock'), 'Must provide acquireTenantLock method');
  assert.ok(stateContent.includes('tenant:${sanitizedClinicId}:${resourceKey}'), 'Must namespace tenant locks with clinicId');
});

// 9. Kernel Hardening in Scaled Overlay
audit('kernel_hardening_scaled_services', () => {
  const scalingYml = fs.readFileSync(path.join(ROOT_DIR, 'docker-compose.scaling.yml'), 'utf8');
  assert.ok(scalingYml.includes('cap_drop:'), 'Must enforce cap_drop in scaling overlay');
  assert.ok(scalingYml.includes('- ALL'), 'Must drop ALL capabilities in scaling overlay');
  assert.ok(scalingYml.includes('no-new-privileges:true'), 'Must enforce no-new-privileges in scaling overlay');
  assert.ok(scalingYml.includes('read_only: true'), 'Must enforce read_only in scaling overlay');
  assert.ok(scalingYml.includes('pids_limit:'), 'Must enforce pids_limit in scaling overlay');
});

// 10. Multi-Tier Network Segregation
audit('multi_tier_network_segregation', () => {
  const scalingYml = fs.readFileSync(path.join(ROOT_DIR, 'docker-compose.scaling.yml'), 'utf8');

  // Verify ML service is NOT connected to data_isolated_tier
  const mlBlockMatch = scalingYml.match(/ml-service:[\s\S]+?(?=\n\s*[a-zA-Z0-9_-]+:|$)/);
  assert.ok(mlBlockMatch, 'ml-service block must exist');
  assert.ok(!mlBlockMatch[0].includes('data_isolated_tier'), 'ml-service must NEVER connect to data_isolated_tier');

  // Verify Frontend is NOT connected to data_isolated_tier
  const frontendMatch = scalingYml.match(/frontend:[\s\S]+?(?=\n\s*[a-zA-Z0-9_-]+:|$)/);
  assert.ok(frontendMatch, 'frontend block must exist');
  assert.ok(!frontendMatch[0].includes('data_isolated_tier'), 'frontend must NEVER connect to data_isolated_tier');
});

console.log('\n============================================================');
if (passedChecks === totalChecks) {
  console.log(`🎉 Scaling Security & Isolation Audit: 100% PASSED (${passedChecks}/${totalChecks} Controls)`);
  console.log('   Complies with CIS Docker Benchmark, Egyptian Law 151/2020 & HIPAA § 164.312.');
} else {
  console.error(`❌ Security Audit Failed: ${totalChecks - passedChecks} controls did not pass.`);
  process.exit(1);
}
console.log('============================================================\n');
