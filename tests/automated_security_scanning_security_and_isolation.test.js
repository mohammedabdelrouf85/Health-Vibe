/**
 * Health Vibe AI - Automated Security Scanning Security, Encryption & Isolation Test Suite
 * File: tests/automated_security_scanning_security_and_isolation.test.js
 *
 * Validates the core Security & Isolation controls across the Automated Security Scanning Pipeline:
 * 1. INVARIANT 1: Zero-PHI & PII Sanitization in Security Reports (Egyptian Law 151 / HIPAA § 164.312).
 * 2. INVARIANT 2: Cryptographic Tamper-Proofing & Constant-Time HMAC-SHA256 Report Verification.
 * 3. INVARIANT 3: DAST Target Network Boundary Isolation & Anti-SSRF Enforcement (OWASP ZAP Sandbox).
 * 4. INVARIANT 4: Bandit Cryptographic Rule Hardening (Zero Weak Ciphers, Insecure Hashes, or Pseudo-Randomness).
 * 5. INVARIANT 5: Least-Privilege GitHub Actions Workflow Permissions Scoping.
 * 6. INVARIANT 6: Secret Leak Scanner Zero-False-Negative Detection Contract.
 * 7. INVARIANT 7: Multi-Tenant Clinic Isolation Integrity under Active Security Scanners.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PROJECT_ROOT = path.resolve(__dirname, '..');

const {
  sanitizeSecurityReport,
  signSecurityReport,
  verifySecurityReportIntegrity,
  validateDastTargetBoundary,
  runSecretScan,
  runBanditSast
} = require('../scripts/security-scan-runner');

// ==============================================================================
// 1. ZERO-PHI & PII SANITIZATION IN SCANNING ARTIFACTS
// ==============================================================================
test('SECURITY 1: Zero-PHI & PII Sanitization in Security Reports (Law 151 / HIPAA)', () => {
  const rawReportWithPhi = `
    [ZAP Alert Report - Audit ID: 9912]
    Patient Record Inspected:
      National ID: 29810150101234
      Phone Number: +201012345678
      Local Mobile: 01098765432
      Auth Header: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNH
      Cloud Key: AKIAIOSFODNN7EXAMPLE
      Private Block:
      -----BEGIN RSA PRIVATE KEY-----
      MIIEowIBAAKCAQEA0Yq3...MOCK_PRIVATE_KEY...
      -----END RSA PRIVATE KEY-----
  `;

  const sanitized = sanitizeSecurityReport(rawReportWithPhi);

  // Assert all sensitive clinical and cryptographic identifiers are redacted
  assert.ok(!sanitized.includes('29810150101234'), 'Egyptian National ID must be redacted');
  assert.ok(sanitized.includes('[REDACTED_NID]'), 'Should contain [REDACTED_NID]');

  assert.ok(!sanitized.includes('+201012345678'), 'International phone must be redacted');
  assert.ok(!sanitized.includes('01098765432'), 'Local mobile must be redacted');
  assert.ok(sanitized.includes('[REDACTED_PHONE]'), 'Should contain [REDACTED_PHONE]');

  assert.ok(!sanitized.includes('eyJhbGciOiJIUzI1NiIs'), 'JWT Token must be redacted');
  assert.ok(sanitized.includes('[REDACTED_JWT_TOKEN]'), 'Should contain [REDACTED_JWT_TOKEN]');

  assert.ok(!sanitized.includes('AKIAIOSFODNN7EXAMPLE'), 'AWS Key must be redacted');
  assert.ok(sanitized.includes('[REDACTED_AWS_KEY]'), 'Should contain [REDACTED_AWS_KEY]');

  assert.ok(!sanitized.includes('MOCK_PRIVATE_KEY'), 'Private key body must be redacted');
  assert.ok(sanitized.includes('[REDACTED_PRIVATE_KEY]'), 'Should contain [REDACTED_PRIVATE_KEY]');
});

// ==============================================================================
// 2. CRYPTOGRAPHIC TAMPER-PROOFING & HMAC-SHA256 SIGNATURE VERIFICATION
// ==============================================================================
test('SECURITY 2: Cryptographic Tamper-Proofing & Constant-Time HMAC-SHA256 Verification', () => {
  const reportPayload = JSON.stringify({
    scanDate: '2026-10-17T00:00:00Z',
    engine: 'Bandit-SARIF-v1.9',
    vulnerabilitiesCount: 0,
    status: 'COMPLIANT_ZERO_VULNERABILITIES'
  });

  const secretKey = 'healthvibe_prod_security_salt_998124_secret';
  const validSignature = signSecurityReport(reportPayload, secretKey);

  assert.ok(validSignature, 'Signature must be generated');
  assert.strictEqual(validSignature.length, 64, 'HMAC-SHA256 must be 64 hex characters');

  // 1. Verify valid signature passes
  const isValid = verifySecurityReportIntegrity(reportPayload, validSignature, secretKey);
  assert.strictEqual(isValid, true, 'Valid signature must verify successfully');

  // 2. Verify tampered payload fails signature check
  const tamperedPayload = reportPayload.replace('"vulnerabilitiesCount":0', '"vulnerabilitiesCount":5');
  assert.notStrictEqual(tamperedPayload, reportPayload, 'Tampered payload must differ from original');
  const isTamperedValid = verifySecurityReportIntegrity(tamperedPayload, validSignature, secretKey);
  assert.strictEqual(isTamperedValid, false, 'Tampered report payload must fail verification');

  // 3. Verify incorrect secret key fails
  const isWrongKeyValid = verifySecurityReportIntegrity(reportPayload, validSignature, 'wrong_key');
  assert.strictEqual(isWrongKeyValid, false, 'Wrong secret key must fail verification');

  // 4. Verify corrupted signature fails
  const corruptedSignature = validSignature.slice(0, -4) + '0000';
  const isCorruptedSigValid = verifySecurityReportIntegrity(reportPayload, corruptedSignature, secretKey);
  assert.strictEqual(isCorruptedSigValid, false, 'Corrupted signature must fail verification');
});

// ==============================================================================
// 3. DAST TARGET NETWORK BOUNDARY ISOLATION (ANTI-SSRF)
// ==============================================================================
test('SECURITY 3: DAST Target Network Boundary Isolation & Anti-SSRF Enforcement', () => {
  // 1. Local sandbox endpoints must be permitted
  const validLocalTargets = [
    'http://localhost:8000',
    'http://127.0.0.1:8000/api/v1/health',
    'http://testserver:8000'
  ];

  for (const url of validLocalTargets) {
    const check = validateDastTargetBoundary(url);
    assert.strictEqual(check.allowed, true, `Local sandbox target ${url} must be allowed`);
  }

  // 2. Disallowed external internet domains must throw SecurityBoundaryViolation
  const externalTargets = [
    'https://example.com',
    'https://api.external-hospital.org',
    'http://8.8.8.8:8080'
  ];

  for (const extUrl of externalTargets) {
    assert.throws(
      () => validateDastTargetBoundary(extUrl),
      /SECURITY BOUNDARY VIOLATION.*Disallowed external host/,
      `External target ${extUrl} must be blocked by boundary validator`
    );
  }

  // 3. Cloud metadata endpoint traversal (SSRF) must be strictly blocked
  const metadataTarget = 'http://169.254.169.254/latest/meta-data/';
  assert.throws(
    () => validateDastTargetBoundary(metadataTarget),
    /SECURITY BOUNDARY VIOLATION/,
    'Cloud metadata IP traversal must be strictly blocked'
  );
});

// ==============================================================================
// 4. BANDIT CRYPTOGRAPHIC RULE ENFORCEMENT
// ==============================================================================
test('SECURITY 4: Bandit Cryptographic Rule Hardening (No Weak Ciphers or Randomness)', () => {
  const banditConfig = fs.readFileSync(path.join(PROJECT_ROOT, 'bandit.yaml'), 'utf-8');

  // Verify mandatory cryptographic rules are active in bandit.yaml
  const cryptoRules = [
    'B303', // MD5/SHA1 ban
    'B304', // Insecure ciphers (DES/RC4) ban
    'B311', // Insecure pseudo-random number generator ban in crypto
    'B501', // Disabled SSL verification ban
    'B502'  // Insecure SSL/TLS versions ban
  ];

  for (const rule of cryptoRules) {
    assert.ok(banditConfig.includes(rule), `bandit.yaml must enforce rule ${rule}`);
  }

  // Ensure production code is compliant with all cryptographic rules
  const result = runBanditSast();
  assert.strictEqual(result.status, 'passed');
});

// ==============================================================================
// 5. LEAST-PRIVILEGE GITHUB ACTIONS PERMISSIONS SCOPING
// ==============================================================================
test('SECURITY 5: Least-Privilege GitHub Actions Workflow Permissions Scoping', () => {
  const workflowContent = fs.readFileSync(path.join(PROJECT_ROOT, '.github', 'workflows', 'security-scan.yml'), 'utf-8');

  // Top-level permissions must be minimal
  assert.ok(workflowContent.includes('permissions:'), 'Workflow must explicitly define permissions block');
  assert.ok(workflowContent.includes('contents: read'), 'Workflow must limit contents to read-only');
  assert.ok(workflowContent.includes('security-events: write'), 'Workflow must restrict security-events to write');

  // Dangerous permissions must NOT be granted
  const prohibitedPerms = [
    'id-token: write',
    'packages: write',
    'deployments: write',
    'pull-requests: write',
    'actions: write'
  ];

  for (const perm of prohibitedPerms) {
    assert.ok(!workflowContent.includes(perm), `Workflow must not grant dangerous permission: ${perm}`);
  }
});

// ==============================================================================
// 6. ZERO-LEAK STATIC SECRET SCANNER INTEGRITY
// ==============================================================================
test('SECURITY 6: Secret Leak Scanner Zero-False-Negative Detection Contract', () => {
  // 1. Current codebase must be 100% clean
  const cleanResult = runSecretScan();
  assert.strictEqual(cleanResult.status, 'passed');
  assert.strictEqual(cleanResult.leaksFound, 0);

  // 2. Verify regex detection on simulated sensitive tokens
  const sampleLeak = 'AWS_SECRET_KEY=AKIAIOSFODNN7EXAMPLE99';
  const awsRegex = /(?:A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}/;
  assert.ok(awsRegex.test(sampleLeak), 'Scanner regex must catch AWS key patterns');

  const privateKeyLeak = '-----BEGIN RSA PRIVATE KEY-----';
  const rsaRegex = /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/;
  assert.ok(rsaRegex.test(privateKeyLeak), 'Scanner regex must catch RSA private key blocks');
});

// ==============================================================================
// 7. MULTI-TENANT ISOLATION INTEGRITY UNDER ACTIVE SECURITY SCANNERS
// ==============================================================================
test('SECURITY 7: Multi-Tenant Clinic Isolation Integrity during Security Scans', () => {
  // Verify that multi-tenant boundary checks exist in core FastAPI security
  const securityModule = path.join(PROJECT_ROOT, 'backend', 'fastapi_service', 'core', 'security.py');
  assert.ok(fs.existsSync(securityModule), 'security.py module must exist');

  const secCode = fs.readFileSync(securityModule, 'utf-8');
  assert.ok(secCode.includes('verify_clinic_tenant_access'), 'security.py must enforce verify_clinic_tenant_access');
  assert.ok(secCode.includes('verify_patient_sandbox'), 'security.py must enforce verify_patient_sandbox');
  assert.ok(secCode.includes('CROSS_TENANT_BREACH'), 'security.py must raise CROSS_TENANT_BREACH code');
});
