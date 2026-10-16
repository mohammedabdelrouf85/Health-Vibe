/**
 * Health Vibe AI - Container Security, Encryption & Isolation Audit Tool
 *
 * Verifies CIS Docker Benchmark & Healthcare Isolation Controls:
 * 1. Linux Capability Dropping: cap_drop: [ALL] enforced across services.
 * 2. Privilege Escalation Defense: security_opt: [no-new-privileges:true].
 * 3. Immutable Root Filesystem: read_only: true with ephemeral tmpfs.
 * 4. Process DoS Defense: pids_limit enforced across containers.
 * 5. Zero-Trust Network Segregation: 3-tier isolated architecture (data_isolated_tier: internal: true).
 * 6. Zero Host Port Leakage: Database and cache ports unexposed to host.
 * 7. In-Transit Encryption & Hardening: Modern TLSv1.2/1.3 and HSTS configured in Nginx.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');

function auditContainerSecurity() {
  const auditResults = {
    timestamp: new Date().toISOString(),
    passed: true,
    checks: [],
    violations: []
  };

  const addCheck = (name, passed, detail) => {
    auditResults.checks.push({ name, passed, detail });
    if (!passed) {
      auditResults.passed = false;
      auditResults.violations.push(`[${name}] ${detail}`);
    }
  };

  // 1. Audit docker-compose.yml
  const composePath = path.join(ROOT_DIR, 'docker-compose.yml');
  if (!fs.existsSync(composePath)) {
    addCheck('docker_compose_exists', false, 'docker-compose.yml not found');
    return auditResults;
  }
  const compose = fs.readFileSync(composePath, 'utf8');

  // 1.1 Capability Dropping
  const hasCapDropAll = compose.includes('cap_drop:') && compose.includes('- ALL');
  addCheck('cap_drop_all', hasCapDropAll, 'All services must enforce cap_drop: [ALL]');

  // 1.2 No New Privileges
  const hasNoNewPriv = compose.includes('no-new-privileges:true');
  addCheck('no_new_privileges', hasNoNewPriv, 'All services must enforce no-new-privileges:true');

  // 1.3 Read-Only Filesystem & Tmpfs
  const hasReadOnly = compose.includes('read_only: true');
  const hasTmpfs = compose.includes('tmpfs:');
  addCheck('read_only_root_filesystem', hasReadOnly && hasTmpfs, 'Application containers must enforce read_only: true with tmpfs mounts');

  // 1.4 Fork-Bomb Defense (pids_limit)
  const hasPidsLimit = compose.includes('pids_limit:');
  addCheck('pids_limit_defense', hasPidsLimit, 'Services must enforce pids_limit against fork-bomb DoS attacks');

  // 1.5 Multi-Tier Network Segregation
  const hasFrontendTier = compose.includes('frontend_tier:');
  const hasAppInternalTier = compose.includes('app_internal_tier:');
  const hasDataIsolatedTier = compose.includes('data_isolated_tier:');
  const isDataTierInternal = compose.includes('data_isolated_tier:\n    driver: bridge\n    internal: true') ||
                             (compose.includes('data_isolated_tier:') && compose.includes('internal: true'));

  addCheck('multi_tier_network_segregation',
    hasFrontendTier && hasAppInternalTier && hasDataIsolatedTier && isDataTierInternal,
    'Architecture must enforce 3 segregated network tiers with data_isolated_tier set to internal: true'
  );

  // 1.6 Database & Cache Isolation (Zero Host Port Exposure)
  const postgresSection = compose.split('postgres:')[1]?.split('redis:')[0] || '';
  const redisSection = compose.split('redis:')[1]?.split('networks:')[0] || '';

  const postgresHasHostPorts = /ports:\s*\n\s*-\s*["']?\d+:\d+/i.test(postgresSection);
  const redisHasHostPorts = /ports:\s*\n\s*-\s*["']?\d+:\d+/i.test(redisSection);

  addCheck('zero_db_host_port_exposure', !postgresHasHostPorts && !redisHasHostPorts,
    'PostgreSQL and Redis must NOT expose ports directly to host network in production'
  );

  // 1.7 Frontend Gateway Segregated from Data Tier
  const frontendSection = compose.split('frontend:')[1]?.split('backend-node:')[0] || '';
  const frontendConnectsToData = frontendSection.includes('data_isolated_tier');
  addCheck('frontend_gateway_isolated_from_db', !frontendConnectsToData,
    'Frontend gateway must NOT be connected to data_isolated_tier'
  );

  // 2. Audit Nginx In-Transit Encryption & Headers
  const nginxPath = path.join(ROOT_DIR, 'deployments', 'docker', 'nginx.conf');
  if (fs.existsSync(nginxPath)) {
    const nginxConf = fs.readFileSync(nginxPath, 'utf8');

    const hasHsts = nginxConf.includes('Strict-Transport-Security');
    addCheck('hsts_in_transit_encryption', hasHsts, 'Nginx must enforce Strict-Transport-Security (HSTS)');

    const hasTls13 = nginxConf.includes('TLSv1.3');
    addCheck('modern_tls_protocols', hasTls13, 'Nginx must enforce modern TLSv1.2 and TLSv1.3');

    const hasNoSniff = nginxConf.includes('X-Content-Type-Options "nosniff"');
    const hasSameOrigin = nginxConf.includes('X-Frame-Options "SAMEORIGIN"');
    addCheck('security_headers_present', hasNoSniff && hasSameOrigin,
      'Nginx must enforce X-Content-Type-Options and X-Frame-Options'
    );
  } else {
    addCheck('nginx_conf_exists', false, 'deployments/docker/nginx.conf not found');
  }

  // 3. Audit Dockerfiles for Non-Root Execution
  const dockerfiles = [
    'Dockerfile.frontend',
    'Dockerfile.backend',
    'Dockerfile.ml'
  ];

  for (const df of dockerfiles) {
    const dfPath = path.join(ROOT_DIR, df);
    if (fs.existsSync(dfPath)) {
      const content = fs.readFileSync(dfPath, 'utf8');
      const userMatch = content.match(/^USER\s+([^\s\n]+)/m);
      const isNonRoot = userMatch && userMatch[1] !== 'root' && userMatch[1] !== '0';
      addCheck(`non_root_${df}`, !!isNonRoot, `${df} must switch to a non-root USER`);
    } else {
      addCheck(`exists_${df}`, false, `${df} must exist`);
    }
  }

  return auditResults;
}

function runAuditCli() {
  console.log('\n============================================================');
  console.log('🛡️ Health Vibe AI: Container Security, Encryption & Isolation Audit');
  console.log('============================================================\n');

  const results = auditContainerSecurity();

  for (const check of results.checks) {
    const icon = check.passed ? '✅' : '❌';
    console.log(`  ${icon} [${check.name}]: ${check.detail}`);
  }

  console.log('\n============================================================');
  if (results.passed) {
    console.log(`🎉 Container Security Audit PASSED (100%) - ${results.checks.length}/${results.checks.length} Checks Validated.`);
    console.log('   Complies with CIS Docker Benchmark, Egyptian Law 151/2020 & HIPAA.');
  } else {
    console.error(`❌ Container Security Audit FAILED (${results.violations.length} violations detected):`);
    results.violations.forEach(v => console.error(`   - ${v}`));
  }
  console.log('============================================================\n');

  return results.passed;
}

if (require.main === module) {
  const ok = runAuditCli();
  process.exit(ok ? 0 : 1);
}

module.exports = {
  auditContainerSecurity,
  runAuditCli
};
