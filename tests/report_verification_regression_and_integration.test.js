/**
 * Test Suite: Public Medical Report Verification Gateway (/verify & /api/reports/verify)
 * Track 3: Regression & Integration Testing (Invariants & Contracts)
 * Benchmarked to Docus AI Medical Platform, Egyptian Data Protection Law 151/2020 & HIPAA § 164.312
 *
 * REGRESSION INVARIANTS:
 * 1. Zero-PHI Invariance across High-Volume Mixed Verification Queries under Concurrency.
 * 2. Cryptographic Signature Continuity Contract under Key Rotation & Tenant Scaling.
 * 3. Report Revocation / Withdrawal Invariant: Retracted reports immediately invalidate.
 * 4. Report Superseded Revision Continuity Contract: Linear revision tracking without clinical leak.
 * 5. Anti-Tamper Invariant: Even single-bit modifications to QR hash or parameters break validity.
 * 6. Dual-Mode Camera Scan vs API Contract: Content negotiation (HTML redirect vs JSON data).
 * 7. Server Route Mounting & Rate Limiting Integration Contract.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const crypto = require('crypto');

const {
  ReportVerificationService,
  VERIFICATION_STATUS,
  STATUTORY_PRIVACY_DISCLAIMER_AR
} = require('../backend/report-verification-service');

test('REGRESSION 1: Zero-PHI Invariance across High-Volume Mixed Clinical Payloads under Concurrency', async () => {
  const service = new ReportVerificationService();

  const sampleDiagnoses = ['التهاب رئوي حاد', 'ربو شعبي مزمن', 'سكري النوع الثاني', 'جلطة رئوية', 'حساسية صدرية مفرطة'];
  const sampleSymptoms = ['ضيق تنفس مستمر', 'سعال مصحوب ببلغم', 'ألم شديد بالصدر', 'حمى وارتفاع حرارة', 'نهجان مع المجهود'];
  const sampleMedications = ['Augmentin 1000mg', 'Ventolin Inhaler', 'Symbicort 160/4.5', 'Paracetamol 500mg', 'Clexane 40mg'];

  // Register 50 diverse clinical reports with heavy internal PHI
  for (let i = 1; i <= 50; i++) {
    const reportRef = `HV-REP-STRESS-${String(i).padStart(4, '0')}`;
    const nationalId = `29${String(i).padStart(12, '0')}`;
    const phone = `010${String(10000000 + i)}`;

    service.registerReport({
      reportRef,
      caseId: `case_stress_${i}`,
      status: VERIFICATION_STATUS.VALID,
      issuedAt: new Date(Date.now() - i * 3600000).toISOString(),
      doctor: {
        name: `د. استشاري ${i}`,
        specialty: 'أمراض الصدر والجهاز التنفسي',
        licenseNumber: `EGY-LIC-${1000 + i}`
      },
      clinic: `مركز الرعاية التنفسية فرع ${i % 5}`,
      clinicId: `clinic_branch_${i % 5}`,
      revisionNumber: 1,
      // Internal sensitive clinical data
      clinicalData: {
        patientName: `مريض تجريبي رقم ${i}`,
        nationalId,
        phone,
        diagnosis: sampleDiagnoses[i % sampleDiagnoses.length],
        symptoms: [sampleSymptoms[i % sampleSymptoms.length]],
        medications: [sampleMedications[i % sampleMedications.length]],
        vitals: { bp: '130/85', spo2: `${92 + (i % 6)}%` }
      }
    });
  }

  // Query all 50 reports concurrently
  const queryPromises = [];
  for (let i = 1; i <= 50; i++) {
    const reportRef = `HV-REP-STRESS-${String(i).padStart(4, '0')}`;
    queryPromises.push(service.verifyReport(reportRef));
  }

  const results = await Promise.all(queryPromises);
  assert.equal(results.length, 50);

  // Invariant verification across all 50 responses
  for (const res of results) {
    assert.equal(res.ok, true);
    assert.equal(res.is_valid, true);
    assert.equal(res.status, VERIFICATION_STATUS.VALID);
    assert.ok(res.doctor.name.startsWith('د. استشاري'));
    assert.ok(res.clinic.includes('مركز الرعاية'));
    assert.ok(res.digitalSignature.hash);

    // Strict Zero-PHI Assertion
    assert.doesNotThrow(() => {
      service.assertZeroPhiInVerificationResponse(res);
    });

    const serialized = JSON.stringify(res).toLowerCase();
    assert.ok(!serialized.includes('مريض تجريبي'), 'Patient name must never leak');
    assert.ok(!serialized.includes('290000'), 'National ID must never leak');
    assert.ok(!serialized.includes('010100'), 'Phone number must never leak');
    assert.ok(!serialized.includes('التهاب رئوي'), 'Diagnosis must never leak');
    assert.ok(!serialized.includes('ضيق تنفس'), 'Symptoms must never leak');
    assert.ok(!serialized.includes('augmentin'), 'Medications must never leak');
    assert.ok(!serialized.includes('spo2'), 'Vitals must never leak');
  }
});

test('REGRESSION 2: Cryptographic Signature Continuity Contract under Key Rotation & Tenant Scaling', async () => {
  const service = new ReportVerificationService({ activeKeyVersion: 'v1' });

  // 1. Clinic Nile signs Report under v1
  service.registerReport({
    reportRef: 'HV-REP-KEY-V1',
    clinicId: 'clinic_nile',
    doctor: { name: 'د. يحيى خضر', licenseNumber: 'EGY-DOC-101' },
    revisionNumber: 1,
    keyVersion: 'v1'
  });
  const v1Hash = service.registry.get('HV-REP-KEY-V1').digitalSignatureHash;

  // 2. Rotate to v2
  service.rotateSigningSecret('secret_k8s_vault_key_v2_2026', 'v2');

  // Clinic Shifa signs Report under v2
  service.registerReport({
    reportRef: 'HV-REP-KEY-V2',
    clinicId: 'clinic_shifa',
    doctor: { name: 'د. فاطمة الزهراء', licenseNumber: 'EGY-DOC-202' },
    revisionNumber: 1
  });
  const v2Hash = service.registry.get('HV-REP-KEY-V2').digitalSignatureHash;

  // 3. Rotate to v3
  service.rotateSigningSecret('secret_k8s_vault_key_v3_2026', 'v3');

  // Clinic Aswan signs Report under v3
  service.registerReport({
    reportRef: 'HV-REP-KEY-V3',
    clinicId: 'clinic_aswan',
    doctor: { name: 'د. مجدي يعقوب', licenseNumber: 'EGY-DOC-303' },
    revisionNumber: 1
  });
  const v3Hash = service.registry.get('HV-REP-KEY-V3').digitalSignatureHash;

  // Mathematical Continuity Invariant: All three generations MUST verify accurately
  const checkV1 = await service.verifyReport('HV-REP-KEY-V1', { providedHash: v1Hash });
  assert.equal(checkV1.tamper_check_passed, true);
  assert.equal(checkV1.status, VERIFICATION_STATUS.VALID);

  const checkV2 = await service.verifyReport('HV-REP-KEY-V2', { providedHash: v2Hash });
  assert.equal(checkV2.tamper_check_passed, true);
  assert.equal(checkV2.status, VERIFICATION_STATUS.VALID);

  const checkV3 = await service.verifyReport('HV-REP-KEY-V3', { providedHash: v3Hash });
  assert.equal(checkV3.tamper_check_passed, true);
  assert.equal(checkV3.status, VERIFICATION_STATUS.VALID);

  // Cross-key forgery check: Swapping hashes between reports must fail tamper check
  const crossTamper = await service.verifyReport('HV-REP-KEY-V1', { providedHash: v2Hash });
  assert.equal(crossTamper.tamper_check_passed, false);
  assert.equal(crossTamper.status, VERIFICATION_STATUS.TAMPERED);
});

test('REGRESSION 3: Report Revocation / Withdrawal Invariant', async () => {
  const service = new ReportVerificationService();

  // 1. Register active report
  service.registerReport({
    reportRef: 'HV-REP-REVOKE-CYCLE',
    clinicId: 'clinic_delta',
    doctor: { name: 'د. حاتم صبري', licenseNumber: 'EGY-DOC-909' },
    status: VERIFICATION_STATUS.VALID
  });

  const activeRes = await service.verifyReport('HV-REP-REVOKE-CYCLE');
  assert.equal(activeRes.is_valid, true);
  assert.equal(activeRes.status, VERIFICATION_STATUS.VALID);

  // 2. Doctor formally retracts report
  const nowIso = new Date().toISOString();
  service.registerReport({
    reportRef: 'HV-REP-REVOKE-CYCLE',
    clinicId: 'clinic_delta',
    doctor: { name: 'د. حاتم صبري', licenseNumber: 'EGY-DOC-909' },
    status: VERIFICATION_STATUS.WITHDRAWN,
    withdrawnAt: nowIso,
    withdrawalReason: 'Clinical update required: diagnostic tests revised by attending consultant'
  });

  const withdrawnRes = await service.verifyReport('HV-REP-REVOKE-CYCLE');
  assert.equal(withdrawnRes.is_valid, false, 'Withdrawn report must immediately become invalid');
  assert.equal(withdrawnRes.status, VERIFICATION_STATUS.WITHDRAWN);
  assert.equal(withdrawnRes.withdrawnAt, nowIso);
  assert.ok(withdrawnRes.status_ar.includes('مسحوب'));

  // Ensure no clinical leakage in withdrawal response
  assert.doesNotThrow(() => {
    service.assertZeroPhiInVerificationResponse(withdrawnRes);
  });
});

test('REGRESSION 4: Report Superseded Revision Chaining Contract', async () => {
  const service = new ReportVerificationService();

  // Revision 1
  service.registerReport({
    reportRef: 'HV-REP-CHAIN-V1',
    clinicId: 'clinic_cairo',
    doctor: { name: 'د. تامر حسني', licenseNumber: 'EGY-DOC-501' },
    status: VERIFICATION_STATUS.SUPERSEDED,
    revisionNumber: 1,
    newerRevisionRef: 'HV-REP-CHAIN-V2',
    supersededAt: '2026-10-14T10:00:00Z'
  });

  // Revision 2
  service.registerReport({
    reportRef: 'HV-REP-CHAIN-V2',
    clinicId: 'clinic_cairo',
    doctor: { name: 'د. تامر حسني', licenseNumber: 'EGY-DOC-501' },
    status: VERIFICATION_STATUS.VALID,
    revisionNumber: 2
  });

  // Query Revision 1
  const v1Res = await service.verifyReport('HV-REP-CHAIN-V1');
  assert.equal(v1Res.is_valid, false);
  assert.equal(v1Res.status, VERIFICATION_STATUS.SUPERSEDED);
  assert.equal(v1Res.newerRevisionRef, 'HV-REP-CHAIN-V2');

  // Query Revision 2
  const v2Res = await service.verifyReport('HV-REP-CHAIN-V2');
  assert.equal(v2Res.is_valid, true);
  assert.equal(v2Res.status, VERIFICATION_STATUS.VALID);
  assert.equal(v2Res.revisionNumber, 2);
});

test('REGRESSION 5: Anti-Tamper Invariant: Single-Bit Modification Breaks Validity', async () => {
  const service = new ReportVerificationService();

  const genuine = service.registry.get('HV-REP-9921');
  const validHash = genuine.digitalSignatureHash;

  // Modify exactly one character in the hex string
  const lastChar = validHash.slice(-1);
  const flippedLastChar = lastChar === 'a' ? 'b' : 'a';
  const tamperedHash = validHash.slice(0, -1) + flippedLastChar;

  const result = await service.verifyReport('HV-REP-9921', { providedHash: tamperedHash });
  assert.equal(result.tamper_check_passed, false, 'Tampered single bit must fail verification');
  assert.equal(result.is_valid, false);
  assert.equal(result.status, VERIFICATION_STATUS.TAMPERED);
});

test('REGRESSION 6: Dual-Mode Camera Scan vs API Contract (Content Negotiation)', async () => {
  const service = new ReportVerificationService();

  const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, 'http://127.0.0.1');
    const pathname = parsedUrl.pathname;
    let refOrId = parsedUrl.searchParams.get('ref');
    if (!refOrId && pathname.startsWith('/verify/')) {
      refOrId = pathname.slice('/verify/'.length);
    }
    const providedHash = parsedUrl.searchParams.get('hash');
    const acceptsHtml = req.headers.accept && req.headers.accept.includes('text/html');

    if (acceptsHtml && pathname.startsWith('/verify') && refOrId) {
      res.writeHead(302, {
        Location: `/app/index.html?screen=verify&ref=${encodeURIComponent(refOrId)}${providedHash ? `&hash=${encodeURIComponent(providedHash)}` : ''}`
      });
      return res.end();
    }

    const verificationResult = await service.verifyReport(refOrId, { providedHash });
    res.writeHead(verificationResult.status === 'not_found' ? 404 : 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(verificationResult));
  });

  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;

  try {
    // Mode A: Camera Scan requesting HTML receives 302 Redirect
    const cameraScanRes = await fetch(`http://127.0.0.1:${port}/verify/HV-REP-9921`, {
      headers: { Accept: 'text/html,application/xhtml+xml' },
      redirect: 'manual'
    });
    assert.equal(cameraScanRes.status, 302);
    assert.ok(cameraScanRes.headers.get('location').includes('/app/index.html?screen=verify&ref=HV-REP-9921'));

    // Mode B: Healthcare Integration API requesting JSON receives 200 JSON
    const apiRes = await fetch(`http://127.0.0.1:${port}/verify/HV-REP-9921`, {
      headers: { Accept: 'application/json' }
    });
    assert.equal(apiRes.status, 200);
    const apiData = await apiRes.json();
    assert.equal(apiData.is_valid, true);
    assert.equal(apiData.reportRef, 'HV-REP-9921');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('REGRESSION 7: Server Route Mounting & Rate Limiting Integration Contract', () => {
  // Static code contract validation: verifies routes and rate limiting are properly bound in server.js
  const fs = require('fs');
  const path = require('path');
  const serverCode = fs.readFileSync(path.resolve(__dirname, '../backend/server.js'), 'utf8');

  assert.ok(serverCode.includes("require('./report-verification-service')"), 'Must import report-verification-service');
  assert.ok(serverCode.includes("app.reportVerificationService = defaultReportVerificationService"), 'Must bind service to app');
  assert.ok(serverCode.includes("app.get('/api/reports/verify/:refOrId'"), 'Must register /api/reports/verify/:refOrId');
  assert.ok(serverCode.includes("app.get('/verify/:refOrId'"), 'Must register /verify/:refOrId');
  assert.ok(serverCode.includes("app.get('/verify'"), 'Must register /verify');
  assert.ok(serverCode.includes("API_RATE_LIMIT_TIERS.ANONYMOUS_PUBLIC"), 'Must bind rate limiter tier to public verification');
});
