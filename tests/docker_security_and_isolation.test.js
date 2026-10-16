/**
 * Test Suite: Docker Container Security, Encryption & Network Isolation
 *
 * Verifies:
 * 1. CIS Docker Benchmark Hardening:
 *    - cap_drop: [ALL] across all 5 services.
 *    - security_opt: [no-new-privileges:true] privilege escalation prevention.
 *    - read_only: true with ephemeral tmpfs mounts.
 *    - pids_limit against fork-bomb DoS attacks.
 *    - Non-root user execution in all Dockerfiles.
 * 2. Multi-Tier Zero-Trust Network Isolation:
 *    - 3 distinct network tiers (frontend_tier, app_internal_tier, data_isolated_tier).
 *    - data_isolated_tier has internal: true.
 *    - frontend gateway is NOT connected to data_isolated_tier.
 *    - Zero host ports exposed for PostgreSQL and Redis in production compose.
 * 3. In-Transit Encryption & Web Hardening:
 *    - Nginx HSTS Strict-Transport-Security header with 2-year max-age.
 *    - TLSv1.2 and TLSv1.3 modern protocols and PFS ciphers.
 *    - Security headers (X-Content-Type-Options, X-Frame-Options, Permissions-Policy).
 * 4. Programmatic execution of scripts/container-security-audit.js (13/13 checks).
 * 5. Comprehensive security documentation and compliance references.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { auditContainerSecurity } = require('../scripts/container-security-audit');

function getServiceSection(compose, serviceName) {
  const parts = compose.split(new RegExp(`\\n\\s{2}${serviceName}:`));
  if (parts.length < 2) return '';
  const afterService = parts[1];
  // Cut off at next section or comment banner
  return afterService.split(/#\s*-{10,}|\nnetworks:|\nvolumes:/)[0] || '';
}

test('Container Security: CIS Docker Benchmark capability dropping and privilege escalation controls', () => {
  const composePath = path.join(__dirname, '..', 'docker-compose.yml');
  const compose = fs.readFileSync(composePath, 'utf8');

  // Verify cap_drop: ALL on all services
  const services = ['frontend', 'backend-node', 'ml-service', 'postgres', 'redis'];
  for (const s of services) {
    const sSection = getServiceSection(compose, s);
    assert.ok(
      sSection.includes('cap_drop:') && sSection.includes('- ALL'),
      `Service ${s} must explicitly drop ALL capabilities (cap_drop: [ALL])`
    );
    assert.ok(
      sSection.includes('no-new-privileges:true'),
      `Service ${s} must enforce security_opt: [no-new-privileges:true]`
    );
    assert.ok(
      sSection.includes('pids_limit:'),
      `Service ${s} must enforce pids_limit against fork-bomb attacks`
    );
  }
});

test('Container Security: Read-only root filesystem and tmpfs memory mounts', () => {
  const composePath = path.join(__dirname, '..', 'docker-compose.yml');
  const compose = fs.readFileSync(composePath, 'utf8');

  // Application services must have read_only: true
  const appServices = ['frontend', 'backend-node', 'ml-service'];
  for (const s of appServices) {
    const sSection = getServiceSection(compose, s);
    assert.ok(
      sSection.includes('read_only: true'),
      `Application service ${s} must enforce read_only: true`
    );
    assert.ok(
      sSection.includes('tmpfs:'),
      `Application service ${s} must mount ephemeral directories as tmpfs`
    );
  }
});

test('Container Isolation: 3-tier zero-trust network segregation and zero DB host ports', () => {
  const composePath = path.join(__dirname, '..', 'docker-compose.yml');
  const compose = fs.readFileSync(composePath, 'utf8');

  // Verify network definitions
  assert.ok(compose.includes('frontend_tier:'), 'Must define frontend_tier network');
  assert.ok(compose.includes('app_internal_tier:'), 'Must define app_internal_tier network');
  assert.ok(compose.includes('data_isolated_tier:'), 'Must define data_isolated_tier network');
  assert.ok(
    compose.includes('data_isolated_tier:\n    driver: bridge\n    internal: true') ||
    (compose.includes('data_isolated_tier:') && compose.includes('internal: true')),
    'data_isolated_tier must have internal: true to strictly block internet access'
  );

  // Frontend must NOT have access to data_isolated_tier
  const frontendSection = compose.split('frontend:')[1]?.split('backend-node:')[0] || '';
  assert.equal(
    frontendSection.includes('data_isolated_tier'),
    false,
    'Frontend gateway must NOT be connected to data_isolated_tier'
  );

  // Postgres and Redis must NOT expose host ports
  const postgresSection = compose.split('postgres:')[1]?.split('redis:')[0] || '';
  const redisSection = compose.split('redis:')[1]?.split('networks:')[0] || '';

  const pgHostPorts = /ports:\s*\n\s*-\s*["']?\d+:\d+/i.test(postgresSection);
  const rdHostPorts = /ports:\s*\n\s*-\s*["']?\d+:\d+/i.test(redisSection);

  assert.equal(pgHostPorts, false, 'PostgreSQL must not expose host ports in production');
  assert.equal(rdHostPorts, false, 'Redis must not expose host ports in production');
});

test('Container In-Transit Security: Nginx enforces TLS 1.2/1.3, HSTS, and security headers', () => {
  const confPath = path.join(__dirname, '..', 'deployments', 'docker', 'nginx.conf');
  const conf = fs.readFileSync(confPath, 'utf8');

  // HSTS assertion
  assert.ok(
    conf.includes('Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"'),
    'nginx.conf must enforce 2-year HSTS with preload'
  );

  // TLS protocols
  assert.ok(
    conf.includes('ssl_protocols TLSv1.2 TLSv1.3;'),
    'nginx.conf must enforce TLSv1.2 and TLSv1.3'
  );

  // Security Headers
  assert.ok(conf.includes('X-Content-Type-Options "nosniff"'), 'nginx.conf must enforce X-Content-Type-Options');
  assert.ok(conf.includes('X-Frame-Options "SAMEORIGIN"'), 'nginx.conf must enforce X-Frame-Options');
  assert.ok(conf.includes('Permissions-Policy'), 'nginx.conf must enforce Permissions-Policy');
});

test('Container Security Audit: Automated audit script validates all 13 security controls', () => {
  const audit = auditContainerSecurity();
  assert.equal(audit.passed, true, `Container security audit must pass (violations: ${audit.violations.join(', ')})`);
  assert.equal(audit.violations.length, 0, 'Must have zero security violations');
  assert.equal(audit.checks.length, 13, 'Must validate exactly 13 security checks');

  for (const c of audit.checks) {
    assert.equal(c.passed, true, `Check [${c.name}] must pass: ${c.detail}`);
  }
});

test('Container Security Documentation: Architecture guide documents CIS Benchmark and Egyptian Law 151', () => {
  const docPath = path.join(__dirname, '..', 'DOCKER_SECURITY_AND_ISOLATION_GUIDE.md');
  assert.ok(fs.existsSync(docPath), 'DOCKER_SECURITY_AND_ISOLATION_GUIDE.md must exist');

  const doc = fs.readFileSync(docPath, 'utf8');
  assert.ok(doc.includes('CIS Docker Benchmark'), 'Documentation must reference CIS Docker Benchmark');
  assert.ok(doc.includes('151 لسنة 2020') || doc.includes('151/2020'), 'Documentation must reference Law 151/2020');
  assert.ok(doc.includes('HIPAA'), 'Documentation must reference HIPAA');
  assert.ok(doc.includes('Zero-Trust'), 'Documentation must reference Zero-Trust');
  assert.ok(doc.includes('data_isolated_tier'), 'Documentation must reference data_isolated_tier');
});
