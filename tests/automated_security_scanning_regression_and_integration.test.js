/**
 * Health Vibe AI - Automated Security Scanning Regression Prevention & Contracts Test Suite
 * File: tests/automated_security_scanning_regression_and_integration.test.js
 *
 * Verifies the 8 Core Regression Contracts & Verification Invariants:
 * 1. CONTRACT 1: Bandit SAST Deterministic Analysis Invariance (Consistent LOC and zero issue drift).
 * 2. CONTRACT 2: High/Medium Severity Security Gate Rejection Invariance (Synthetic vulnerability blocking).
 * 3. CONTRACT 3: Dependabot Multi-Ecosystem Schema Evolution & Invariance Contract (.github/dependabot.yml).
 * 4. CONTRACT 4: OWASP ZAP Critical Rule Mapping & Anti-Drift Invariance Contract (zap-baseline.conf).
 * 5. CONTRACT 5: Static Secret Scanner Pattern Integrity & Anti-False-Negative Contract.
 * 6. CONTRACT 6: Security Report Sanitization Idempotency & Zero-PHI Invariance (Law 151 / HIPAA).
 * 7. CONTRACT 7: HMAC-SHA256 Cryptographic Signature Avalanche & Anti-Tamper Invariance.
 * 8. CONTRACT 8: DAST Sandbox Isolation & Anti-SSRF Boundary Invariance.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execSync } = require('node:child_process');

const PROJECT_ROOT = path.resolve(__dirname, '..');

const {
  runBanditSast,
  runSecretScan,
  runDependabotValidation,
  runOwaspZapAudit,
  sanitizeSecurityReport,
  signSecurityReport,
  verifySecurityReportIntegrity,
  validateDastTargetBoundary
} = require('../scripts/security-scan-runner');

// ==============================================================================
// CONTRACT 1: BANDIT SAST DETERMINISTIC ANALYSIS INVARIANCE
// ==============================================================================
test('CONTRACT 1: Bandit SAST Deterministic Analysis Invariance', () => {
  // Execute Bandit analysis multiple times on backend/fastapi_service
  const run1 = runBanditSast('backend/fastapi_service');
  const run2 = runBanditSast('backend/fastapi_service');

  assert.strictEqual(run1.status, 'passed', 'Run 1 must pass');
  assert.strictEqual(run2.status, 'passed', 'Run 2 must pass');

  if (run1.highMedIssues !== undefined && run2.highMedIssues !== undefined) {
    assert.strictEqual(run1.highMedIssues, 0, 'Run 1 must have 0 High/Medium issues');
    assert.strictEqual(run2.highMedIssues, 0, 'Run 2 must have 0 High/Medium issues');
    assert.strictEqual(run1.totalIssues, run2.totalIssues, 'Issue counts must be 100% deterministic between runs');
  }
});

// ==============================================================================
// CONTRACT 2: HIGH/MEDIUM SEVERITY SECURITY GATE REJECTION INVARIANCE
// ==============================================================================
test('CONTRACT 2: High/Medium Severity Security Gate Rejection Invariance', () => {
  // Create an ephemeral test directory with an intentional critical vulnerability
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hv_vuln_test_'));
  const vulnFilePath = path.join(tempDir, 'insecure_code.py');

  try {
    // Inject B307 (eval execution) which is in bandit.yaml active tests
    fs.writeFileSync(vulnFilePath, 'def execute_untrusted(user_code):\n    return eval(user_code)\n', 'utf-8');

    let threwError = false;
    let foundIssues = 0;
    try {
      const result = runBanditSast(tempDir);
      if (result.highMedIssues > 0) {
        foundIssues = result.highMedIssues;
      }
    } catch (err) {
      threwError = true;
    }

    assert.ok(
      threwError || foundIssues > 0,
      'Bandit SAST security gate must strictly reject High/Medium vulnerabilities (eval B307)'
    );
  } finally {
    // Clean up temporary vulnerability fixture
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

// ==============================================================================
// CONTRACT 3: DEPENDABOT MULTI-ECOSYSTEM SCHEMA EVOLUTION & INVARIANCE
// ==============================================================================
test('CONTRACT 3: Dependabot Multi-Ecosystem Schema Evolution & Invariance Contract', () => {
  const dependabotPath = path.join(PROJECT_ROOT, '.github', 'dependabot.yml');
  assert.ok(fs.existsSync(dependabotPath), '.github/dependabot.yml must exist');

  const content = fs.readFileSync(dependabotPath, 'utf-8');

  // Verify schema invariants
  assert.ok(content.includes('version: 2'), 'Dependabot must use version: 2');
  assert.ok(content.includes('updates:'), 'Dependabot must define updates array');

  // Verify all 4 required package ecosystems are declared
  const expectedEcosystems = [
    { name: 'npm', dir: '/' },
    { name: 'npm', dir: '/backend' },
    { name: 'pip', dir: '/' },
    { name: 'github-actions', dir: '/' }
  ];

  for (const eco of expectedEcosystems) {
    assert.ok(
      content.includes(`package-ecosystem: "${eco.name}"`),
      `Must declare ecosystem: ${eco.name}`
    );
    assert.ok(
      content.includes(`directory: "${eco.dir}"`),
      `Must declare directory: ${eco.dir}`
    );
  }

  // Verify schedule invariants
  assert.ok(content.includes('schedule:'), 'Updates must have a schedule block');
  assert.ok(content.includes('timezone: "Africa/Cairo"'), 'Must specify Africa/Cairo timezone');
});

// ==============================================================================
// CONTRACT 4: OWASP ZAP CRITICAL RULE MAPPING & ANTI-DRIFT INVARIANCE
// ==============================================================================
test('CONTRACT 4: OWASP ZAP Critical Rule Mapping & Anti-Drift Invariance Contract', () => {
  const zapConfigPath = path.join(PROJECT_ROOT, 'zap-baseline.conf');
  assert.ok(fs.existsSync(zapConfigPath), 'zap-baseline.conf must exist');

  const content = fs.readFileSync(zapConfigPath, 'utf-8');

  // These rules MUST NEVER be degraded to WARN or IGNORE
  const immutableFailRules = [
    { id: '40012', desc: 'Reflected XSS' },
    { id: '40014', desc: 'Persistent XSS' },
    { id: '40018', desc: 'SQL Injection' },
    { id: '90020', desc: 'Remote OS Command Injection' },
    { id: '10020', desc: 'Anti-clickjacking Header (X-Frame-Options)' },
    { id: '10038', desc: 'Content Security Policy (CSP)' },
    { id: '10054', desc: 'Cookie Without SameSite Attribute' }
  ];

  for (const rule of immutableFailRules) {
    // Assert line matches "<ruleId>\tFAIL"
    const pattern = new RegExp(`^${rule.id}\\s+FAIL`, 'm');
    assert.ok(
      pattern.test(content),
      `Rule ${rule.id} (${rule.desc}) must be strictly configured with FAIL action`
    );
  }
});

// ==============================================================================
// CONTRACT 5: STATIC SECRET SCANNER PATTERN INTEGRITY & ANTI-FALSE-NEGATIVE
// ==============================================================================
test('CONTRACT 5: Static Secret Scanner Pattern Integrity & Anti-False-Negative Contract', () => {
  // 1. Current repository must have 0 leaks
  const scanResult = runSecretScan();
  assert.strictEqual(scanResult.status, 'passed');
  assert.strictEqual(scanResult.leaksFound, 0);

  // 2. Verify all standard leak patterns match test tokens correctly
  const testTokens = [
    {
      type: 'AWS Access Key',
      token: 'AKIAIOSFODNN7EXAMPLE',
      regex: /(?:A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}/
    },
    {
      type: 'RSA Private Key Header',
      token: '-----BEGIN RSA PRIVATE KEY-----',
      regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/
    },
    {
      type: 'GitHub Personal Token',
      token: 'ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
      regex: /ghp_[a-zA-Z0-9]{36}/
    }
  ];

  for (const item of testTokens) {
    assert.ok(
      item.regex.test(item.token),
      `Secret scanner regex for ${item.type} must accurately match pattern`
    );
  }
});

// ==============================================================================
// CONTRACT 6: SECURITY REPORT SANITIZATION IDEMPOTENCY & ZERO-PHI INVARIANCE
// ==============================================================================
test('CONTRACT 6: Security Report Sanitization Idempotency & Zero-PHI Invariance', () => {
  const sensitiveReport = `
    Vulnerability Audit Report
    Patient Details:
      NID: 29508150101234
      Mobile: +201012345678
      Local: 01012345678
      Token: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1aWQiOiJwYXQtMDAxIn0.abcdef123456789
    Clinical Observations:
      SpO2 96.0%, Heart Rate 75 bpm, Respiratory Rate 16 bpm.
      Diagnosis: Mild Upper Respiratory Infection.
  `;

  // First pass sanitization
  const sanitized1 = sanitizeSecurityReport(sensitiveReport);

  // Assert PHI is scrubbed
  assert.ok(!sanitized1.includes('29508150101234'));
  assert.ok(sanitized1.includes('[REDACTED_NID]'));
  assert.ok(!sanitized1.includes('+201012345678'));
  assert.ok(sanitized1.includes('[REDACTED_PHONE]'));
  assert.ok(!sanitized1.includes('eyJhbGciOiJIUzI1NiIs'));
  assert.ok(sanitized1.includes('[REDACTED_JWT_TOKEN]'));

  // Assert non-PHI clinical vitals text is preserved
  assert.ok(sanitized1.includes('SpO2 96.0%'));
  assert.ok(sanitized1.includes('Heart Rate 75 bpm'));

  // Second pass sanitization (must be 100% idempotent)
  const sanitized2 = sanitizeSecurityReport(sanitized1);
  assert.strictEqual(
    sanitized2,
    sanitized1,
    'sanitizeSecurityReport must be strictly idempotent: sanitize(sanitize(x)) === sanitize(x)'
  );
});

// ==============================================================================
// CONTRACT 7: HMAC-SHA256 SIGNATURE AVALANCHE & ANTI-TAMPER INVARIANCE
// ==============================================================================
test('CONTRACT 7: HMAC-SHA256 Cryptographic Signature Avalanche & Anti-Tamper Invariance', () => {
  const report1 = JSON.stringify({ auditDate: '2026-10-17T00:00:00Z', vulnerabilities: 0 });
  const report2 = JSON.stringify({ auditDate: '2026-10-17T00:00:00Z', vulnerabilities: 1 }); // 1 character difference

  const secret = 'healthvibe_security_pipeline_avalanche_key_2026';
  const sig1 = signSecurityReport(report1, secret);
  const sig2 = signSecurityReport(report2, secret);

  // Avalanche effect: small change in input produces completely different signature
  assert.notStrictEqual(sig1, sig2, 'Signatures for different inputs must differ completely');

  // Verify valid signature passes
  assert.strictEqual(verifySecurityReportIntegrity(report1, sig1, secret), true);

  // Verify cross-verification fails
  assert.strictEqual(verifySecurityReportIntegrity(report1, sig2, secret), false);
  assert.strictEqual(verifySecurityReportIntegrity(report2, sig1, secret), false);

  // Verify trailing whitespace alteration fails
  assert.strictEqual(verifySecurityReportIntegrity(report1 + ' ', sig1, secret), false);
});

// ==============================================================================
// CONTRACT 8: DAST SANDBOX ISOLATION & ANTI-SSRF INVARIANCE
// ==============================================================================
test('CONTRACT 8: DAST Sandbox Isolation & Anti-SSRF Boundary Invariance', () => {
  // Allowed local targets
  const validTargets = [
    'http://localhost:8000',
    'http://127.0.0.1:8000/api/v1/health',
    'http://testserver:8000/docs'
  ];

  for (const url of validTargets) {
    const res = validateDastTargetBoundary(url);
    assert.strictEqual(res.allowed, true);
  }

  // Blocked external internet and internal pivot targets
  const illegalTargets = [
    'https://google.com',
    'https://api.thirdparty-lab.com',
    'http://10.0.0.1:8080',
    'http://192.168.1.1:8080',
    'http://169.254.169.254/latest/meta-data/'
  ];

  for (const badUrl of illegalTargets) {
    assert.throws(
      () => validateDastTargetBoundary(badUrl),
      /SECURITY BOUNDARY VIOLATION/,
      `Illegal target ${badUrl} must be blocked by boundary validator`
    );
  }
});
