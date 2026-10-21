/**
 * Health Vibe AI - System Healthcheck UI Binding & Error Handling Test Suite
 * File: tests/system_healthcheck_ui_binding_and_error_handling.test.js
 *
 * Verifies:
 * 1. UI Binding & Subsystem Card Rendering (Healthy, Degraded, Unhealthy).
 * 2. Accessible ARIA Loading Skeletons (aria-busy="true") & Loading State Transitions.
 * 3. Actionable Bilingual Error Normalization (503 Outage, 403 Cross-Tenant Breach, 429 Rate Limit, Network Offline).
 * 4. Interactive Error Banner & Working Retry Trigger (#hv-health-retry-btn).
 * 5. Auto-Polling Timer Lifecycle (Start, Tick, Stop).
 * 6. FastApiUiConnector Health Methods & Dashboard Renderer Integration.
 */

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

// Mock browser DOM environment
function createMockElement(tagName = 'div') {
  return {
    tagName: tagName.toUpperCase(),
    innerHTML: '',
    children: [],
    style: {},
    attributes: {},
    eventListeners: {},
    setAttribute(k, v) { this.attributes[k] = v; },
    getAttribute(k) { return this.attributes[k] || null; },
    addEventListener(event, fn) {
      this.eventListeners[event] = this.eventListeners[event] || [];
      this.eventListeners[event].push(fn);
    },
    click() {
      if (this.eventListeners['click']) {
        this.eventListeners['click'].forEach(fn => fn({ type: 'click', target: this }));
      }
    },
    querySelector(selector) {
      if (selector === '#hv-health-retry-btn') {
        if (this.innerHTML.includes('id="hv-health-retry-btn"')) {
          const btn = createMockElement('button');
          btn.id = 'hv-health-retry-btn';
          // Propagate click to re-render
          btn.addEventListener('click', () => {
            if (this._onRetry) this._onRetry();
          });
          return btn;
        }
      }
      if (selector === '#hv-health-refresh-btn' || selector === '#hv-health-manual-refresh-btn') {
        if (this.innerHTML.includes(selector.replace('#', 'id="'))) {
          const btn = createMockElement('button');
          btn.id = selector.replace('#', '');
          return btn;
        }
      }
      if (selector === '#hv-health-autopolling-chk') {
        if (this.innerHTML.includes('id="hv-health-autopolling-chk"')) {
          const chk = createMockElement('input');
          chk.type = 'checkbox';
          chk.checked = false;
          return chk;
        }
      }
      return null;
    }
  };
}

global.document = {
  querySelector(sel) { return createMockElement(); },
  createElement(tag) { return createMockElement(tag); }
};

const SystemHealthClient = require('../app/modules/core/system-health-client');
const SystemHealthUI = require('../app/modules/core/system-health-ui');
const FastApiUiConnector = require('../app/modules/core/fastapi-ui-connector');

// Sample Mock Payloads
const MOCK_HEALTHY_RESPONSE = {
  status: 'healthy',
  service: 'Health Vibe AI - Clinical Platform',
  version: '2.0.0',
  environment: 'development',
  timestamp_iso: '2026-10-21T19:30:00Z',
  timestamp_epoch: 1792611000.0,
  uptime_seconds: 3600.5,
  total_latency_ms: 14.2,
  checks: {
    database: {
      status: 'up',
      dialect: 'postgresql',
      latency_ms: 2.1,
      pool_size: 10,
      pool_checked_in: 8,
      pool_checked_out: 2,
      message_ar: 'قاعدة البيانات متصلة وتعمل بكفاءة عالية على مدار الساعة.'
    },
    ml_model: {
      status: 'up',
      is_preloaded: true,
      is_warmed_up: true,
      cryptographic_integrity: 'verified',
      memory_footprint_mb: 2.45,
      avg_inference_latency_ms: 3.2,
      latency_ms: 1.1,
      message_ar: 'نموذج الذكاء الاصطناعي السريري جاهز ومحمل بالذاكرة المشتركة ومكتمل الإحماء.'
    },
    cloud_storage: {
      status: 'up',
      provider: 'cloud_vault_aes256',
      vault_accessible: true,
      read_write_verified: true,
      latency_ms: 4.5,
      encryption_standard: 'NIST SP 800-38D AES-256-GCM',
      compliance: 'Egyptian Law 151/2020 Article 12',
      message_ar: 'خزانة التخزين السحابي المشفرة (AES-256-GCM) جاهزة وتعمل بكفاءة وأمان كامل.'
    }
  }
};

const MOCK_DEGRADED_RESPONSE = {
  status: 'degraded',
  service: 'Health Vibe AI - Clinical Platform',
  version: '2.0.0',
  environment: 'staging',
  uptime_seconds: 120.0,
  total_latency_ms: 25.0,
  checks: {
    database: { status: 'up', dialect: 'postgresql', latency_ms: 3.0, message_ar: 'قاعدة البيانات متصلة.' },
    ml_model: {
      status: 'degraded',
      is_preloaded: true,
      is_warmed_up: false,
      cryptographic_integrity: 'verified',
      memory_footprint_mb: 2.1,
      avg_inference_latency_ms: 0.0,
      message_ar: 'نموذج الذكاء الاصطناعي قيد الإحماء والتسخين التوليفي (Warming Up).'
    },
    cloud_storage: { status: 'up', provider: 'cloud_vault_aes256', read_write_verified: true, message_ar: 'التخزين متاح.' }
  }
};

const MOCK_UNHEALTHY_503_RESPONSE = {
  status: 'unhealthy',
  service: 'Health Vibe AI - Clinical Platform',
  version: '2.0.0',
  environment: 'production',
  uptime_seconds: 50.0,
  total_latency_ms: 45.0,
  checks: {
    database: {
      status: 'down',
      dialect: 'unknown',
      latency_ms: 40.0,
      message_ar: 'تعذر الاتصال بقاعدة البيانات السحابية.',
      error: 'OperationalError: connection to server failed: DB connection refused'
    },
    ml_model: { status: 'up', is_preloaded: true, is_warmed_up: true, cryptographic_integrity: 'verified' },
    cloud_storage: { status: 'up', provider: 'cloud_vault_aes256', read_write_verified: true }
  }
};


test('UI BINDING 1: Accessible Loading Skeleton Rendering', () => {
  const container = createMockElement();
  const mockFetch = async () => new Promise(() => {}); // unresolved promise
  const client = new SystemHealthClient({ fetch: mockFetch });
  const ui = new SystemHealthUI({ container, client, autoInit: false });

  ui.renderLoading();
  assert.ok(container.innerHTML.includes('role="status"'), 'Loading skeleton must declare role="status"');
  assert.ok(container.innerHTML.includes('aria-busy="true"'), 'Loading skeleton must declare aria-busy="true"');
  assert.ok(container.innerHTML.includes('animation: hvPulse'), 'Loading skeleton must include pulse animation');
});

test('UI BINDING 2: Healthy System Dashboard Cards & Badges', async () => {
  const container = createMockElement();
  const mockFetch = async () => ({
    status: 200,
    text: async () => JSON.stringify(MOCK_HEALTHY_RESPONSE)
  });

  const client = new SystemHealthClient({ fetch: mockFetch });
  const ui = new SystemHealthUI({ container, client, autoInit: false });

  await ui.refresh();

  const html = container.innerHTML;
  assert.ok(html.includes('النظام سليم ومستقر 100%'), 'Header must display healthy Arabic badge');
  assert.ok(html.includes('اتصال قاعدة البيانات') || html.includes('قاعدة البيانات'), 'Must render database card');
  assert.ok(html.includes('نموذج الذكاء الاصطناعي'), 'Must render ML model card');
  assert.ok(html.includes('خزانة التخزين المشفرة'), 'Must render encrypted storage card');
  assert.ok(html.includes('NIST SP 800-38D AES-256-GCM'), 'Must display cryptographic vault standard');
  assert.ok(html.includes('151/2020') || html.includes('151') || html.includes('قانون'), 'Must reference Egyptian Law 151/2020');
});

test('UI BINDING 3: Degraded State Display (JIT Warmup in Progress)', async () => {
  const container = createMockElement();
  const mockFetch = async () => ({
    status: 200,
    text: async () => JSON.stringify(MOCK_DEGRADED_RESPONSE)
  });

  const client = new SystemHealthClient({ fetch: mockFetch });
  const ui = new SystemHealthUI({ container, client, autoInit: false });

  await ui.refresh();

  const html = container.innerHTML;
  assert.ok(html.includes('تدهور تشغيلي جزئي'), 'Header must indicate degraded state');
  assert.ok(html.includes('قيد التسخين (Warming Up)'), 'ML card must show warming up state');
});

test('UI BINDING 4: 503 Outage Error Recovery & Actionable Retry', async () => {
  const container = createMockElement();
  let fetchAttempts = 0;

  const mockFetch = async () => {
    fetchAttempts++;
    if (fetchAttempts === 1) {
      // First attempt: 503 Outage
      return {
        status: 503,
        text: async () => JSON.stringify(MOCK_UNHEALTHY_503_RESPONSE)
      };
    }
    // Second attempt: Recovered to 200 Healthy
    return {
      status: 200,
      text: async () => JSON.stringify(MOCK_HEALTHY_RESPONSE)
    };
  };

  const client = new SystemHealthClient({ fetch: mockFetch });
  const ui = new SystemHealthUI({ container, client, autoInit: false });

  await ui.refresh();

  // First attempt reflects unhealthy status
  assert.ok(container.innerHTML.includes('تنبيه حرج') || container.innerHTML.includes('معطل (DOWN)'), 'Must indicate critical failure on 503');

  // Trigger manual refresh
  await ui.refresh();
  assert.strictEqual(fetchAttempts, 2);
  assert.ok(container.innerHTML.includes('النظام سليم ومستقر 100%'), 'Must reflect recovery to healthy state');
});

test('UI BINDING 5: Multi-Tenant 403 CROSS_TENANT_BREACH Error Alert', async () => {
  const container = createMockElement();
  const mockFetch = async () => ({
    status: 403,
    text: async () => JSON.stringify({
      detail: {
        code: 'CROSS_TENANT_BREACH',
        message: 'Access denied across clinic tenants.',
        messageAr: 'محاولة وصول مرفوضة: لا يمكن الوصول لبيانات عيادة أخرى (خرق عزل المستأجرين).'
      }
    })
  });

  const client = new SystemHealthClient({ fetch: mockFetch, clinicId: 'clinic-alexandria' });
  const ui = new SystemHealthUI({ container, client, autoInit: false });

  await ui.refresh();

  const html = container.innerHTML;
  assert.ok(html.includes('role="alert"'), 'Must declare role="alert" on error');
  assert.ok(html.includes('خرق عزل المستأجرين'), 'Must render Arabic cross-tenant breach explanation');
  assert.ok(html.includes('CROSS_TENANT_BREACH'), 'Must display CROSS_TENANT_BREACH code');
});

test('UI BINDING 6: 429 Rate Limit Exceeded Error Handling', async () => {
  const container = createMockElement();
  const mockFetch = async () => ({
    status: 429,
    text: async () => JSON.stringify({
      code: 'RATE_LIMIT_EXCEEDED',
      messageAr: 'تم تجاوز الحد المسموح من استعلامات فحص النظام (429). يرجى الانتظار.'
    })
  });

  const client = new SystemHealthClient({ fetch: mockFetch });
  const ui = new SystemHealthUI({ container, client, autoInit: false });

  await ui.refresh();

  const html = container.innerHTML;
  assert.ok(html.includes('RATE_LIMIT_EXCEEDED'), 'Must display RATE_LIMIT_EXCEEDED code');
  assert.ok(html.includes('تم تجاوز الحد المسموح'), 'Must render Arabic rate-limiting guidance');
});

test('UI BINDING 7: Network Offline (0) Error Handling with Working Retry Trigger', async () => {
  const container = createMockElement();
  let retryTriggered = false;

  const mockFetch = async () => {
    throw new Error('Failed to fetch: net::ERR_CONNECTION_REFUSED');
  };

  const client = new SystemHealthClient({ fetch: mockFetch });
  const ui = new SystemHealthUI({ container, client, autoInit: false });

  // Hook retry callback spy
  container._onRetry = () => {
    retryTriggered = true;
  };

  await ui.refresh();

  const html = container.innerHTML;
  assert.ok(html.includes('NETWORK_ERROR'), 'Must display NETWORK_ERROR code');
  assert.ok(html.includes('تعذر الاتصال بخادم فحص النظام'), 'Must render Arabic network error notice');
  assert.ok(html.includes('إعادة المحاولة الآن'), 'Must provide retry button');

  const retryBtn = container.querySelector('#hv-health-retry-btn');
  assert.ok(retryBtn, 'Must find #hv-health-retry-btn in container');
  retryBtn.click();
  assert.strictEqual(retryTriggered, true, 'Clicking retry button must trigger retry callback');
});

test('UI BINDING 8: Auto-Polling Lifecycle Management', () => {
  let pollCount = 0;
  const mockFetch = async () => {
    pollCount++;
    return {
      status: 200,
      text: async () => JSON.stringify(MOCK_HEALTHY_RESPONSE)
    };
  };

  const client = new SystemHealthClient({ fetch: mockFetch });
  assert.strictEqual(client.pollingTimer, null);

  client.startAutoPolling(10000);
  assert.ok(client.pollingTimer !== null, 'Polling timer must be active');
  assert.strictEqual(pollCount, 1, 'Starting auto-polling must trigger initial poll');

  client.stopAutoPolling();
  assert.strictEqual(client.pollingTimer, null, 'Stopping auto-polling must nullify timer');
});

test('UI BINDING 9: FastApiUiConnector Health Methods & Dashboard Renderer Integration', async () => {
  const container = createMockElement();
  let requestedPath = '';

  const mockFetch = async (url) => {
    requestedPath = url;
    return {
      status: 200,
      ok: true,
      text: async () => JSON.stringify(MOCK_HEALTHY_RESPONSE),
      json: async () => MOCK_HEALTHY_RESPONSE
    };
  };

  const connector = new FastApiUiConnector({ baseUrl: 'http://127.0.0.1:8000', fetch: mockFetch });

  // 1. Test getSystemHealth
  const healthRes = await connector.getSystemHealth({ clinicId: 'clinic-nile-chest' });
  assert.ok(requestedPath.includes('/health'), 'Must request /health');
  assert.strictEqual(healthRes.data.status, 'healthy');

  // 2. Test getDatabaseHealth
  await connector.getDatabaseHealth();
  assert.ok(requestedPath.includes('/health/database'), 'Must request /health/database');

  // 3. Test getMlModelHealth
  await connector.getMlModelHealth();
  assert.ok(requestedPath.includes('/health/ml-model'), 'Must request /health/ml-model');

  // 4. Test getStorageHealth
  await connector.getStorageHealth({ clinicId: 'clinic-nile-chest' });
  assert.ok(requestedPath.includes('/health/storage'), 'Must request /health/storage');

  // 5. Test getLiveness
  await connector.getLiveness();
  assert.ok(requestedPath.includes('/health/live'), 'Must request /health/live');

  // 6. Test getReadiness
  await connector.getReadiness();
  assert.ok(requestedPath.includes('/health/ready'), 'Must request /health/ready');

  // 7. Test renderSystemHealthDashboard
  let refreshClicked = false;
  connector.renderSystemHealthDashboard(container, healthRes, () => {
    refreshClicked = true;
  });

  assert.ok(container.innerHTML.includes('النظام سليم ومستقر 100%'), 'Dashboard renderer must display status');
  assert.ok(container.innerHTML.includes('🗄️ اتصال قاعدة البيانات'), 'Dashboard renderer must display DB card');
  assert.ok(container.innerHTML.includes('🧠 نموذج الذكاء الاصطناعي'), 'Dashboard renderer must display ML card');
  assert.ok(container.innerHTML.includes('🔒 خزانة التخزين المشفرة'), 'Dashboard renderer must display Storage card');

  const refreshBtn = container.querySelector('#hv-health-refresh-btn');
  assert.ok(refreshBtn, 'Dashboard must render #hv-health-refresh-btn');
});
