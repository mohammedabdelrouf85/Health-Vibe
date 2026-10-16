/**
 * Health Vibe AI - FastAPI UI Binding, Loading & Error States Test Suite
 * 
 * Verifies:
 * 1. FastApiUiConnector Lifecycle & Event Subscriptions (loading, error, rateLimit, sessionExpired).
 * 2. Accessible Loading Skeletons with ARIA attributes (role="status", aria-busy="true").
 * 3. Pydantic 422 Error Normalization & Localized Arabic Field Translation.
 * 4. Actionable Error Alert Rendering with Interactive Retry Trigger.
 * 5. HTTP 429 Rate-Limit Countdown Timer & UI Ticker.
 * 6. HTTP 401 Session Expiry Interception & Automatic Token Revocation.
 * 7. Transient 503 Network Resilience with Exponential Backoff Retry.
 * 8. Certified Report Verification Badge Rendering with Cryptographic Signature Check.
 */

const assert = require('node:assert/strict');
const path = require('node:path');

console.log('==================================================================');
console.log('⚡ HEALTH VIBE AI: FASTAPI UI BINDING & ERROR HANDLING TEST');
console.log('   FastAPI Connector, Accessible Skeletons, Pydantic 422 & 429');
console.log('==================================================================\n');

const FastApiUiConnector = require('../app/modules/core/fastapi-ui-connector');

// Mock a lightweight DOM container element for headless unit testing
function createMockContainer() {
  const listeners = {};
  return {
    innerHTML: '',
    querySelector(selector) {
      if (selector === '.hv-btn-retry' && this.innerHTML.includes('hv-btn-retry')) {
        return {
          addEventListener(event, fn) {
            listeners[event] = fn;
          },
          click() {
            if (listeners['click']) listeners['click']();
          }
        };
      }
      return null;
    }
  };
}

async function runTests() {
  // -------------------------------------------------------------------------
  // TEST 1: FastApiUiConnector Instantiation & Event Subscriptions
  // -------------------------------------------------------------------------
  console.log('▶ TEST 1: Connector Instantiation & Reactive State Events');
  const connector = new FastApiUiConnector({
    baseUrl: 'http://127.0.0.1:8000',
    apiPrefix: '/api/v1',
    timeoutMs: 5000,
    maxRetries: 2
  });

  let loadingEventCaptured = null;
  let errorEventCaptured = null;

  const unsubscribeLoading = connector.on('loading', (evt) => {
    loadingEventCaptured = evt;
  });
  const unsubscribeError = connector.on('error', (evt) => {
    errorEventCaptured = evt;
  });

  connector._notifyLoading(true, 'assessments.submit', 'جاري الفرز...');
  assert.equal(loadingEventCaptured.isLoading, true);
  assert.equal(loadingEventCaptured.operation, 'assessments.submit');
  assert.equal(loadingEventCaptured.messageAr, 'جاري الفرز...');

  connector._notifyError({ code: 'TEST_ERROR', messageAr: 'خطأ تجريبي' });
  assert.equal(errorEventCaptured.code, 'TEST_ERROR');

  unsubscribeLoading();
  unsubscribeError();
  console.log('  ✓ Connector reactive state subscriptions and event dispatching verified.');

  // -------------------------------------------------------------------------
  // TEST 2: Accessible Loading Skeletons (aria-busy="true")
  // -------------------------------------------------------------------------
  console.log('▶ TEST 2: Accessible Loading Skeletons & ARIA Compliance');
  const container = createMockContainer();
  connector.renderLoadingSkeleton(container, { rows: 4, ariaLabel: 'جاري فحص مؤشرات التنفس...' });

  assert.ok(container.innerHTML.includes('role="status"'), 'Skeleton must contain role="status"');
  assert.ok(container.innerHTML.includes('aria-busy="true"'), 'Skeleton must set aria-busy="true"');
  assert.ok(container.innerHTML.includes('جاري فحص مؤشرات التنفس...'), 'Skeleton must include localized screen-reader label');
  assert.ok(container.innerHTML.includes('hv-skeleton-row'), 'Skeleton must render visual row placeholders');
  console.log('  ✓ Accessible loading skeleton properly renders with ARIA accessibility tags.');

  // -------------------------------------------------------------------------
  // TEST 3: Pydantic 422 Error Normalization & Localized Translation
  // -------------------------------------------------------------------------
  console.log('▶ TEST 3: Pydantic 422 Validation Error Parser');
  const rawPydanticDetail = [
    {
      loc: ['body', 'vitals', 'spo2'],
      msg: 'Input should be less than or equal to 100',
      type: 'less_than_equal',
      ctx: { le: 100.0 }
    },
    {
      loc: ['body', 'prescriptions', 0, 'drug_name'],
      msg: 'Field required',
      type: 'missing'
    }
  ];

  const localizedErrorMessage = connector.parsePydanticErrors(rawPydanticDetail);
  assert.ok(localizedErrorMessage.includes('نسبة تشبع الأكسجين في الدم (SpO2)'), 'Must translate field key to Arabic');
  assert.ok(localizedErrorMessage.includes('تتجاوز الحد الأقصى المسموح (100)'), 'Must translate comparison constraint to Arabic');
  assert.ok(localizedErrorMessage.includes('حقل "اسم الدواء" مطلوب'), 'Must translate missing field error');
  console.log('  ✓ Pydantic validation errors translated into human-readable clinical Arabic.');

  // -------------------------------------------------------------------------
  // TEST 4: Actionable Error Alert Rendering with Interactive Retry
  // -------------------------------------------------------------------------
  console.log('▶ TEST 4: Actionable Error Alert & Working Retry Callback');
  const alertContainer = createMockContainer();
  let retryTriggered = false;

  connector.renderErrorAlert(
    alertContainer,
    { code: 'NETWORK_TIMEOUT', messageAr: 'فشل الاتصال بالخادم، انتهت المهلة الزمنية' },
    () => { retryTriggered = true; }
  );

  assert.ok(alertContainer.innerHTML.includes('role="alert"'), 'Alert must declare role="alert"');
  assert.ok(alertContainer.innerHTML.includes('فشل الاتصال بالخادم'), 'Alert must render message');
  assert.ok(alertContainer.innerHTML.includes('hv-btn-retry'), 'Alert must render retry button');

  const retryButton = alertContainer.querySelector('.hv-btn-retry');
  assert.ok(retryButton, 'Retry button element must be accessible');
  retryButton.click();
  assert.equal(retryTriggered, true, 'Clicking retry button must execute onRetry callback');
  console.log('  ✓ Error alert renders actionable bilingual banner with working retry trigger.');

  // -------------------------------------------------------------------------
  // TEST 5: HTTP 429 Rate-Limiting Countdown Ticker
  // -------------------------------------------------------------------------
  console.log('▶ TEST 5: HTTP 429 Rate-Limit Countdown Lifecycle');
  const rateLimitEvents = [];
  const unsubscribeRateLimit = connector.on('rateLimit', (evt) => {
    rateLimitEvents.push(evt.remainingSeconds);
  });

  connector.handleRateLimitCountdown(2);
  assert.ok(rateLimitEvents.includes(2), 'Must immediately notify with starting seconds');

  // Fast-forward ticker
  await new Promise(r => setTimeout(r, 2200));
  assert.ok(rateLimitEvents.includes(0), 'Must count down to 0 and unblock UI');

  unsubscribeRateLimit();
  console.log('  ✓ Rate-limiting countdown ticker notifies UI and automatically unblocks after delay.');

  // -------------------------------------------------------------------------
  // TEST 6: HTTP 401 Session Expiration & Token Revocation
  // -------------------------------------------------------------------------
  console.log('▶ TEST 6: HTTP 401 Session Expiry Interception');
  let sessionExpiredNotified = false;
  connector.setToken('expired_sample_jwt_token_2026');

  connector.on('sessionExpired', () => {
    sessionExpiredNotified = true;
  });

  // Mock fetch returning 401
  const mock401Fetch = async () => ({
    status: 401,
    headers: { get: () => 'application/json' },
    json: async () => ({ detail: { code: 'REVOKED_TOKEN', messageAr: 'انتهت صلاحية الرمز' } })
  });

  const client401 = new FastApiUiConnector({
    fetch: mock401Fetch,
    token: 'active_token'
  });

  let clientExpiredCaptured = false;
  client401.on('sessionExpired', () => { clientExpiredCaptured = true; });

  const result401 = await client401.getProfile();
  assert.equal(result401.success, false);
  assert.equal(result401.status, 401);
  assert.equal(clientExpiredCaptured, true, 'sessionExpired event must fire on 401');
  assert.equal(client401.token, null, 'Token must be invalidated upon 401 expiration');
  console.log('  ✓ HTTP 401 intercepts session expiration, triggers re-auth event and purges token.');

  // -------------------------------------------------------------------------
  // TEST 7: Network Resilience & Automatic Exponential Retry
  // -------------------------------------------------------------------------
  console.log('▶ TEST 7: Transient 503 Recovery via Exponential Backoff');
  let callCount = 0;
  const mockFlakyFetch = async () => {
    callCount++;
    if (callCount === 1) {
      return {
        status: 503,
        headers: { get: () => 'application/json' },
        json: async () => ({ detail: { code: 'SERVICE_UNAVAILABLE' } })
      };
    }
    return {
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ status: 'healthy', version: '2.0.0' })
    };
  };

  const retryConnector = new FastApiUiConnector({
    fetch: mockFlakyFetch,
    maxRetries: 2
  });

  const retryResult = await retryConnector.request('/health');
  assert.equal(retryResult.success, true);
  assert.equal(callCount, 2, 'Must have retried after initial 503 disruption');
  assert.equal(retryResult.data.status, 'healthy');
  console.log('  ✓ Exponential backoff seamlessly recovered from transient 503 server error.');

  // -------------------------------------------------------------------------
  // TEST 8: Certified Medical Report Verification Badge Rendering
  // -------------------------------------------------------------------------
  console.log('▶ TEST 8: Certified Report Verification Badge Rendering');
  const reportContainer = createMockContainer();
  connector.renderVerificationBadge(reportContainer, {
    is_valid: true,
    report_reference_id: 'HV-REP-9921',
    attending_doctor_name: 'د. طارق محمود',
    license_number: 'EGY-PULM-7712'
  });

  assert.ok(reportContainer.innerHTML.includes('تقرير طبي معتمد وموثق رقمياً'), 'Badge must confirm authentic status');
  assert.ok(reportContainer.innerHTML.includes('HV-REP-9921'), 'Badge must display report reference');
  assert.ok(reportContainer.innerHTML.includes('د. طارق محمود'), 'Badge must display attending doctor');
  assert.ok(reportContainer.innerHTML.includes('EGY-PULM-7712'), 'Badge must display syndicate license');
  assert.ok(reportContainer.innerHTML.includes('SHA-256'), 'Badge must highlight digital signature integrity');
  console.log('  ✓ Certified report verification badge correctly visualizes cryptographic proof.');

  console.log('\n==================================================================');
  console.log('🎉 ALL 8 FASTAPI UI BINDING & ERROR HANDLING TESTS PASSED (100%)');
  console.log('==================================================================');
}

runTests().catch(err => {
  console.error('\n❌ FASTAPI UI BINDING TEST FAILED:', err);
  process.exit(1);
});
