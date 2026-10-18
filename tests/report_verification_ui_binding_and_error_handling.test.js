/**
 * Test Suite: Public Report Verification UI Binding, Progress States & Error Handling
 * Benchmarked to Docus AI Clinical UX Guidelines, Egyptian Law 151/2020, & HIPAA § 164.312(b)
 *
 * Verifies:
 * 1. DOM layout completeness in app/index.html (#screen-verify-report, #verifyReportContainer, scripts).
 * 2. Search / Entry Card rendering when no reportRef is provided in query params.
 * 3. Loading progress skeleton with accessible ARIA attributes (role="status", aria-busy="true", spinner).
 * 4. Valid certified report card rendering with physician credentials, timestamp, digital signature, and zero PHI.
 * 5. Tampered report fraud prevention card with cryptographic mismatch alert and Law 51/1981 legal notice.
 * 6. Superseded revision card with reactive CTA button to seamlessly navigate to newer revision.
 * 7. Withdrawn report card displaying formal retraction reason and date while preserving PHI isolation.
 * 8. Not-Found (404) card with reference highlight and fallback search trigger.
 * 9. Network error resilience with interactive retry button (#btnRetryReportVerification).
 * 10. Bilingual parity across English and Arabic interfaces.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Mock a lightweight DOM container element for headless unit testing
function createMockContainer() {
  const listeners = {};
  const container = {
    innerHTML: '',
    querySelector(selector) {
      const cleanSel = selector.replace(/^[#.]/, '');
      // Check if ID or class is in innerHTML
      if (this.innerHTML.includes(`id="${cleanSel}"`) || this.innerHTML.includes(`class="` + cleanSel) || this.innerHTML.includes(`class="${cleanSel} `)) {
        return {
          id: cleanSel,
          value: this._values?.[cleanSel] || '',
          addEventListener(event, fn) {
            listeners[`${cleanSel}:${event}`] = fn;
          },
          dispatchEvent(event) {
            const fn = listeners[`${cleanSel}:${event.type}`];
            if (fn) fn(event);
          },
          click() {
            const fn = listeners[`${cleanSel}:click`];
            if (fn) fn({ type: 'click', preventDefault: () => {} });
          }
        };
      }
      return null;
    },
    _values: {},
    setInputValue(id, val) {
      if (!this._values) this._values = {};
      this._values[id] = val;
    }
  };
  return container;
}

// Ensure mock global environment
global.currentLanguage = 'ar';
global.HealthVibes = global.HealthVibes || {};

const ReportsService = require('../app/modules/reports/reports-service');
const ReportsUI = require('../app/modules/reports/reports-ui');

test('UI BINDING 1: app/index.html contains verify-report screen and script declarations', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');

  assert.ok(
    indexHtml.includes('id="screen-verify-report"'),
    'app/index.html must declare <section id="screen-verify-report">'
  );
  assert.ok(
    indexHtml.includes('id="verifyReportContainer"'),
    'app/index.html must declare <div id="verifyReportContainer">'
  );
  assert.ok(
    indexHtml.includes('modules/reports/reports-service.js'),
    'app/index.html must load reports-service.js'
  );
  assert.ok(
    indexHtml.includes('modules/reports/reports-ui.js'),
    'app/index.html must load reports-ui.js'
  );
});

test('UI BINDING 2: Empty reference renders Search & QR Entry Card with Zero-PHI notice', async () => {
  const container = createMockContainer();
  let stateNotification = null;

  await ReportsUI.renderVerificationView(container, '', {
    onStateChange: (state, payload) => {
      stateNotification = { state, payload };
    }
  });

  assert.ok(container.innerHTML.includes('id="verifySearchCard"'), 'Must render #verifySearchCard');
  assert.ok(container.innerHTML.includes('id="verifyReportRefInput"'), 'Must render reference input');
  assert.ok(container.innerHTML.includes('id="verifyReportHashInput"'), 'Must render hash input');
  assert.ok(container.innerHTML.includes('id="btnSubmitVerificationRef"'), 'Must render submit button');
  assert.ok(container.innerHTML.includes('151 لسنة 2020'), 'Must cite Egyptian Law 151/2020 privacy mandate');
  assert.equal(stateNotification.state, 'idle');
});

test('UI BINDING 3: Loading Progress State renders accessible skeleton and spinner', async () => {
  const container = createMockContainer();
  const stateTransitions = [];

  // Mock verifyReportAuthenticity to inspect intermediate loading markup
  const originalVerify = global.HealthVibes.ReportsService.verifyReportAuthenticity;
  let loadingHtmlSnapshot = '';

  global.HealthVibes.ReportsService.verifyReportAuthenticity = async (ref) => {
    loadingHtmlSnapshot = container.innerHTML;
    return { ok: true, status: 'valid', reportRef: ref };
  };

  try {
    await ReportsUI.renderVerificationView(container, 'HV-REP-9921', {
      onStateChange: (state, payload) => {
        stateTransitions.push({ state, payload });
      }
    });

    assert.ok(loadingHtmlSnapshot.includes('id="verifyLoadingContainer"'), 'Loading container must be rendered');
    assert.ok(loadingHtmlSnapshot.includes('id="verifyScreenSpinner"'), 'Spinner must be rendered');
    assert.ok(loadingHtmlSnapshot.includes('role="status"'), 'Accessibility role="status" must be present');
    assert.ok(loadingHtmlSnapshot.includes('aria-busy="true"'), 'Accessibility aria-busy="true" must be present');
    assert.equal(stateTransitions[0].state, 'loading');
    assert.equal(stateTransitions[0].payload.reportRef, 'HV-REP-9921');
  } finally {
    global.HealthVibes.ReportsService.verifyReportAuthenticity = originalVerify;
  }
});

test('UI BINDING 4: Valid Certified Report Card renders doctor credentials, HMAC signature, and strict ZERO-PHI', async () => {
  const container = createMockContainer();
  const mockPayload = {
    ok: true,
    status: 'valid',
    reportRef: 'HV-REP-7731',
    clinic: 'مركز النيل التخصصي للأمراض الصدرية',
    issuedAt: '2026-08-15T14:30:00.000Z',
    doctor: {
      name: 'د. تامر حسني شحاتة',
      specialty: 'أمراض الصدر والحساسية',
      licenseNumber: 'EMS-74198'
    },
    digitalSignature: {
      algorithm: 'HMAC-SHA256',
      hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      verified: true
    },
    authenticityStatement: 'تم التحقق من صحة هذا السجل ومطابقة التوقيع الرقمي مع السجل السريري المعتمد.',
    medicalPrivacyNotice: 'التزاماً بقانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020، يتم حجب التشخيص السريري والأعراض.'
  };

  const originalVerify = global.HealthVibes.ReportsService.verifyReportAuthenticity;
  global.HealthVibes.ReportsService.verifyReportAuthenticity = async () => mockPayload;

  try {
    let finalState = null;
    await ReportsUI.renderVerificationView(container, 'HV-REP-7731', {
      onStateChange: (state) => { finalState = state; }
    });

    assert.equal(finalState, 'valid');
    assert.ok(container.innerHTML.includes('id="verifyValidCard"'), 'Must render #verifyValidCard');
    assert.ok(container.innerHTML.includes('id="verifyValidBadge"'), 'Must render #verifyValidBadge');
    assert.ok(container.innerHTML.includes('HV-REP-7731'), 'Must display reportRef');
    assert.ok(container.innerHTML.includes('د. تامر حسني شحاتة'), 'Must display physician name');
    assert.ok(container.innerHTML.includes('EMS-74198'), 'Must display Syndicate license number');
    assert.ok(container.innerHTML.includes('مركز النيل التخصصي للأمراض الصدرية'), 'Must display clinic name');
    assert.ok(container.innerHTML.includes('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'), 'Must render digital signature hash');
    assert.ok(container.innerHTML.includes('id="verifyCryptoVerifiedBadge"'), 'Must render cryptographic match verified badge');
    assert.ok(container.innerHTML.includes('id="verifyPrivacyNotice"'), 'Must render privacy notice');

    // Strict ZERO-PHI Verification
    const prohibitedWords = ['ربو', 'سعال', 'asthma', 'cough', 'diagnosis', 'تشخيص', 'علاج', 'prednisolone', 'spo2', '92%'];
    const lowerHtml = container.innerHTML.toLowerCase();
    for (const word of prohibitedWords) {
      assert.ok(!lowerHtml.includes(`>${word}<`), `Zero-PHI violation: html contained clinical term '${word}'`);
    }
  } finally {
    global.HealthVibes.ReportsService.verifyReportAuthenticity = originalVerify;
  }
});

test('UI BINDING 5: Tampered Report Card renders high-visibility alert, Law 51/1981 warning, and fraud report CTA', async () => {
  const container = createMockContainer();
  const mockPayload = {
    ok: false,
    status: 'tampered',
    reportRef: 'HV-REP-FORGED-01',
    reason: 'Cryptographic signature mismatch. Document may have been modified.',
    reasonAr: 'التوقيع الرقمي المشفر لهذا التقرير غير مطابق للوثيقة الأصلية المعتمدة الصادرة من الطبيب المعالج.'
  };

  const originalVerify = global.HealthVibes.ReportsService.verifyReportAuthenticity;
  global.HealthVibes.ReportsService.verifyReportAuthenticity = async () => mockPayload;

  try {
    let finalState = null;
    await ReportsUI.renderVerificationView(container, 'HV-REP-FORGED-01', {
      onStateChange: (state) => { finalState = state; }
    });

    assert.equal(finalState, 'tampered');
    assert.ok(container.innerHTML.includes('id="verifyTamperedCard"'), 'Must render #verifyTamperedCard');
    assert.ok(container.innerHTML.includes('id="verifyTamperedBadge"'), 'Must render #verifyTamperedBadge');
    assert.ok(container.innerHTML.includes('فشل التحقق الرقمي من صحة التقرير'), 'Must render mismatch alert');
    assert.ok(container.innerHTML.includes('قانون تنظيم مهنة الطب رقم 51 لسنة 1981'), 'Must cite Egyptian Law 51/1981');
    assert.ok(container.innerHTML.includes('id="btnReportFraudAlert"'), 'Must render fraud reporting button');
  } finally {
    global.HealthVibes.ReportsService.verifyReportAuthenticity = originalVerify;
  }
});

test('UI BINDING 6: Superseded Revision Card provides reactive CTA to view newer approved revision', async () => {
  const container = createMockContainer();
  const mockSupersededPayload = {
    ok: true,
    status: 'superseded',
    reportRef: 'HV-REP-4401-REV1',
    newerRevisionRef: 'HV-REP-4401-REV2',
    revisionNumber: 1,
    doctor: { name: 'د. سارة عادل', licenseNumber: 'EMS-66210' },
    clinic: 'مستشفى السلام الدولي',
    supersededNoticeAr: 'تم استبدال هذه النسخة (الإصدار #1) بإصدار طبي سريري أحدث ومعتمد من قِبل الطبيب المعالج.'
  };

  let queriedRef = '';
  const originalVerify = global.HealthVibes.ReportsService.verifyReportAuthenticity;
  global.HealthVibes.ReportsService.verifyReportAuthenticity = async (ref) => {
    queriedRef = ref;
    if (ref === 'HV-REP-4401-REV1') return mockSupersededPayload;
    return { ok: true, status: 'valid', reportRef: 'HV-REP-4401-REV2' };
  };

  try {
    let finalState = null;
    await ReportsUI.renderVerificationView(container, 'HV-REP-4401-REV1', {
      onStateChange: (state) => { finalState = state; }
    });

    assert.equal(finalState, 'superseded');
    assert.ok(container.innerHTML.includes('id="verifySupersededCard"'), 'Must render #verifySupersededCard');
    assert.ok(container.innerHTML.includes('id="verifySupersededBadge"'), 'Must render #verifySupersededBadge');
    assert.ok(container.innerHTML.includes('HV-REP-4401-REV2'), 'Must display newer revision ref');
    assert.ok(container.innerHTML.includes('id="btnViewNewerRevision"'), 'Must render CTA button for newer revision');

    // Simulate clicking the CTA button
    const viewNewerBtn = container.querySelector('#btnViewNewerRevision');
    assert.ok(viewNewerBtn, 'btnViewNewerRevision must be found');
    viewNewerBtn.click();

    // Give microtask tick for async re-render
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(queriedRef, 'HV-REP-4401-REV2', 'Clicking CTA must trigger verification of newer revision');
  } finally {
    global.HealthVibes.ReportsService.verifyReportAuthenticity = originalVerify;
  }
});

test('UI BINDING 7: Withdrawn Report Card renders withdrawal date, reason, and physician signature', async () => {
  const container = createMockContainer();
  const mockPayload = {
    ok: true,
    status: 'withdrawn',
    reportRef: 'HV-REP-VOID-99',
    withdrawnAt: '2026-09-01T10:00:00.000Z',
    withdrawalReason: 'تحديث سريري بناءً على نتائج أشعة مقطعية جديدة',
    doctor: { name: 'د. خالد عبد الرحمن', licenseNumber: 'EMS-33190' },
    clinic: 'مركز القاهرة للرعاية التنفسية',
    medicalPrivacyNotice: 'التزاماً بقانون 151 لسنة 2020، يتم حجب البيانات السريرية.'
  };

  const originalVerify = global.HealthVibes.ReportsService.verifyReportAuthenticity;
  global.HealthVibes.ReportsService.verifyReportAuthenticity = async () => mockPayload;

  try {
    let finalState = null;
    await ReportsUI.renderVerificationView(container, 'HV-REP-VOID-99', {
      onStateChange: (state) => { finalState = state; }
    });

    assert.equal(finalState, 'withdrawn');
    assert.ok(container.innerHTML.includes('id="verifyWithdrawnCard"'), 'Must render #verifyWithdrawnCard');
    assert.ok(container.innerHTML.includes('id="verifyWithdrawnBadge"'), 'Must render #verifyWithdrawnBadge');
    assert.ok(container.innerHTML.includes('تم سحب هذا التقرير الطبي رسمياً'), 'Must render formal withdrawal title');
    assert.ok(container.innerHTML.includes('تحديث سريري بناءً على نتائج أشعة مقطعية جديدة'), 'Must display withdrawal reason');
    assert.ok(container.innerHTML.includes('د. خالد عبد الرحمن'), 'Must display doctor identity');
  } finally {
    global.HealthVibes.ReportsService.verifyReportAuthenticity = originalVerify;
  }
});

test('UI BINDING 8: Not-Found (404) card renders reference highlight and search reset', async () => {
  const container = createMockContainer();
  const mockPayload = {
    ok: false,
    status: 'not_found',
    reportRef: 'HV-REP-NONEXISTENT'
  };

  const originalVerify = global.HealthVibes.ReportsService.verifyReportAuthenticity;
  global.HealthVibes.ReportsService.verifyReportAuthenticity = async () => mockPayload;

  try {
    let finalState = null;
    await ReportsUI.renderVerificationView(container, 'HV-REP-NONEXISTENT', {
      onStateChange: (state) => { finalState = state; }
    });

    assert.equal(finalState, 'not_found');
    assert.ok(container.innerHTML.includes('id="verifyNotFoundCard"'), 'Must render #verifyNotFoundCard');
    assert.ok(container.innerHTML.includes('id="verifyNotFoundBadge"'), 'Must render #verifyNotFoundBadge');
    assert.ok(container.innerHTML.includes('HV-REP-NONEXISTENT'), 'Must highlight entered ref');
    assert.ok(container.innerHTML.includes('id="btnSearchAnotherReport"'), 'Must render search reset button');

    // Click search another report button
    const searchAnotherBtn = container.querySelector('#btnSearchAnotherReport');
    searchAnotherBtn.click();
    await new Promise(resolve => setTimeout(resolve, 20));

    assert.ok(container.innerHTML.includes('id="verifySearchCard"'), 'Must return to search card view');
  } finally {
    global.HealthVibes.ReportsService.verifyReportAuthenticity = originalVerify;
  }
});

test('UI BINDING 9: Network Error Resilience renders retry button and re-triggers verification', async () => {
  const container = createMockContainer();
  let callCount = 0;
  let retryCallbackFired = false;

  const originalVerify = global.HealthVibes.ReportsService.verifyReportAuthenticity;
  global.HealthVibes.ReportsService.verifyReportAuthenticity = async (ref) => {
    callCount++;
    if (callCount === 1) {
      return { ok: false, status: 'network_error', messageAr: 'فشل الاتصال بالخادم. يرجى إعادة المحاولة.' };
    }
    return { ok: true, status: 'valid', reportRef: ref };
  };

  try {
    await ReportsUI.renderVerificationView(container, 'HV-REP-RETRY-01', {
      onRetry: () => { retryCallbackFired = true; }
    });

    assert.equal(callCount, 1);
    assert.ok(container.innerHTML.includes('id="verifyNetworkErrorCard"'), 'Must render #verifyNetworkErrorCard');
    assert.ok(container.innerHTML.includes('id="btnRetryReportVerification"'), 'Must render retry button');

    // Click retry
    const retryBtn = container.querySelector('#btnRetryReportVerification');
    retryBtn.click();
    await new Promise(resolve => setTimeout(resolve, 30));

    assert.equal(retryCallbackFired, true, 'onRetry callback must fire');
    assert.equal(callCount, 2, 'Second call to verifyReportAuthenticity must occur');
    assert.ok(container.innerHTML.includes('id="verifyValidCard"'), 'Valid card must render after successful retry');
  } finally {
    global.HealthVibes.ReportsService.verifyReportAuthenticity = originalVerify;
  }
});

test('UI BINDING 10: Bilingual Parity - English interface rendering', async () => {
  const container = createMockContainer();
  const mockPayload = {
    ok: true,
    status: 'valid',
    reportRef: 'HV-REP-EN-01',
    clinic: 'Health Vibe Chest Center',
    issuedAt: '2026-08-15T14:30:00.000Z',
    doctor: {
      name: 'Dr. Tamer Hosny',
      specialty: 'Pulmonology & Allergy',
      licenseNumber: 'EMS-74198'
    },
    digitalSignature: {
      hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    },
    authenticityStatement: 'This medical record was digitally verified.',
    medicalPrivacyNotice: 'Medical content protected by Egyptian Law 151/2020.'
  };

  const originalVerify = global.HealthVibes.ReportsService.verifyReportAuthenticity;
  global.HealthVibes.ReportsService.verifyReportAuthenticity = async () => mockPayload;

  try {
    await ReportsUI.renderVerificationView(container, 'HV-REP-EN-01', { lang: 'en' });

    assert.ok(container.innerHTML.includes('Certified Official Report'), 'English badge must render');
    assert.ok(container.innerHTML.includes('Authenticity Verified & Valid'), 'English title must render');
    assert.ok(container.innerHTML.includes('Dr. Tamer Hosny'), 'English doctor name must render');
    assert.ok(container.innerHTML.includes('Health Vibe Chest Center'), 'English clinic name must render');
    assert.ok(container.innerHTML.includes('Digital Signature (HMAC-SHA256):'), 'English signature header must render');
  } finally {
    global.HealthVibes.ReportsService.verifyReportAuthenticity = originalVerify;
  }
});
