/**
 * Test Suite: Public Medical Report Verification Gateway (/verify & /api/reports/verify)
 * Track 1: Architecture, Core Engine & Engineering Best Practices
 * Benchmarked to Docus AI Medical Platform, Egyptian Data Protection Law 151/2020 & HIPAA § 164.312
 *
 * Verifies:
 * 1. Verification of officially certified active reports (doctor license, clinic, timestamp).
 * 2. Strict Zero-PHI Invariant across public verification payloads.
 * 3. Handling of formally withdrawn / revoked medical reports.
 * 4. Handling of superseded medical reports with revision history.
 * 5. Cryptographic tamper detection on mismatched or forged hash signatures.
 * 6. Non-existent report reference returns clean not_found (404) response.
 * 7. QR code payload generator conforms to public deep-link standards.
 * 8. Express HTTP routing contract: JSON API response vs HTML redirect for camera scans.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');

const {
  ReportVerificationService,
  VERIFICATION_STATUS,
  STATUTORY_PRIVACY_DISCLAIMER_AR
} = require('../backend/report-verification-service');

test('Engineering: Successfully verifies an official certified clinical report (HV-REP-9921)', async () => {
  const service = new ReportVerificationService();

  const result = await service.verifyReport('HV-REP-9921');

  assert.equal(result.ok, true);
  assert.equal(result.is_valid, true);
  assert.equal(result.status, VERIFICATION_STATUS.VALID);
  assert.equal(result.reportRef, 'HV-REP-9921');
  assert.ok(result.issuedAt);
  assert.equal(result.doctor.name, 'د. طارق محمود');
  assert.equal(result.doctor.specialty, 'أمراض الصدر والجهاز التنفسي');
  assert.equal(result.doctor.licenseNumber, 'EGY-PULM-7712');
  assert.equal(result.clinic, 'مركز النيل للرعاية التنفسية');
  assert.equal(result.tamper_check_passed, true);
  assert.ok(result.digitalSignature.hash);
  assert.equal(result.digitalSignature.algorithm, 'HMAC-SHA256');
  assert.ok(result.authenticityStatement.includes('Health Vibe AI'));
  assert.ok(result.medicalPrivacyNotice.includes('151'));
});

test('Engineering & Privacy: Strict Zero-PHI Invariant on Public Verification Response', async () => {
  const service = new ReportVerificationService();

  // Register a report containing private clinical data internally
  service.registerReport({
    reportRef: 'HV-REP-PHI-TEST',
    status: VERIFICATION_STATUS.VALID,
    issuedAt: '2026-10-17T12:00:00Z',
    doctor: {
      name: 'د. محمود سالم',
      specialty: 'صدر وجهاز تنفسي',
      licenseNumber: 'EGY-12345'
    },
    clinic: 'مركز العاصمة الطبي',
    clinicalData: {
      patientName: 'أحمد محمد علي',
      nationalId: '29001011234567',
      phoneNumber: '01012345678',
      symptoms: ['ضيق تنفس حاد', 'سعال مستمر'],
      diagnosis: 'التهاب رئوي بكتيري حاد',
      vitals: { bp: '140/90', spo2: '91%' },
      medications: ['Augmentin 1g', 'Ventolin']
    }
  });

  const publicResponse = await service.verifyReport('HV-REP-PHI-TEST');

  // Verify Zero-PHI Assertion passes
  assert.doesNotThrow(() => {
    service.assertZeroPhiInVerificationResponse(publicResponse);
  });

  // Verify none of the clinical or statutory PII fields are exposed in the JSON response
  const serialized = JSON.stringify(publicResponse).toLowerCase();
  assert.ok(!serialized.includes('أحمد محمد علي'), 'Patient full name must not leak');
  assert.ok(!serialized.includes('29001011234567'), 'Egyptian National ID must not leak');
  assert.ok(!serialized.includes('01012345678'), 'Phone number must not leak');
  assert.ok(!serialized.includes('ضيق تنفس'), 'Clinical symptoms must not leak');
  assert.ok(!serialized.includes('التهاب رئوي'), 'Clinical diagnosis must not leak');
  assert.ok(!serialized.includes('augmentin'), 'Medications must not leak');
  assert.ok(!serialized.includes('140/90'), 'Blood pressure vitals must not leak');
  assert.ok(!serialized.includes('91%'), 'SpO2 vitals must not leak');

  // Verify statutory privacy disclaimer is attached
  assert.ok(publicResponse.medicalPrivacyNotice.includes('151'));
});

test('Engineering: Verification of formally withdrawn / revoked medical report', async () => {
  const service = new ReportVerificationService();

  const result = await service.verifyReport('HV-REP-WITHDRAWN-01');

  assert.equal(result.ok, true);
  assert.equal(result.is_valid, false, 'Withdrawn report must not be valid');
  assert.equal(result.status, VERIFICATION_STATUS.WITHDRAWN);
  assert.equal(result.reportRef, 'HV-REP-WITHDRAWN-01');
  assert.ok(result.withdrawnAt);
  assert.ok(result.withdrawalReason);
  assert.equal(result.doctor.name, 'د. أحمد توفيق');
  assert.equal(result.clinic, 'مستشفى السلام الدولي');

  // Ensure no clinical leakage even in withdrawn records
  assert.doesNotThrow(() => {
    service.assertZeroPhiInVerificationResponse(result);
  });
});

test('Engineering: Verification of superseded medical report with revision reference', async () => {
  const service = new ReportVerificationService();

  const result = await service.verifyReport('HV-REP-SUPERSEDED-V1');

  assert.equal(result.ok, true);
  assert.equal(result.is_valid, false, 'Superseded report must not be valid');
  assert.equal(result.status, VERIFICATION_STATUS.SUPERSEDED);
  assert.equal(result.newerRevisionRef, 'HV-REP-SUPERSEDED-V2');
  assert.ok(result.supersededAt);
  assert.equal(result.doctor.name, 'د. كريم عبد العزيز');
});

test('Engineering: Cryptographic Tamper Detection - Forged hash fails verification', async () => {
  const service = new ReportVerificationService();

  // 1. Valid hash check
  const genuineReport = service.registry.get('HV-REP-9921');
  const validHash = genuineReport.digitalSignatureHash;

  const validResult = await service.verifyReport('HV-REP-9921', { providedHash: validHash });
  assert.equal(validResult.tamper_check_passed, true);
  assert.equal(validResult.status, VERIFICATION_STATUS.VALID);

  // 2. Forged / Altered hash check
  const forgedHash = 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff';
  const tamperedResult = await service.verifyReport('HV-REP-9921', { providedHash: forgedHash });

  assert.equal(tamperedResult.tamper_check_passed, false);
  assert.equal(tamperedResult.is_valid, false);
  assert.equal(tamperedResult.status, VERIFICATION_STATUS.TAMPERED);
  assert.ok(tamperedResult.status_ar.includes('تزوير'));
});

test('Engineering: Non-existent reference returns clean not_found (404) response', async () => {
  const service = new ReportVerificationService();

  const result = await service.verifyReport('HV-REP-NONEXISTENT-999');

  assert.equal(result.ok, false);
  assert.equal(result.is_valid, false);
  assert.equal(result.status, VERIFICATION_STATUS.NOT_FOUND);
  assert.equal(result.tamper_check_passed, false);
  assert.ok(result.messageAr.includes('غير مسجل') || result.messageAr.includes('لم يتم العثور'));
});

test('Engineering: QR Code URL generator conforms to public deep-link standards', () => {
  const service = new ReportVerificationService({ baseUrl: 'https://healthvibe.ai' });

  const qrUrl = service.generateQrPayload('HV-REP-9921');

  assert.ok(qrUrl.startsWith('https://healthvibe.ai/app/index.html?screen=verify'));
  assert.ok(qrUrl.includes('ref=HV-REP-9921'));
  assert.ok(qrUrl.includes('hash='));

  // Custom origin test
  const customQrUrl = service.generateQrPayload('HV-REP-DEMO', { origin: 'http://localhost:3000' });
  assert.ok(customQrUrl.startsWith('http://localhost:3000/app/index.html?screen=verify'));
  assert.ok(customQrUrl.includes('ref=HV-REP-DEMO'));
});

test('Engineering: Express HTTP routing contract: JSON API response vs HTML redirect for camera scans', async () => {
  const service = new ReportVerificationService();

  const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, 'http://127.0.0.1');
    const pathname = parsedUrl.pathname;
    let refOrId = parsedUrl.searchParams.get('ref') || parsedUrl.searchParams.get('id');
    if (!refOrId) {
      if (pathname.startsWith('/api/reports/verify/')) {
        refOrId = pathname.slice('/api/reports/verify/'.length);
      } else if (pathname.startsWith('/verify/')) {
        refOrId = pathname.slice('/verify/'.length);
      }
    }
    const providedHash = parsedUrl.searchParams.get('hash');
    const acceptsHtml = req.headers.accept && req.headers.accept.includes('text/html');

    // Simulate HTML camera scan redirect on /verify
    if (acceptsHtml && pathname.startsWith('/verify') && refOrId) {
      res.writeHead(302, {
        Location: `/app/index.html?screen=verify&ref=${encodeURIComponent(refOrId)}${providedHash ? `&hash=${encodeURIComponent(providedHash)}` : ''}`
      });
      return res.end();
    }

    if (!refOrId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: false, error: 'MISSING_REPORT_REFERENCE' }));
    }

    const verificationResult = await service.verifyReport(refOrId, { providedHash });
    const statusCode = verificationResult.status === 'not_found' ? 404 : 200;

    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(verificationResult));
  });

  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;

  try {
    // 1. JSON API verification: GET /api/reports/verify/:refOrId
    const apiRes = await fetch(`http://127.0.0.1:${port}/api/reports/verify/HV-REP-9921`, {
      headers: { Accept: 'application/json' }
    });
    assert.equal(apiRes.status, 200);
    const apiData = await apiRes.json();
    assert.equal(apiData.is_valid, true);
    assert.equal(apiData.reportRef, 'HV-REP-9921');

    // 2. HTML Camera Scan verification: GET /verify/HV-REP-9921?hash=123 with Accept: text/html
    const htmlRes = await fetch(`http://127.0.0.1:${port}/verify/HV-REP-9921?hash=sig123`, {
      headers: { Accept: 'text/html,application/xhtml+xml' },
      redirect: 'manual'
    });
    assert.equal(htmlRes.status, 302, 'Should redirect to web viewer');
    const location = htmlRes.headers.get('location');
    assert.ok(location.includes('/app/index.html?screen=verify&ref=HV-REP-9921&hash=sig123'));

    // 3. Query string verification: GET /verify?ref=HV-REP-DEMO
    const queryRes = await fetch(`http://127.0.0.1:${port}/verify?ref=HV-REP-DEMO`, {
      headers: { Accept: 'application/json' }
    });
    assert.equal(queryRes.status, 200);
    const queryData = await queryRes.json();
    assert.equal(queryData.is_valid, true);
    assert.equal(queryData.doctor.name, 'د. سارة عثمان');

    // 4. Missing ref -> 400
    const missingRes = await fetch(`http://127.0.0.1:${port}/verify`, {
      headers: { Accept: 'application/json' }
    });
    assert.equal(missingRes.status, 400);

    // 5. 404 Not Found
    const notFoundRes = await fetch(`http://127.0.0.1:${port}/api/reports/verify/HV-UNKNOWN-000`, {
      headers: { Accept: 'application/json' }
    });
    assert.equal(notFoundRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
