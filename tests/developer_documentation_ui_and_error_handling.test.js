// tests/developer_documentation_ui_and_error_handling.test.js
// Verification Tests for Developer Documentation UI Binding, API Endpoints, and Error Handling

const test = require("node:test");
const assert = require("node:assert/strict");

const app = require("../backend/server");
const {
  DevWorkbenchClient,
  DevWorkbenchApiError,
  WORKBENCH_STATES
} = require("../app/modules/core/dev-workbench-client");
const {
  DevWorkbenchUI,
  escapeHtml
} = require("../app/modules/admin/dev-workbench-ui");

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) {
    if (typeof server.closeAllConnections === 'function') {
      server.closeAllConnections();
    }
    await new Promise(resolve => server.close(resolve));
    server.unref();
  }
});

async function request(path, options = {}) {
  const url = `${baseUrl}${path}`;
  const response = await fetch(url, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
      ...(options.headers || {})
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {})
  });

  let body = null;
  const text = await response.text();
  try {
    body = JSON.parse(text);
  } catch (e) {
    body = text;
  }

  return {
    status: response.status,
    ok: response.ok,
    body
  };
}

test("UI & API 1: Environment API Endpoint returns diagnostic data and 200 OK", async () => {
  const res = await request("/api/dev/environment");

  assert.equal(res.status, 200);
  assert.equal(res.ok, true);
  assert.equal(res.body.ok, true);
  assert.ok(res.body.requestId);
  assert.ok(res.body.data.nodeVersion);
  assert.ok(Array.isArray(res.body.data.checklist));
  assert.ok(Array.isArray(res.body.data.recommendedPorts));
});

test("UI & API 2: Model Training API Endpoint accepts valid parameters and returns calibration & hash", async () => {
  const res = await request("/api/dev/train-model", {
    method: "POST",
    body: { seed: 101, epochs: 5, learningRate: 0.005 }
  });

  assert.equal(res.status, 200);
  assert.equal(res.ok, true);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.data.weightsSnapshot.epochs, 5);
  assert.ok(res.body.data.weightSha256);
  assert.ok(res.body.data.calibrationTemperature >= 1.0);
  assert.ok(res.body.data.finalMetrics.loss > 0);
});

test("UI & API 3: Model Training API Endpoint rejects out-of-bounds parameters with 400 Bad Request", async () => {
  // Epochs > 100
  const resInvalidEpochs = await request("/api/dev/train-model", {
    method: "POST",
    body: { epochs: 200 }
  });

  assert.equal(resInvalidEpochs.status, 400);
  assert.equal(resInvalidEpochs.body.ok, false);
  assert.equal(resInvalidEpochs.body.error, "INVALID_TRAINING_PARAM");

  // Negative learning rate
  const resInvalidLr = await request("/api/dev/train-model", {
    method: "POST",
    body: { learningRate: -0.05 }
  });

  assert.equal(resInvalidLr.status, 400);
  assert.equal(resInvalidLr.body.ok, false);
  assert.equal(resInvalidLr.body.error, "INVALID_TRAINING_PARAM");
});

test("UI & API 4: Specialty Module Scaffolder rejects Zero-PHI injections with 403 Forbidden", async () => {
  const res = await request("/api/dev/scaffold-module", {
    method: "POST",
    headers: {
      "x-user-role": "super_admin",
      "x-clinic-id": "clinic_cairo_1"
    },
    body: {
      moduleId: "leaky_module",
      nameAr: "وحدة تسريب بيانات",
      nameEn: "Leaky PHI Module",
      specialistRole: "Investigator",
      redFlagSymptoms: ["cardiac_arrest", "29810151234567"] // Egyptian National ID standalone string
    }
  });

  assert.equal(res.status, 403);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.error, "ZERO_PHI_VIOLATION");
});

test("UI & API 5: Specialty Module Scaffolder rejects unauthorized developer roles with 403 Forbidden", async () => {
  const res = await request("/api/dev/scaffold-module", {
    method: "POST",
    headers: {
      "x-user-role": "unauthorized_guest_role",
      "x-clinic-id": "clinic_cairo_1"
    },
    body: {
      moduleId: "unauthorized_module",
      nameAr: "وحدة غير مصرحة",
      nameEn: "Unauthorized Module",
      specialistRole: "Guest",
      redFlagSymptoms: ["sample_flag"]
    }
  });

  assert.equal(res.status, 403);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.error, "DEVELOPER_ROLE_UNAUTHORIZED");
});

test("UI & API 6: DevWorkbenchClient handles AbortController cancellation and in-flight request aborting", async () => {
  const client = new DevWorkbenchClient({
    fetch: async (url, options) => {
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          resolve({ ok: true, text: async () => JSON.stringify({ data: { status: "slow" } }) });
        }, 300);

        if (options && options.signal) {
          options.signal.addEventListener("abort", () => {
            clearTimeout(timeout);
            const err = new Error("This operation was aborted");
            err.name = "AbortError";
            reject(err);
          });
        }
      });
    }
  });

  const abortController = new AbortController();
  const promise = client.checkEnvironment({ signal: abortController.signal });

  // Abort mid-flight
  abortController.abort();

  await assert.rejects(promise, (err) => {
    assert.equal(err.code, "ABORTED");
    assert.equal(err.status, 0);
    return true;
  });
});

test("UI & API 7: DevWorkbenchClient implements exponential backoff retry on transient errors", async () => {
  let callCount = 0;
  const client = new DevWorkbenchClient({
    maxRetries: 2,
    fetch: async () => {
      callCount++;
      if (callCount < 3) {
        return {
          ok: false,
          status: 503,
          text: async () => JSON.stringify({ error: "SERVICE_UNAVAILABLE", message: "Server busy" })
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ ok: true, data: { status: "recovered" } })
      };
    }
  });

  const res = await client.checkEnvironment();
  assert.equal(res.status, "recovered");
  assert.equal(callCount, 3); // 1 initial + 2 retries
});

test("UI & API 8: DevWorkbenchUI escapes all HTML inputs preventing XSS injection", () => {
  const maliciousInput = '<script>alert("pwned")</script>&<"test">';
  const safeOutput = escapeHtml(maliciousInput);

  assert.equal(safeOutput.includes("<script>"), false);
  assert.equal(safeOutput.includes("&lt;script&gt;"), true);
  assert.equal(safeOutput.includes("&amp;"), true);
  assert.equal(safeOutput.includes("&quot;test&quot;"), true);
});
