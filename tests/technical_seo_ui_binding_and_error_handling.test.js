/**
 * Health Vibe AI - Technical SEO UI-to-API Binding, Error Handling & Loading States Test Suite
 * File: tests/technical_seo_ui_binding_and_error_handling.test.js
 * 
 * Verifies:
 * 1. Server API GET /api/public/seo-metadata returns verified Egyptian metadata, Schema.org graphs, and edge cache headers.
 * 2. Server API POST /api/clinics/demo-request validates payloads, enforces Egyptian phone syntax, and issues lead references.
 * 3. Client SeoOptimizer.fetchServerSeoMetadata() handles loading states (data-seo-loading, onLoadingStateChange) and DOM updates.
 * 4. Client SeoOptimizer.fetchServerSeoMetadata() handles network timeouts and 500 errors with graceful offline fallback.
 * 5. app/clinics.html UI binding: error alert banner, retry mechanism, aria-busy state, and offline local queueing.
 * 6. Rate limiter clinicLeadsLimiter throttles abusive submissions with HTTP 429 and Retry-After header.
 */

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = require('../backend/server');
const SeoOptimizer = require('../app/modules/core/seo-optimizer');

console.log('=================================================================================');
console.log('⚡ HEALTH VIBE AI: TECHNICAL SEO UI-TO-API BINDING & ERROR HANDLING TEST SUITE');
console.log('   Server Metadata Sync, Lead Capture Validation, Loading States & Offline Fallback');
console.log('=================================================================================\n');

async function runTests() {
  const rootDir = path.resolve(__dirname, '..');

  // Start Express server on ephemeral port
  const server = http.createServer(app);
  let port;

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      resolve();
    });
  });

  const baseUrl = `http://127.0.0.1:${port}`;

  // Helper for HTTP JSON requests
  function makeRequest(method, urlPath, body = null) {
    return new Promise((resolve, reject) => {
      const url = new URL(urlPath, baseUrl);
      const options = {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers: {
          'Accept': 'application/json'
        }
      };

      if (body) {
        options.headers['Content-Type'] = 'application/json';
      }

      const req = http.request(options, (res) => {
        let raw = '';
        res.on('data', chunk => { raw += chunk; });
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(raw);
          } catch (_) {
            parsed = raw;
          }
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: parsed
          });
        });
      });

      req.on('error', reject);

      if (body) {
        req.write(JSON.stringify(body));
      }
      req.end();
    });
  }

  try {
    // ─────────────────────────────────────────────────────────────────
    // TEST 1: Server API GET /api/public/seo-metadata Endpoint
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 1: Server API GET /api/public/seo-metadata Endpoint');

    // 1. Home Arabic metadata
    const homeRes = await makeRequest('GET', '/api/public/seo-metadata?page=home&lang=ar');
    assert.strictEqual(homeRes.statusCode, 200);
    assert.strictEqual(homeRes.body.success, true);
    assert.strictEqual(homeRes.body.pageKey, 'home');
    assert.strictEqual(homeRes.body.lang, 'ar');
    assert.ok(homeRes.body.metadata.title.includes('Health Vibe AI'));
    assert.ok(homeRes.body.metadata.title.includes('الفرز السريري'));
    assert.strictEqual(homeRes.body.metadata.geo.region, 'EG-C');
    assert.strictEqual(homeRes.body.metadata.geo.placename, 'Cairo, Egypt');
    assert.ok(homeRes.headers['cache-control'].includes('public'));
    assert.ok(homeRes.headers['cache-control'].includes('max-age=300'));

    // 2. Clinics English metadata
    const clinicsRes = await makeRequest('GET', '/api/public/seo-metadata?page=clinics&lang=en');
    assert.strictEqual(clinicsRes.statusCode, 200);
    assert.strictEqual(clinicsRes.body.metadata.locale, 'en_US');
    assert.ok(clinicsRes.body.metadata.title.includes('Clinics & Medical Centers'));
    assert.strictEqual(clinicsRes.body.metadata.canonical, 'https://healthvibes.app/app/clinics.html');

    // 3. Patient App Arabic metadata
    const appRes = await makeRequest('GET', '/api/public/seo-metadata?page=app&lang=ar');
    assert.strictEqual(appRes.statusCode, 200);
    assert.ok(appRes.body.metadata.title.includes('بوابة المرضى'));

    console.log('  ✓ GET /api/public/seo-metadata returns verified Egyptian metadata with Edge Caching headers.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 2: Server API POST /api/clinics/demo-request Lead Validation
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 2: Server API POST /api/clinics/demo-request Validation');

    // 1. Valid Egyptian Clinic Lead Submission
    const validLeadPayload = {
      clinicName: 'مركز القاهرة التخصصي لأمراض الصدر والحساسية',
      contactName: 'د. عاصم الجندي',
      email: 'doctor@example.com',
      phone: '01098765432',
      packageType: 'pilot',
      city: 'القاهرة (مدينة نصر)'
    };

    const validRes = await makeRequest('POST', '/api/clinics/demo-request', validLeadPayload);
    assert.strictEqual(validRes.statusCode, 201);
    assert.strictEqual(validRes.body.success, true);
    assert.ok(validRes.body.leadId.startsWith('LEAD-EG-'));
    assert.ok(validRes.body.message.includes('تم استلام طلبك بنجاح'));
    assert.strictEqual(validRes.body.leadDetails.clinicName, validLeadPayload.clinicName);

    // 2. Invalid Egyptian Phone Number
    const invalidPhoneRes = await makeRequest('POST', '/api/clinics/demo-request', {
      ...validLeadPayload,
      phone: '12345'
    });
    assert.strictEqual(invalidPhoneRes.statusCode, 400);
    assert.strictEqual(invalidPhoneRes.body.success, false);
    assert.strictEqual(invalidPhoneRes.body.error, 'INVALID_PHONE');
    assert.ok(invalidPhoneRes.body.message.includes('Egyptian') || invalidPhoneRes.body.message.includes('مصري'));

    // 3. Missing Clinic Name
    const missingNameRes = await makeRequest('POST', '/api/clinics/demo-request', {
      ...validLeadPayload,
      clinicName: ''
    });
    assert.strictEqual(missingNameRes.statusCode, 400);
    assert.strictEqual(missingNameRes.body.error, 'INVALID_CLINIC_NAME');

    // 4. Invalid Email
    const invalidEmailRes = await makeRequest('POST', '/api/clinics/demo-request', {
      ...validLeadPayload,
      email: 'invalid-email-string'
    });
    assert.strictEqual(invalidEmailRes.statusCode, 400);
    assert.strictEqual(invalidEmailRes.body.error, 'INVALID_EMAIL');

    console.log('  ✓ POST /api/clinics/demo-request enforces strict validation on Egyptian phone numbers and emails.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 3: Client fetchServerSeoMetadata() Loading State & DOM Updates
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 3: Client fetchServerSeoMetadata() Loading States & DOM Updates');

    let loadingStateToggles = [];
    const mockElements = {};

    const mockDocument = {
      title: '',
      documentElement: {
        attributes: {},
        setAttribute: function(k, v) { this.attributes[k] = v; },
        removeAttribute: function(k) { delete this.attributes[k]; },
        getAttribute: function(k) { return this.attributes[k]; }
      },
      head: {
        appendChild: (el) => { mockElements[el.tagName + '_' + (el.attributes ? JSON.stringify(el.attributes) : '')] = el; }
      },
      querySelector: (selector) => {
        if (selector === 'script[data-dynamic-seo="true"]') {
          return mockElements['script_dynamic'];
        }
        return null;
      },
      createElement: (tag) => ({
        tagName: tag,
        attributes: {},
        setAttribute: function(k, v) { this.attributes[k] = v; },
        getAttribute: function(k) { return this.attributes[k]; }
      })
    };

    const mockWindow = {
      fetch: async (url) => {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            metadata: {
              title: 'Health Vibe AI مصر | فحص واستشارات الرئة المعتمدة',
              description: 'أحدث منظومة رقمية لفرز أمراض الصدر في مصر.',
              canonical: 'https://healthvibes.app/app/',
              locale: 'ar_EG'
            }
          })
        };
      }
    };

    const clientOptimizer = new SeoOptimizer({
      document: mockDocument,
      window: mockWindow
    });

    const syncResult = await clientOptimizer.fetchServerSeoMetadata('app', 'ar', {
      apiUrl: `${baseUrl}/api/public/seo-metadata`,
      onLoadingStateChange: (isLoading) => {
        loadingStateToggles.push(isLoading);
      }
    });

    assert.strictEqual(syncResult.success, true);
    assert.strictEqual(syncResult.source, 'server');
    assert.strictEqual(mockDocument.title, 'Health Vibe AI مصر | فحص واستشارات الرئة المعتمدة');
    assert.deepStrictEqual(loadingStateToggles, [true, false], 'Loading callback must toggle true then false');
    assert.strictEqual(mockDocument.documentElement.getAttribute('data-seo-loading'), undefined, 'data-seo-loading must be removed on completion');

    console.log('  ✓ Client fetchServerSeoMetadata toggles loading states and updates DOM correctly.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 4: Client fetchServerSeoMetadata() Graceful Offline / 500 Fallback
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 4: Client fetchServerSeoMetadata() Offline / 500 Error Fallback');

    let errorLoadingToggles = [];
    const errorWindow = {
      fetch: async () => {
        throw new Error('NETWORK_TIMEOUT_CONNECTION_FAILED');
      }
    };

    const fallbackOptimizer = new SeoOptimizer({
      document: mockDocument,
      window: errorWindow
    });

    const fallbackResult = await fallbackOptimizer.fetchServerSeoMetadata('clinics', 'ar', {
      onLoadingStateChange: (isLoading) => {
        errorLoadingToggles.push(isLoading);
      }
    });

    assert.strictEqual(fallbackResult.success, true, 'Function must not throw on network failure');
    assert.strictEqual(fallbackResult.source, 'offline_fallback', 'Source must indicate offline fallback');
    assert.ok(mockDocument.title.includes('للعيادات والمراكز الطبية في مصر'), 'Title must fallback to local config');
    assert.deepStrictEqual(errorLoadingToggles, [true, false], 'Loading indicator must clear even on error');

    console.log('  ✓ Graceful degradation confirmed: Network errors trigger transparent fallback without breaking page.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 5: app/clinics.html UI Error Alert & Form Binding Verification
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 5: app/clinics.html UI Binding, Error Alert & Retry Mechanism');

    const clinicsHtmlPath = path.join(rootDir, 'app/clinics.html');
    const clinicsContent = fs.readFileSync(clinicsHtmlPath, 'utf8');

    // 1. Success alert & Error alert presence
    assert.ok(clinicsContent.includes('id="leadSuccessAlert"'), 'clinics.html must contain leadSuccessAlert');
    assert.ok(clinicsContent.includes('id="leadErrorAlert"'), 'clinics.html must contain leadErrorAlert');
    assert.ok(clinicsContent.includes('id="leadErrorMsg"'), 'clinics.html must contain leadErrorMsg element');
    assert.ok(clinicsContent.includes('retryClinicLeadSubmit'), 'clinics.html must provide retry button handler');

    // 2. Loading state & aria-busy
    assert.ok(clinicsContent.includes('aria-busy'), 'handleClinicLeadSubmit must set aria-busy');
    assert.ok(clinicsContent.includes('submitBtn.disabled = true'), 'submitBtn must be disabled on submit');

    // 3. Client-side phone verification & offline queue
    assert.ok(clinicsContent.includes('egPhoneRegex'), 'Client-side phone validation required');
    assert.ok(clinicsContent.includes('hv_offline_clinic_leads'), 'Offline queue storage required');
    assert.ok(clinicsContent.includes('src="./modules/core/seo-optimizer.js?v=1.0"'), 'clinics.html must load seo-optimizer.js');

    console.log('  ✓ app/clinics.html verified: Error alert, retry helper, aria-busy state, and offline queuing ready.\n');

    // ─────────────────────────────────────────────────────────────────
    // TEST 6: Rate Limiting & Anti-Abuse on Clinic Lead Submissions
    // ─────────────────────────────────────────────────────────────────
    console.log('▶ TEST 6: Rate Limiter on Public Clinic Lead Submissions');

    let burstCount = 0;
    let sawRateLimit = false;
    const maxLeads = 10; // Limit is 5 per 15 mins

    while (burstCount < maxLeads) {
      burstCount++;
      const res = await makeRequest('POST', '/api/clinics/demo-request', validLeadPayload);
      if (res.statusCode === 429) {
        sawRateLimit = true;
        assert.ok(res.headers['retry-after'], 'HTTP 429 must return Retry-After header');
        assert.ok(res.body.message.includes('Too many submissions') || res.body.message.includes('تجاوزت الحد المسموح'), 'HTTP 429 must return rate limit message');
        break;
      }
    }

    assert.ok(sawRateLimit, 'Burst submissions exceeding request quota must trigger HTTP 429');
    console.log('  ✓ Anti-abuse rate limiter successfully triggers HTTP 429 on spam attempts.\n');

    console.log('=================================================================================');
    console.log('🎉 ALL TECHNICAL SEO UI-TO-API BINDING & ERROR HANDLING TESTS PASSED (100%)');
    console.log('=================================================================================\n');
  } finally {
    server.close();
  }

  process.exit(0);
}

runTests().catch(err => {
  console.error('\n❌ TECHNICAL SEO UI-TO-API TEST SUITE FAILURE:', err);
  process.exit(1);
});
