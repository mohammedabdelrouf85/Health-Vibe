/**
 * Test Suite: API Rate Limiting UI Binding, Client SDK, Progress State & Error Handling
 * Benchmarked to Docus AI Clinical UX Guidelines & Egyptian Law 151/2020
 *
 * Verifies:
 * 1. DOM layout and element completeness in app/index.html (Console card, badges, banners, countdown, emergency notice).
 * 2. Script inclusion of modules/core/rate-limit-client.js in app/index.html.
 * 3. RateLimitClient stage transitions, callbacks, and Arabic error normalization.
 * 4. Live countdown timer ticker behavior and stop conditions.
 * 5. Mock HTTP server integration:
 *    - Normal query -> updates headers and quota state.
 *    - HTTP 429 response -> extracts Retry-After, starts countdown, and sets RATE_LIMITED stage.
 *    - HTTP 503 tenant concurrency error -> sets localized message.
 *    - Emergency 123 hotline display and clinical reassurance.
 * 6. Direct verification of app/app.js Rate Limiting controller window bindings.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const {
  RateLimitClient,
  RATE_LIMIT_STAGES,
  RATE_LIMIT_ERROR_MESSAGES_AR
} = require('../app/modules/core/rate-limit-client');

test('UI Binding: HTML structure contains all required rate limiting console elements', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');

  const requiredElementIds = [
    'rateLimitingConsoleCard',
    'rateLimitQuotaBadge',
    'rateLimitTierBadge',
    'rateLimitCountdownBadge',
    'btnRefreshRateLimits',
    'btnSimulateDocusAiQuery',
    'rateLimitProgressBanner',
    'rateLimitProgressStage',
    'rateLimitProgressDetail',
    'rateLimitErrorBanner',
    'rateLimitErrorMessage',
    'rateLimitRetryCountdown',
    'rateLimitEmergencyNotice',
    'rateLimitResultsCard',
    'rateLimitBenchmarkList'
  ];

  for (const elId of requiredElementIds) {
    assert.ok(
      indexHtml.includes(`id="${elId}"`),
      `app/index.html must contain element with id="${elId}"`
    );
  }

  // Verify script tag inclusion
  assert.ok(
    indexHtml.includes('modules/core/rate-limit-client.js'),
    'app/index.html must include rate-limit-client.js script tag'
  );
});

test('Client SDK: Stage transitions and stage listener notification', () => {
  const stageEvents = [];
  const client = new RateLimitClient({
    baseUrl: 'http://localhost:4000',
    onStageChange: (stage, details) => {
      stageEvents.push({ stage, details });
    }
  });

  assert.equal(client.activeStage, RATE_LIMIT_STAGES.IDLE);

  client.setStage(RATE_LIMIT_STAGES.REQUESTING, { url: '/api/assistant/chat' });
  assert.equal(client.activeStage, RATE_LIMIT_STAGES.REQUESTING);
  assert.equal(stageEvents.length, 1);
  assert.equal(stageEvents[0].stage, 'requesting');

  client.setStage(RATE_LIMIT_STAGES.THROTTLED, { remaining: 3 });
  assert.equal(client.activeStage, RATE_LIMIT_STAGES.THROTTLED);
  assert.equal(stageEvents[1].stage, 'throttled');
  assert.equal(stageEvents[1].details.remaining, 3);

  client.setStage(RATE_LIMIT_STAGES.RATE_LIMITED, { secondsRemaining: 45 });
  assert.equal(client.activeStage, RATE_LIMIT_STAGES.RATE_LIMITED);
  assert.equal(stageEvents[2].stage, 'rate_limited');

  client.setStage(RATE_LIMIT_STAGES.COMPLETED, { url: '/api/assistant/chat', status: 200 });
  assert.equal(client.activeStage, RATE_LIMIT_STAGES.COMPLETED);
  assert.equal(stageEvents[3].stage, 'completed');
});

test('Client SDK: Error normalization translates rate limit codes to Arabic with emergency 123 hotline', () => {
  const client = new RateLimitClient();

  // Test 1: Standard Rate Limit 429
  const err1 = client.normalizeError(429, {
    error: 'RATE_LIMIT_EXCEEDED',
    retryAfterSeconds: 30
  });
  assert.equal(err1.code, 'RATE_LIMIT_EXCEEDED');
  assert.ok(err1.message.includes('تم تجاوز الحد الأقصى'));
  assert.ok(err1.emergencyNotice.includes('123'));
  assert.equal(err1.retryAfterSeconds, 30);

  // Test 2: Docus AI Assistant Compute Throttling
  const errDocus = client.normalizeError(429, {
    tier: 'DOCUS_AI_ASSISTANT',
    retryAfterSeconds: 20
  });
  assert.equal(errDocus.code, 'DOCUS_AI_COMPUTE_THROTTLED');
  assert.ok(errDocus.message.includes('المساعد الطبي الذكي يراجع البيانات السريرية'));

  // Test 3: Auth Brute Force Lockout
  const errLockout = client.normalizeError(429, {
    isLockedOut: true,
    retryAfterSeconds: 900
  });
  assert.equal(errLockout.code, 'AUTH_LOCKOUT');
  assert.ok(errLockout.message.includes('15 دقيقة'));

  // Test 4: Tenant Concurrency Exceeded
  const err503 = client.normalizeError(503, {
    error: 'TENANT_CONCURRENCY_EXCEEDED'
  });
  assert.equal(err503.code, 'TENANT_CONCURRENCY_EXCEEDED');
  assert.ok(err503.message && err503.message.length > 20);
});

test('Client SDK: Live countdown timer decrements and triggers tick callbacks', (t, done) => {
  const ticks = [];
  const client = new RateLimitClient({
    onCountdownTick: (sec) => {
      ticks.push(sec);
      if (sec === 1) {
        client.stopCountdown();
        assert.ok(ticks.length >= 1);
        done();
      }
    }
  });

  client.startCountdown(2);
  assert.equal(client.quotaState.isBlocked, true);
  assert.equal(client.remainingCountdownSeconds, 2);
});

test('Client SDK: Exponential backoff calculation implements jitter and caps at maxDelay', () => {
  const client = new RateLimitClient();

  const delay0 = client.calculateBackoffDelay(0, 1000, 10000);
  assert.ok(delay0 >= 1000 && delay0 <= 1300);

  const delay1 = client.calculateBackoffDelay(1, 1000, 10000);
  assert.ok(delay1 >= 2000 && delay1 <= 2300);

  const delayHigh = client.calculateBackoffDelay(10, 1000, 10000);
  assert.ok(delayHigh >= 10000 && delayHigh <= 10300, 'Backoff must be capped at maxDelayMs');
});

test('UI Integration: Mock HTTP Server verifies fetchWithRateLimit, 429 interception & countdown', async () => {
  let requestCount = 0;
  const server = http.createServer((req, res) => {
    requestCount++;
    if (requestCount === 1) {
      // First request: success with headers
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'X-RateLimit-Limit': '25',
        'X-RateLimit-Remaining': '24',
        'X-RateLimit-Reset': '50',
        'X-RateLimit-Policy': '25;w=60'
      });
      res.end(JSON.stringify({ success: true, answer: 'Grounded medical report summary' }));
    } else {
      // Second request: HTTP 429 exceeded
      res.writeHead(429, {
        'Content-Type': 'application/json',
        'Retry-After': '5',
        'X-RateLimit-Limit': '25',
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': '5'
      });
      res.end(JSON.stringify({
        success: false,
        error: 'RATE_LIMIT_EXCEEDED',
        tier: 'DOCUS_AI_ASSISTANT',
        retryAfterSeconds: 5
      }));
    }
  });

  await new Promise(resolve => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://localhost:${port}`;

  const client = new RateLimitClient({ baseUrl });

  // 1. Send first request -> HTTP 200
  const res1 = await client.fetchWithRateLimit(`${baseUrl}/api/assistant/chat`);
  assert.equal(res1.status, 200);
  assert.equal(client.quotaState.limit, 25);
  assert.equal(client.quotaState.remaining, 24);
  assert.equal(client.activeStage, RATE_LIMIT_STAGES.COMPLETED);

  // 2. Send second request -> Intercepts 429 and starts countdown
  await assert.rejects(
    async () => {
      await client.fetchWithRateLimit(`${baseUrl}/api/assistant/chat`);
    },
    (err) => {
      assert.equal(err.statusCode, 429);
      assert.ok(err.details.message.includes('المساعد الطبي'));
      return true;
    }
  );

  assert.equal(client.quotaState.isBlocked, true);
  assert.equal(client.activeStage, RATE_LIMIT_STAGES.RATE_LIMITED);
  assert.equal(client.remainingCountdownSeconds, 5);

  client.stopCountdown();
  await new Promise(resolve => server.close(resolve));
});

test('UI Controller: app/app.js exposes required rate limit operations on window', () => {
  const appJs = fs.readFileSync(path.join(__dirname, '../app/app.js'), 'utf8');

  const requiredWindowBindings = [
    'window.getRateLimitClient',
    'window.updateRateLimitProgressUI',
    'window.updateRateLimitCountdownUI',
    'window.showRateLimitError',
    'window.dismissRateLimitError',
    'window.refreshRateLimitStatus',
    'window.simulateDocusAiRateLimitTest'
  ];

  for (const binding of requiredWindowBindings) {
    assert.ok(
      appJs.includes(binding),
      `app/app.js must bind ${binding} to window`
    );
  }
});
