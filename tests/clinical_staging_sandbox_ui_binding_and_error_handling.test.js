// tests/clinical_staging_sandbox_ui_binding_and_error_handling.test.js
// Comprehensive Unit & Integration Tests for Clinical Staging Sandbox UI Binding & Error Handling
// Validating Client SDK, Error Localization, UI Mount, and State Management.

const test = require("node:test");
const assert = require("node:assert/strict");

// Load the Client SDK module
const {
  ClinicalSandboxClient,
  SANDBOX_ERROR_MESSAGES,
  getLocalizedSandboxError
} = require("../app/modules/core/clinical-sandbox-client.js");

// Mock window and document for UI component testing
function setupDOMMock() {
  const elements = new Map();
  const doc = {
    getElementById: (id) => {
      if (!elements.has(id)) {
        const el = {
          id,
          innerHTML: "",
          value: "",
          textContent: "",
          style: {},
          disabled: false,
          className: "",
          addEventListener: () => {},
          appendChild: () => {},
          querySelector: () => null,
          querySelectorAll: () => []
        };
        elements.set(id, el);
      }
      return elements.get(id);
    },
    createElement: (tag) => ({
      tagName: tag.toUpperCase(),
      innerHTML: "",
      style: {},
      className: "",
      addEventListener: () => {},
      appendChild: () => {}
    }),
    body: { appendChild: () => {} }
  };
  return { doc, elements };
}

test("1. Error Localization Dictionary Completeness & Fallbacks", () => {
  // Test known Arabic errors
  const errArPhi = getLocalizedSandboxError("ERR_CSB_PHI_DETECTED", "ar");
  assert.ok(errArPhi.title.includes("حظر بيانات شخصية"));
  assert.ok(errArPhi.message.includes("151 لسنة 2020"));

  // Test known English errors
  const errEnPhi = getLocalizedSandboxError("ERR_CSB_PHI_DETECTED", "en");
  assert.ok(errEnPhi.title.includes("Zero-PHI Violation"));
  assert.ok(errEnPhi.message.includes("Egyptian Law 151/2020"));

  // Test Safety Downgrade Block
  const errArSafety = getLocalizedSandboxError("ERR_CSB_SAFETY_DOWNGRADE_BLOCKED", "ar");
  assert.ok(errArSafety.title.includes("مخالفة معايير الأمان"));
  assert.ok(errArSafety.message.includes("نقص التأكسج"));

  // Test Unknown code fallback
  const fallback = getLocalizedSandboxError("UNKNOWN_ERROR_CODE_XYZ", "ar");
  assert.ok(fallback.title.includes("خطأ في بيئة الاختبار"));
  assert.ok(fallback.message.includes("UNKNOWN_ERROR_CODE_XYZ"));
});

test("2. ClinicalSandboxClient Token Storage and State Management", () => {
  // Mock localStorage
  const storage = {};
  const mockStorage = {
    getItem: (key) => storage[key] || null,
    setItem: (key, val) => { storage[key] = String(val); },
    removeItem: (key) => { delete storage[key]; }
  };

  const client = new ClinicalSandboxClient({
    baseUrl: "http://127.0.0.1:5000",
    storage: mockStorage
  });

  assert.equal(client.sessionId, null);
  assert.equal(client.stagingToken, null);

  // Set session credentials
  client.setSession("csb_test_sess_123", "hmac_token_abc");
  assert.equal(client.sessionId, "csb_test_sess_123");
  assert.equal(client.stagingToken, "hmac_token_abc");
  assert.equal(mockStorage.getItem("hv_csb_session_id"), "csb_test_sess_123");
  assert.equal(mockStorage.getItem("hv_csb_token"), "hmac_token_abc");

  // Re-instantiate client and verify automatic restoration from storage
  const restoredClient = new ClinicalSandboxClient({
    baseUrl: "http://127.0.0.1:5000",
    storage: mockStorage
  });
  assert.equal(restoredClient.sessionId, "csb_test_sess_123");
  assert.equal(restoredClient.stagingToken, "hmac_token_abc");

  // Clear session
  restoredClient.clearSession();
  assert.equal(restoredClient.sessionId, null);
  assert.equal(mockStorage.getItem("hv_csb_session_id"), null);
});

test("3. ClinicalSandboxClient Headers & Authentication", () => {
  const client = new ClinicalSandboxClient({ baseUrl: "http://127.0.0.1:5000" });
  client.setSession("sess_abc", "token_xyz");

  const headers = client.getAuthHeaders();
  assert.equal(headers["X-Sandbox-Session-Id"], "sess_abc");
  assert.equal(headers["X-Sandbox-Token"], "token_xyz");
  assert.equal(headers["Authorization"], "Bearer token_xyz");
});

test("4. ClinicalSandboxClient API Request Execution with Mock Fetch", async () => {
  let requestedUrl = "";
  let requestedMethod = "";
  let requestedBody = null;

  const mockFetch = async (url, options = {}) => {
    requestedUrl = url;
    requestedMethod = options.method || "GET";
    requestedBody = options.body ? JSON.parse(options.body) : null;

    if (url.includes("/api/clinical-sandbox/create")) {
      return {
        ok: true,
        status: 201,
        json: async () => ({
          success: true,
          sessionId: "csb_mock_session_456",
          stagingToken: "mock_token_789",
          deepLinkUrl: "http://localhost:5000/staging/clinical-sandbox?sid=csb_mock_session_456&token=mock_token_789"
        })
      };
    }

    if (url.includes("/api/clinical-sandbox/simulate")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          concordanceRatePct: 100,
          comparisons: [
            {
              archetypeId: "arch_copd_hypoxemia",
              isConcordant: true,
              scoreDelta: 0,
              candidate: { score: 14, urgency: "emergency" },
              baseline: { score: 14, urgency: "emergency" }
            }
          ]
        })
      };
    }

    return {
      ok: false,
      status: 400,
      json: async () => ({
        success: false,
        error: "ERR_CSB_PHI_DETECTED",
        message: "Egyptian National ID detected"
      })
    };
  };

  const client = new ClinicalSandboxClient({
    baseUrl: "http://127.0.0.1:5000",
    fetchFn: mockFetch
  });

  // Test createSession
  const session = await client.createSession({
    reviewer: { id: "doc_1", name: "Dr. Ahmed", role: "doctor" },
    clinicId: "clinic_cairo"
  });
  assert.equal(session.sessionId, "csb_mock_session_456");
  assert.equal(session.stagingToken, "mock_token_789");
  assert.ok(requestedUrl.includes("/api/clinical-sandbox/create"));

  // Test simulate
  const simResult = await client.simulate();
  assert.equal(simResult.concordanceRatePct, 100);
  assert.equal(simResult.comparisons.length, 1);
  assert.ok(requestedUrl.includes("/api/clinical-sandbox/simulate"));
});

test("5. Handling Server API Errors with Localized Error Payloads", async () => {
  const mockFetchError = async () => ({
    ok: false,
    status: 400,
    json: async () => ({
      success: false,
      error: "ERR_CSB_SAFETY_DOWNGRADE_BLOCKED",
      message: "Downgrading hypoxemia SpO2 < 90% is blocked"
    })
  });

  const client = new ClinicalSandboxClient({
    baseUrl: "http://127.0.0.1:5000",
    fetchFn: mockFetchError
  });
  client.setSession("sess_abc", "token_xyz");

  try {
    await client.simulate();
    assert.fail("Should have thrown error");
  } catch (err) {
    assert.equal(err.code, "ERR_CSB_SAFETY_DOWNGRADE_BLOCKED");
    assert.equal(err.status, 400);
    // Verify localized title is extracted
    const localized = getLocalizedSandboxError(err.code, "ar");
    assert.ok(localized.title.includes("مخالفة معايير الأمان"));
  }
});

test("6. UI Module Exports and DOM Mounting Contract", () => {
  const { ClinicalSandboxUI } = require("../app/modules/core/clinical-sandbox-ui.js");
  assert.ok(typeof ClinicalSandboxUI.mount === "function");
  assert.ok(typeof ClinicalSandboxUI.render === "function");
  assert.ok(typeof ClinicalSandboxUI.loadSession === "function");
  assert.ok(typeof ClinicalSandboxUI.runSimulation === "function");
  assert.ok(typeof ClinicalSandboxUI.requestApproval === "function");
});

test("7. UI Archetype Selection & Diff Presentation Logic", () => {
  const { ClinicalSandboxUI } = require("../app/modules/core/clinical-sandbox-ui.js");
  
  // Test archetype details
  const details = ClinicalSandboxUI.getArchetypeDetails("arch_acute_severe_asthma");
  assert.ok(details.name.includes("أزمة ربو حادة"));
  assert.equal(details.category, "respiratory_emergency");
  assert.equal(details.vitals.spo2, 88);

  // Test default candidate JSON template generator
  const template = ClinicalSandboxUI.getDefaultCandidateRules();
  assert.ok(Array.isArray(template.rules));
  assert.ok(template.rules.length >= 2);
  assert.equal(template.rules[0].id, "RULE_HYPOXIA_CRITICAL");
});
