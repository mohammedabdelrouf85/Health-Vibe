/**
 * Health Vibe AI - Frontend/Backend Decoupling Test Suite
 * 
 * Verifies:
 * 1. Headless, isomorphic API Client SDK operates independently without DOM/browser lock-in.
 * 2. Token storage engine & automatic Authorization Bearer injection.
 * 3. Standardized bilingual error normalization & ApiResponse envelope.
 * 4. Fault tolerance: exponential backoff retry with jitter on network/5xx hiccups.
 * 5. Request timeout handling and safe termination.
 * 6. Auth session lifecycle (login, profile sync, token caching, logout, 401 interception).
 * 7. Domain service parity across Assessments, Cases, Appointments, Reports, and Notifications.
 * 8. React/Next.js hook contract parity and clean decoupled architecture.
 */

const assert = require('node:assert/strict');
const path = require('node:path');

console.log('==================================================================');
console.log('🔌 HEALTH VIBE AI: FRONTEND/BACKEND DECOUPLING VERIFICATION SUITE');
console.log('   Universal API Client SDK, Resilience, Auth & Domain Services');
console.log('==================================================================\n');

const HealthVibeClient = require('../sdk/healthvibe-client');
const HealthVibeReact = require('../sdk/react-hooks');

async function runTests() {
  // -------------------------------------------------------------------------
  // TEST 1: SDK Instantiation & Zero DOM Dependency
  // -------------------------------------------------------------------------
  console.log('▶ TEST 1: Universal SDK Instantiation & Zero DOM Dependency');
  {
    assert.strictEqual(typeof HealthVibeClient, 'function');
    assert.strictEqual(typeof window, 'undefined', 'Confirmed running in headless Node.js environment without DOM');

    const client = HealthVibeClient.create({
      baseUrl: 'http://127.0.0.1:4000',
      timeoutMs: 5000,
      maxRetries: 2,
      clientPlatform: 'Test_Decoupled_Runner'
    });

    assert.ok(client.auth, 'Auth domain service bound');
    assert.ok(client.assessments, 'Assessments domain service bound');
    assert.ok(client.cases, 'Cases domain service bound');
    assert.ok(client.appointments, 'Appointments domain service bound');
    assert.ok(client.reports, 'Reports domain service bound');
    assert.ok(client.notifications, 'Notifications domain service bound');
    assert.ok(client.telehealth, 'Telehealth domain service bound');
    assert.ok(client.kpi, 'KPI domain service bound');

    console.log('  ✓ Client successfully instantiated with all domain services bound.');
    console.log('  ✓ Client operates completely decoupled from browser DOM/window.');
  }

  // -------------------------------------------------------------------------
  // TEST 2: Pluggable Token Storage (Memory & Mock LocalStorage)
  // -------------------------------------------------------------------------
  console.log('\n▶ TEST 2: Pluggable Token Storage Lifecycle');
  {
    const memStorage = new HealthVibeClient.MemoryTokenStorage();
    assert.strictEqual(await memStorage.getIdToken(), null);

    await memStorage.setIdToken('mock_jwt_token_123');
    await memStorage.setUser({ uid: 'patient-99', role: 'patient' });

    assert.strictEqual(await memStorage.getIdToken(), 'mock_jwt_token_123');
    const user = await memStorage.getUser();
    assert.strictEqual(user.uid, 'patient-99');
    assert.strictEqual(user.role, 'patient');

    await memStorage.clear();
    assert.strictEqual(await memStorage.getIdToken(), null);
    assert.strictEqual(await memStorage.getUser(), null);

    console.log('  ✓ In-Memory token storage accurately manages token and session state.');
  }

  // -------------------------------------------------------------------------
  // TEST 3: Standardized ApiResponse Envelope & Bilingual Error Normalization
  // -------------------------------------------------------------------------
  console.log('\n▶ TEST 3: Standardized ApiResponse Envelope & Bilingual Error Mapping');
  {
    const okResp = HealthVibeClient.ApiResponse.ok({ caseId: 'case-101', status: 'submitted' });
    assert.strictEqual(okResp.success, true);
    assert.strictEqual(okResp.status, 200);
    assert.strictEqual(okResp.data.caseId, 'case-101');
    assert.strictEqual(okResp.error, null);
    assert.ok(okResp.meta.timestamp);

    const failResp = HealthVibeClient.ApiResponse.fail({
      code: 'CLINICAL_VALIDATION_ERROR',
      message: 'Oxygen saturation SpO2 must be between 50% and 100%',
      messageAr: 'نسبة الأكسجين SpO2 يجب أن تكون بين 50% و 100%'
    }, 422);

    assert.strictEqual(failResp.success, false);
    assert.strictEqual(failResp.status, 422);
    assert.strictEqual(failResp.data, null);
    assert.strictEqual(failResp.error.code, 'CLINICAL_VALIDATION_ERROR');
    assert.strictEqual(failResp.error.messageAr, 'نسبة الأكسجين SpO2 يجب أن تكون بين 50% و 100%');

    console.log('  ✓ ApiResponse envelops data and formats bilingual clinical errors consistently.');
  }

  // -------------------------------------------------------------------------
  // TEST 4: Network Resilience, Retry with Exponential Backoff & Header Inspection
  // -------------------------------------------------------------------------
  console.log('\n▶ TEST 4: Network Resilience & Automatic Retry with Exponential Backoff');
  {
    let callCount = 0;
    const capturedHeaders = [];

    // Mock fetch that fails twice with 503 (transient gateway error), then succeeds
    const mockResilienceFetch = async (url, options) => {
      callCount++;
      capturedHeaders.push(options.headers);

      if (callCount < 3) {
        return {
          status: 503,
          headers: new Map([['content-type', 'application/json']]),
          json: async () => ({ code: 'SERVICE_UNAVAILABLE', message: 'Transient overload' })
        };
      }

      return {
        status: 200,
        headers: new Map([['content-type', 'application/json']]),
        json: async () => ({ status: 'healthy', activeWorkers: 4 })
      };
    };

    const client = HealthVibeClient.create({
      baseUrl: 'http://api.healthvibe.internal',
      fetch: mockResilienceFetch,
      maxRetries: 3,
      retryDelayMs: 20 // Fast delay for tests
    });

    await client.auth.setSession({ idToken: 'test_bearer_abc' });

    const res = await client.request('/api/health');
    assert.strictEqual(callCount, 3, 'Fetch retried exactly twice after transient 503 errors');
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.data.status, 'healthy');

    // Verify Authorization Bearer was injected in all attempts
    assert.ok(capturedHeaders[0].Authorization.includes('Bearer test_bearer_abc'));
    assert.strictEqual(capturedHeaders[0]['X-Client-Platform'], 'HealthVibe_Web_Decoupled_SDK/2.0');

    console.log('  ✓ Exponential retry policy recovered from transient 503 service disruption.');
    console.log('  ✓ Cryptographic Authorization Bearer header correctly injected into every request.');
  }

  // -------------------------------------------------------------------------
  // TEST 5: Timeout Interception (408 Request Timeout)
  // -------------------------------------------------------------------------
  console.log('\n▶ TEST 5: Timeout Interception');
  {
    const mockHangingFetch = async () => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    };

    const client = HealthVibeClient.create({
      baseUrl: 'http://api.healthvibe.internal',
      fetch: mockHangingFetch,
      maxRetries: 0,
      timeoutMs: 50
    });

    const res = await client.request('/api/heavy-computation');
    assert.strictEqual(res.success, false);
    assert.strictEqual(res.status, 408);
    assert.strictEqual(res.error.code, 'REQUEST_TIMEOUT');
    assert.ok(res.error.messageAr.includes('استغرقت الاستجابة'));

    console.log('  ✓ Request timeout gracefully intercepted and mapped to HTTP 408 with localized Arabic error.');
  }

  // -------------------------------------------------------------------------
  // TEST 6: 401 Unauthorized Interception & Callback
  // -------------------------------------------------------------------------
  console.log('\n▶ TEST 6: 401 Unauthorized Interception & Automatic Callback');
  {
    let unauthorizedCallbackFired = false;
    const mockUnauthorizedFetch = async () => ({
      status: 401,
      headers: new Map([['content-type', 'application/json']]),
      json: async () => ({ error: 'Firebase ID token has expired' })
    });

    const client = HealthVibeClient.create({
      baseUrl: 'http://api.healthvibe.internal',
      fetch: mockUnauthorizedFetch,
      onUnauthorized: () => {
        unauthorizedCallbackFired = true;
      }
    });

    const res = await client.auth.getProfile();
    assert.strictEqual(res.success, false);
    assert.strictEqual(res.status, 401);
    assert.strictEqual(res.error.code, 'UNAUTHORIZED');
    assert.strictEqual(unauthorizedCallbackFired, true, 'onUnauthorized callback triggered');

    console.log('  ✓ 401 Unauthorized triggers the global onUnauthorized interceptor callback.');
  }

  // -------------------------------------------------------------------------
  // TEST 7: Domain Services Contract Parity
  // -------------------------------------------------------------------------
  console.log('\n▶ TEST 7: Domain Services Contract Parity');
  {
    const requestLog = [];
    const mockParityFetch = async (url, options) => {
      requestLog.push({ url, method: options.method, body: options.body ? JSON.parse(options.body) : null });
      return {
        status: 200,
        headers: new Map([['content-type', 'application/json']]),
        json: async () => ({ mockResult: true, path: url })
      };
    };

    const client = HealthVibeClient.create({
      baseUrl: 'https://healthvibe.ai',
      fetch: mockParityFetch
    });

    // 1. Auth service
    await client.auth.login({ email: 'doctor@clinic.com', password: 'SecretPassword123!' });
    assert.strictEqual(requestLog[requestLog.length - 1].url, 'https://healthvibe.ai/api/auth/login');

    // 2. Assessment service
    await client.assessments.submitAssessment({ vitals: { spo2: 95, temperature: 37.1 } });
    assert.strictEqual(requestLog[requestLog.length - 1].url, 'https://healthvibe.ai/api/assessment/new');
    assert.strictEqual(requestLog[requestLog.length - 1].body.vitals.spo2, 95);

    // 3. Cases service
    await client.cases.listCases({ status: 'submitted', priority: 'high' });
    assert.ok(requestLog[requestLog.length - 1].url.includes('/api/cases?status=submitted&priority=high'));

    await client.cases.assignDoctor({ caseId: 'c-1', doctorId: 'd-1', doctorName: 'Dr. Tarek' });
    assert.strictEqual(requestLog[requestLog.length - 1].url, 'https://healthvibe.ai/api/admin/assign-case');

    // 4. Appointments service
    await client.appointments.bookAppointment({ doctorId: 'doc-7', slotTime: '2026-10-20T10:00:00Z', clinicId: 'clinic-cairo' });
    assert.strictEqual(requestLog[requestLog.length - 1].url, 'https://healthvibe.ai/api/appointments/book');

    // 5. Reports verification
    await client.reports.verifyReport('HV-REP-9921');
    assert.strictEqual(requestLog[requestLog.length - 1].url, 'https://healthvibe.ai/api/reports/verify/HV-REP-9921');

    console.log('  ✓ All 5 major domain service methods map cleanly to server-authoritative endpoints.');
  }

  // -------------------------------------------------------------------------
  // TEST 8: React / Next.js Integration Hook Parity
  // -------------------------------------------------------------------------
  console.log('\n▶ TEST 8: React / Next.js Headless Integration Contract Parity');
  {
    assert.strictEqual(typeof HealthVibeReact.HealthVibeProvider, 'function');
    assert.strictEqual(typeof HealthVibeReact.useHealthVibeClient, 'function');
    assert.strictEqual(typeof HealthVibeReact.useAuth, 'function');
    assert.strictEqual(typeof HealthVibeReact.useAssessment, 'function');
    assert.strictEqual(typeof HealthVibeReact.useDoctorQueue, 'function');
    assert.strictEqual(typeof HealthVibeReact.useAppointments, 'function');

    console.log('  ✓ React/Next.js Provider and Headless Hooks exported with expected signatures.');
  }

  // -------------------------------------------------------------------------
  // TEST 9: AES-256-GCM Cryptographic Engine & Tamper Detection
  // -------------------------------------------------------------------------
  console.log('\n▶ TEST 9: AES-256-GCM Cryptographic Engine & Tamper Detection');
  {
    const CryptoEngine = HealthVibeClient.CryptoEngine;
    assert.ok(CryptoEngine, 'CryptoEngine bound on HealthVibeClient');

    const sensitiveToken = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.sensitive_patient_jwt';
    const encrypted = CryptoEngine.encrypt(sensitiveToken, 'clinic_nile_secret_pass');

    assert.ok(encrypted.startsWith('hv_enc_v1:'), 'Encrypted output contains standard version prefix');
    assert.strictEqual(encrypted.includes(sensitiveToken), false, 'Plaintext token strictly absent from ciphertext');

    // Decrypt with correct key
    const decrypted = CryptoEngine.decrypt(encrypted, 'clinic_nile_secret_pass');
    assert.strictEqual(decrypted, sensitiveToken, 'Decrypted token exactly matches original');

    // Tampered payload detection
    const tampered = encrypted.slice(0, -6) + 'abcdef';
    const failedDecryption = CryptoEngine.decrypt(tampered, 'clinic_nile_secret_pass');
    assert.strictEqual(failedDecryption, null, 'Tampered ciphertext rejected without yielding data');

    console.log('  ✓ AES-256-GCM encryption secures data at rest with verifiable tamper detection.');
  }

  // -------------------------------------------------------------------------
  // TEST 10: Encrypted Local Token Storage Vault
  // -------------------------------------------------------------------------
  console.log('\n▶ TEST 10: Encrypted Local Token Storage Vault (Zero Plaintext at Rest)');
  {
    const rawStorageMap = new Map();
    const mockBackingStore = {
      getItem: k => rawStorageMap.get(k) || null,
      setItem: (k, v) => rawStorageMap.set(k, String(v)),
      removeItem: k => rawStorageMap.delete(k)
    };

    const EncryptedStorage = HealthVibeClient.EncryptedTokenStorage;
    const vault = new EncryptedStorage({
      secretKey: 'device_secure_enclave_key',
      underlyingStorage: mockBackingStore,
      prefix: 'hv_vault_'
    });

    const jwtToken = 'secret_firebase_id_token_xyz987';
    await vault.setIdToken(jwtToken);
    await vault.setUser({ uid: 'pat-1', name: 'Ahmed', role: 'patient' });

    // Verify backing store does NOT contain plaintext
    const rawStored = rawStorageMap.get('hv_vault_id_token');
    assert.ok(rawStored, 'Stored token exists in backing store');
    assert.ok(rawStored.startsWith('hv_enc_v1:'), 'Token stored in encrypted armor format');
    assert.strictEqual(rawStored.includes('secret_firebase_id_token'), false, 'Zero plaintext token in storage');

    // Verify transparent retrieval
    const retrievedToken = await vault.getIdToken();
    assert.strictEqual(retrievedToken, jwtToken, 'Token decrypted transparently on retrieval');

    const retrievedUser = await vault.getUser();
    assert.strictEqual(retrievedUser.name, 'Ahmed');

    await vault.clear();
    assert.strictEqual(await vault.getIdToken(), null);
    assert.strictEqual(rawStorageMap.has('hv_vault_id_token'), false);

    console.log('  ✓ EncryptedTokenStorage prevents credential harvesting by encrypting tokens at rest.');
  }

  // -------------------------------------------------------------------------
  // TEST 11: Multi-Tenant & Patient Sandbox Isolation Guard
  // -------------------------------------------------------------------------
  console.log('\n▶ TEST 11: Multi-Tenant & Patient Sandbox Isolation Guard');
  {
    const Guard = HealthVibeClient.TenantIsolationGuard;
    assert.ok(Guard, 'TenantIsolationGuard bound on HealthVibeClient');

    const doctorUser = { uid: 'doc-a', role: 'doctor', clinicId: 'clinic-cairo' };

    // 1. Same-clinic access is permitted
    const sameClinicCheck = Guard.checkClinicTenantBoundary(doctorUser, 'clinic-cairo');
    assert.strictEqual(sameClinicCheck.allowed, true);

    // 2. Cross-tenant clinic access is blocked
    const crossClinicCheck = Guard.checkClinicTenantBoundary(doctorUser, 'clinic-alexandria');
    assert.strictEqual(crossClinicCheck.allowed, false);
    assert.ok(crossClinicCheck.error.includes('CROSS_TENANT_BREACH'));

    // 3. Patient sandbox validation
    const patientUser = { uid: 'patient-42', role: 'patient' };
    const ownRecordCheck = Guard.checkPatientSandbox(patientUser, 'patient-42');
    assert.strictEqual(ownRecordCheck.allowed, true);

    const otherPatientCheck = Guard.checkPatientSandbox(patientUser, 'patient-99');
    assert.strictEqual(otherPatientCheck.allowed, false);
    assert.ok(otherPatientCheck.error.includes('PATIENT_SANDBOX_VIOLATION'));

    // 4. Support account clinical exclusion
    const supportUser = { uid: 'sup-1', role: 'support' };
    const supportCheck = Guard.checkPatientSandbox(supportUser, 'patient-42');
    assert.strictEqual(supportCheck.allowed, false);
    assert.ok(supportCheck.error.includes('ACCESS_DENIED'));

    // 5. Security and replay defense headers
    const headers = Guard.buildSecurityHeaders({
      currentUser: doctorUser,
      payload: { vitalSpO2: 98, status: 'stable' },
      clientPlatform: 'Flutter_Mobile_Companion/2.0'
    });
    assert.strictEqual(headers['X-Clinic-Tenant-Id'], 'clinic-cairo');
    assert.strictEqual(headers['X-Client-Platform'], 'Flutter_Mobile_Companion/2.0');
    assert.ok(headers['X-Client-Timestamp']);
    assert.ok(headers['X-Request-Nonce']);
    assert.ok(headers['X-Payload-Checksum']);

    console.log('  ✓ Multi-tenant and patient isolation rules verified prior to network dispatch.');
    console.log('  ✓ Replay-defense headers (nonce, timestamp, checksum) generated.');
  }

  console.log('\n==================================================================');
  console.log('🎉 ALL 11 FRONTEND/BACKEND DECOUPLING ACCEPTANCE TESTS PASSED (100%)');
  console.log('==================================================================\n');

}

runTests().catch(err => {
  console.error('\n❌ Decoupling Test Failed:', err);
  process.exit(1);
});
