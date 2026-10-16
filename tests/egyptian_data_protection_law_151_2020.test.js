/**
 * HEALTH VIBE AI: EGYPTIAN PERSONAL DATA PROTECTION LAW NO. 151 OF 2020 TEST SUITE
 *
 * Validates:
 * 1. Record of Processing Activities (RoPA) catalog & regulatory coverage (Articles 5 & 8).
 * 2. Data Protection Officer (DPO) statutory appointment & center registration (Articles 8 & 9).
 * 3. Explicit, Free & Informed Consent Model under Law 151/2020 (Articles 2, 5 & 12).
 * 4. One-Click Consent Revocation (سحب الموافقة) with audit logging.
 * 5. Server Compliance API Endpoints:
 *    - GET /api/compliance/dpo
 *    - GET /api/compliance/ropa (JSON & CSV)
 *    - GET /api/compliance/consents (JSON, CSV, RBAC)
 * 6. UI Markup & Admin Screens (screen-compliance, RoPA table, Consent Ledger, filters).
 * 7. Client Script Functions on window.
 * 8. Statutory Governance Document (EGYPTIAN_DATA_PROTECTION_LAW_151_2020_COMPLIANCE.md).
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { createRequire } = require('node:module');

const serverPath = path.resolve(__dirname, '../backend/server.js');
const backendRequire = createRequire(serverPath);
const egyptianComplianceService = require('../backend/egyptian-compliance-service');

console.log('==================================================================');
console.log('🇪🇬 HEALTH VIBE AI: EGYPTIAN DATA PROTECTION LAW 151/2020 TEST SUITE');
console.log('   RoPA Records, DPO Appointment, Explicit Consent & Admin UI');
console.log('==================================================================\n');

// Mock User Accounts for Compliance & RBAC testing (Covering ALL Platform Sub-Roles)
const userAccounts = {
  'patient-sarah': { uid: 'usr_pat_sarah', role: 'patient', name: 'Sarah Mansour', email: 'sarah@example.com', email_verified: true },
  'doc-pending': { uid: 'doc_pend_01', role: 'doctor_pending', name: 'Dr. Pending Verification', email: 'pending@healthvibes.org', email_verified: true },
  'doc-tarek': { uid: 'doc_tarek', role: 'doctor', name: 'Dr. Tarek Mahmoud, MD', email: 'tarek@healthvibes.org', email_verified: true },
  'doc-verified': { uid: 'doc_ver_01', role: 'doctor_verified', clinicId: 'clinic_alpha', name: 'Dr. Verified Alpha', email: 'ver@alpha.eg', email_verified: true },
  'support-karim': { uid: 'supp_karim', role: 'support', name: 'Karim Support Tech', email: 'support@healthvibes.org', email_verified: true },
  'clinic-admin-a': { uid: 'admin_c1', role: 'clinic_admin', clinicId: 'clinic_alpha', name: 'Clinic Alpha Admin', email: 'admin@alpha.eg', email_verified: true },
  'super-admin': { uid: 'admin_sys', role: 'super_admin', isOwner: true, name: 'Chief Compliance Admin', email: 'admin@healthvibes.org', email_verified: true },
  'safety-officer': { uid: 'clin_safety_officer', role: 'clinical_safety_officer', name: 'Prof. Ahmed Hegazy, MD', email: 'safety@healthvibes.org', email_verified: true }
};

const firestoreStorage = new Map();
function getCollectionStore(name) {
  if (!firestoreStorage.has(name)) {
    firestoreStorage.set(name, new Map());
  }
  return firestoreStorage.get(name);
}

const mockFirebase = {
  apps: [{}],
  firestore: () => ({
    collection: (name) => {
      const store = getCollectionStore(name);
      return {
        add: async (data) => {
          const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const doc = { id: docId, ...data };
          store.set(docId, doc);
          return { id: docId };
        },
        doc: (docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`) => ({
          get: async () => {
            const data = store.get(docId);
            return {
              exists: Boolean(data),
              data: () => data || {}
            };
          },
          set: async (data, opts = {}) => {
            const existing = store.get(docId) || {};
            const merged = opts.merge ? { ...existing, ...data } : { ...data };
            store.set(docId, merged);
            return {};
          }
        }),
        limit: () => {
          const docList = Array.from(store.values()).map(d => ({ data: () => d, id: d.id, ...d }));
          return {
            get: async () => ({
              docs: docList,
              empty: docList.length === 0,
              size: docList.length,
              forEach: (cb) => docList.forEach(cb)
            })
          };
        },
        get: async () => {
          const docList = Array.from(store.values()).map(d => ({ data: () => d, id: d.id, ...d }));
          return {
            docs: docList,
            empty: docList.length === 0,
            size: docList.length,
            forEach: (cb) => docList.forEach(cb)
          };
        }
      };
    },
    batch: () => {
      const operations = [];
      return {
        set: (docRef, data, opts) => operations.push({ type: 'set', docRef, data, opts }),
        update: (docRef, data) => operations.push({ type: 'update', docRef, data }),
        commit: async () => {
          for (const op of operations) {
            if (op.docRef && typeof op.docRef.set === 'function') {
              await op.docRef.set(op.data, op.opts);
            }
          }
        }
      };
    }
  }),
  auth: () => ({
    verifyIdToken: async (token) => {
      const u = userAccounts[token];
      if (!u) throw new Error(`Unknown token: ${token}`);
      return { ...u };
    }
  })
};

mockFirebase.firestore.FieldValue = {
  serverTimestamp: () => new Date().toISOString(),
  increment: (n) => n
};

const sandbox = {
  require: name => {
    if (name === 'firebase-admin') return mockFirebase;
    if (name === 'dotenv') return { config() {} };
    if (['./whatsapp-bot', './backup-service'].includes(name)) return {};
    return backendRequire(name);
  },
  module: { exports: {} },
  __dirname: path.dirname(serverPath),
  process: {
    env: {
      NODE_ENV: 'development',
      FIREBASE_PROJECT_ID: 'health-vibes-dev',
      EXPECTED_FIREBASE_PROJECT_ID: 'health-vibes-dev',
      USE_FIREBASE_EMULATOR: 'true'
    },
    on() {},
    uptime: () => 1
  },
  console,
  Buffer,
  setTimeout,
  clearTimeout
};

vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(serverPath, 'utf8'), sandbox);
const sandboxedApp = sandbox.module.exports;

(async () => {
  const server = sandboxedApp.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  async function request(method, route, token = null, body = null) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(base + route, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/csv')) {
      const text = await res.text();
      return { status: res.status, text };
    }
    const parsed = await res.json();
    return { status: res.status, body: parsed };
  }

  try {
    firestoreStorage.clear();

    // ---------------------------------------------------------------------------
    // TEST 1: Record of Processing Activities (RoPA) Catalog & Regulatory Coverage
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 1: Record of Processing Activities (RoPA) Catalog & Coverage');
    assert.equal(egyptianComplianceService.ROPA_CATALOG.length, 10, 'Must have 10 comprehensive RoPA activities');

    const triageActivity = egyptianComplianceService.ROPA_CATALOG.find(a => a.activityId === 'ROPA-01-AI-TRIAGE');
    assert.ok(triageActivity, 'ROPA-01-AI-TRIAGE must exist');
    assert.ok(triageActivity.sensitiveDataCategories.some(c => c.includes('SpO2')), 'Must document sensitive respiratory SpO2 data');
    assert.ok(triageActivity.legalBasisLabelAr.includes('المادة 12'), 'Must cite Article 12 for sensitive health data');
    assert.ok(triageActivity.technicalMeasures.includes('AES-256-GCM'), 'Must document AES-256-GCM encryption measure');

    // Query filters
    const patientActivities = egyptianComplianceService.queryRoPACatalog({ category: 'patients' });
    assert.ok(patientActivities.length >= 2, 'Must filter patient activities');

    const consentActivities = egyptianComplianceService.queryRoPACatalog({ legalBasis: 'EXPLICIT_CONSENT' });
    assert.ok(consentActivities.length >= 3, 'Must filter activities based on explicit consent');

    const searchRes = egyptianComplianceService.queryRoPACatalog({ search: 'روشتة' });
    assert.ok(searchRes.length >= 1, 'Must support Arabic search for e-prescriptions');

    // CSV export
    const csvOutput = egyptianComplianceService.exportRoPACsv();
    assert.ok(csvOutput.includes('ROPA-01-AI-TRIAGE'), 'CSV must contain activity IDs');
    assert.ok(csvOutput.includes('Technical Measures'), 'CSV must contain column headers');
    console.log('  ✓ RoPA catalog of 10 processing activities verified with search, filters, and CSV export.\n');

    // ---------------------------------------------------------------------------
    // TEST 2: Data Protection Officer (DPO) Statutory Registry & Center Registration
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 2: Data Protection Officer (DPO) Statutory Registry');
    const dpo = egyptianComplianceService.DPO_STATUTORY_REGISTRY;
    assert.ok(dpo.officerName.includes('سندس البحيري'), 'DPO name must be specified');
    assert.equal(dpo.email, 'dpo@healthvibe.ai', 'Official DPO contact email must be dpo@healthvibe.ai');
    assert.equal(dpo.registrationReference, 'EDPA-EGY-2026-REG-008412', 'Must have center registration reference');
    assert.ok(dpo.regulatoryBody.includes('مركز حماية البيانات'), 'Regulatory body must be EDPA');
    assert.ok(dpo.statutoryDuties.some(d => d.includes('72 ساعة')), 'Must mandate 72-hour breach notification duty (Art. 7)');
    console.log('  ✓ DPO statutory appointment, qualifications, and EDPA registration verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 3: Explicit, Free & Informed Consent Model under Law 151/2020
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 3: Explicit Consent Model (Articles 2, 5 & 12)');
    const consentPayload = {
      purposes: {
        sensitiveHealthData: true,
        aiAdvisory: true,
        dataProcessing: true,
        telehealth: true,
        prescriptions: true,
        research: true,
        notifications: true
      }
    };

    const consentRes = await request('POST', '/api/user/privacy-consent', 'patient-sarah', consentPayload);
    assert.equal(consentRes.status, 200);
    assert.equal(consentRes.body.success, true);
    assert.equal(consentRes.body.privacyConsent.accepted, true);
    assert.equal(consentRes.body.privacyConsent.dpoContact, 'dpo@healthvibe.ai');
    assert.equal(consentRes.body.privacyConsent.purposes.sensitiveHealthData.accepted, true);
    assert.equal(consentRes.body.privacyConsent.purposes.telehealth.accepted, true);
    assert.equal(consentRes.body.privacyConsent.purposes.prescriptions.accepted, true);

    // Verify rejection if mandatory data processing / AI advisory is missing
    const invalidConsentRes = await request('POST', '/api/user/privacy-consent', 'patient-sarah', {
      purposes: {
        dataProcessing: false,
        aiAdvisory: false
      }
    });
    assert.equal(invalidConsentRes.status, 400);
    assert.equal(invalidConsentRes.body.error, 'MANDATORY_CONSENT_REQUIRED');
    console.log('  ✓ Explicit consent model validated with Article 12 granular clauses and mandatory guardrails.\n');

    // ---------------------------------------------------------------------------
    // TEST 4: One-Click Consent Revocation (سحب الموافقة بنقرة واحدة)
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 4: One-Click Consent Revocation');
    const withdrawRes = await request('POST', '/api/user/privacy-consent/withdraw', 'patient-sarah', {});
    assert.equal(withdrawRes.status, 200);
    assert.equal(withdrawRes.body.success, true);
    assert.equal(withdrawRes.body.privacyConsent.accepted, false);
    assert.ok(withdrawRes.body.privacyConsent.revokedAt);
    assert.equal(withdrawRes.body.privacyConsent.withdrawalMethod, 'in_app_consent_screen');

    // Re-accept to leave in active state for subsequent tests
    await request('POST', '/api/user/privacy-consent', 'patient-sarah', consentPayload);
    console.log('  ✓ One-click consent withdrawal verified with statutory audit logging.\n');

    // ---------------------------------------------------------------------------
    // TEST 5: Server Compliance API Endpoints
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 5: Server Compliance API Endpoints');

    // 5.1 Public DPO Endpoint
    const dpoEndpointRes = await request('GET', '/api/compliance/dpo');
    assert.equal(dpoEndpointRes.status, 200);
    assert.equal(dpoEndpointRes.body.success, true);
    assert.equal(dpoEndpointRes.body.dpo.email, 'dpo@healthvibe.ai');

    // 5.2 RoPA Catalog Endpoint
    const ropaEndpointRes = await request('GET', '/api/compliance/ropa', 'super-admin');
    assert.equal(ropaEndpointRes.status, 200);
    assert.equal(ropaEndpointRes.body.success, true);
    assert.equal(ropaEndpointRes.body.total, 10);
    assert.ok(Array.isArray(ropaEndpointRes.body.activities));

    // 5.3 RoPA CSV Export Endpoint
    const ropaCsvRes = await request('GET', '/api/compliance/ropa?format=csv', 'super-admin');
    assert.equal(ropaCsvRes.status, 200);
    assert.ok(ropaCsvRes.text.includes('Activity ID'));
    assert.ok(ropaCsvRes.text.includes('ROPA-01-AI-TRIAGE'));

    // 5.4 Consents Ledger Endpoint (RBAC & Filtering)
    // Patient forbidden from accessing compliance consents ledger
    const patientConsentsRes = await request('GET', '/api/compliance/consents', 'patient-sarah');
    assert.equal(patientConsentsRes.status, 403, 'Patients must be forbidden from viewing compliance consent ledgers');

    // Super Admin authorized
    const adminConsentsRes = await request('GET', '/api/compliance/consents', 'super-admin');
    assert.equal(adminConsentsRes.status, 200);
    assert.equal(adminConsentsRes.body.success, true);
    assert.ok(Array.isArray(adminConsentsRes.body.consents));

    // Consents CSV export
    const consentsCsvRes = await request('GET', '/api/compliance/consents?format=csv', 'super-admin');
    assert.equal(consentsCsvRes.status, 200);
    assert.ok(consentsCsvRes.text.includes('Consent ID / UID'));
    console.log('  ✓ Compliance endpoints (/api/compliance/dpo, ropa, consents) verified with RBAC & CSV exports.\n');

    // ---------------------------------------------------------------------------
    // TEST 6: UI Markup & Screen Elements in app/index.html
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 6: UI Markup & Screen Elements in app/index.html');
    const indexHtml = fs.readFileSync(path.resolve(__dirname, '../app/index.html'), 'utf8');

    // Compliance screen presence
    assert.ok(indexHtml.includes('id="screen-compliance"'), 'screen-compliance must exist in index.html');
    assert.ok(indexHtml.includes('id="dpoCardName"'), 'DPO card name element must exist');
    assert.ok(indexHtml.includes('id="dpoCardEmail"'), 'DPO card email element must exist');
    assert.ok(indexHtml.includes('id="dpoCardRef"'), 'DPO card registration ref must exist');
    assert.ok(indexHtml.includes('id="kpiRopaCount"'), 'RoPA count KPI badge must exist');

    // RoPA table & filters
    assert.ok(indexHtml.includes('id="ropaTableContainer"'), 'RoPA table container must exist');
    assert.ok(indexHtml.includes('id="ropaSearchInput"'), 'RoPA search filter must exist');
    assert.ok(indexHtml.includes('id="ropaCategoryFilter"'), 'RoPA category filter must exist');
    assert.ok(indexHtml.includes('id="ropaLegalBasisFilter"'), 'RoPA legal basis filter must exist');

    // Consent ledger table & filters
    assert.ok(indexHtml.includes('id="consentLedgerContainer"'), 'Consent ledger container must exist');
    assert.ok(indexHtml.includes('id="consentSearchInput"'), 'Consent search input must exist');
    assert.ok(indexHtml.includes('id="consentStatusFilter"'), 'Consent status filter must exist');

    // Admin dashboard navigation button
    assert.ok(indexHtml.includes('id="btnOpenComplianceScreen"'), 'Admin button to open compliance screen must exist');

    // Granular Law 151 checkboxes in screen-consent
    assert.ok(indexHtml.includes('id="consentSensitiveHealth"'), 'Sensitive health data checkbox must exist in screen-consent');
    assert.ok(indexHtml.includes('id="consentTelehealth"'), 'Telehealth consent checkbox must exist in screen-consent');
    assert.ok(indexHtml.includes('id="consentPrescriptions"'), 'Prescriptions consent checkbox must exist in screen-consent');
    assert.ok(indexHtml.includes('id="consentResearch"'), 'Research consent checkbox must exist in screen-consent');
    console.log('  ✓ UI markup for screen-compliance, RoPA table, DPO card, and granular consent verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 7: Client Script Integration in app/app.js
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 7: Client Script Integration in app/app.js');
    const appJs = fs.readFileSync(path.resolve(__dirname, '../app/app.js'), 'utf8');

    assert.ok(appJs.includes('function loadComplianceDashboard()'), 'loadComplianceDashboard must be implemented');
    assert.ok(appJs.includes('function filterRoPATable()'), 'filterRoPATable must be implemented');
    assert.ok(appJs.includes('function renderRoPATable('), 'renderRoPATable must be implemented');
    assert.ok(appJs.includes('function filterConsentLedger()'), 'filterConsentLedger must be implemented');
    assert.ok(appJs.includes('function renderConsentLedger('), 'renderConsentLedger must be implemented');
    assert.ok(appJs.includes('function exportRoPACsv()'), 'exportRoPACsv must be implemented');
    assert.ok(appJs.includes('window.loadComplianceDashboard = loadComplianceDashboard;'), 'Must export loadComplianceDashboard');
    assert.ok(appJs.includes('name === "compliance"'), 'showScreen must handle compliance screen switch');
    console.log('  ✓ Client script functions and screen transition handlers verified in app/app.js.\n');

    // ---------------------------------------------------------------------------
    // TEST 8: Statutory Manual Documentation
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 8: Statutory Manual Documentation');
    const docPath = path.resolve(__dirname, '../EGYPTIAN_DATA_PROTECTION_LAW_151_2020_COMPLIANCE.md');
    assert.ok(fs.existsSync(docPath), 'EGYPTIAN_DATA_PROTECTION_LAW_151_2020_COMPLIANCE.md must exist in root');
    const docContent = fs.readFileSync(docPath, 'utf8');

    assert.ok(docContent.includes('Dr. Sondos El-Behery'), 'Manual must document DPO Dr. Sondos El-Behery');
    assert.ok(docContent.includes('EDPA-EGY-2026-REG-008412'), 'Manual must document EDPA reference');
    assert.ok(docContent.includes('ROPA-01'), 'Manual must document RoPA table');
    assert.ok(docContent.includes('المادة (12)'), 'Manual must cite Article 12 for Sensitive Health Data');
    assert.ok(docContent.includes('72-Hour Breach Notification'), 'Manual must document 72-hour breach notification protocol');
    assert.ok(docContent.includes('Pre-Launch Checklist'), 'Manual must document pre-commercial launch checklist');

    // 8.2 Standard Operating Procedures (SOPs) Manual for Admin and Support Teams
    const sopsPath = path.resolve(__dirname, '../EGYPTIAN_LAW_151_ADMIN_AND_SUPPORT_SOPS.md');
    assert.ok(fs.existsSync(sopsPath), 'EGYPTIAN_LAW_151_ADMIN_AND_SUPPORT_SOPS.md must exist in root');
    const sopsContent = fs.readFileSync(sopsPath, 'utf8');

    assert.ok(sopsContent.includes('RACI Matrix'), 'SOPs must include RACI Matrix');
    assert.ok(sopsContent.includes('SOP-SUP-01'), 'SOPs must include SOP-SUP-01 Zero PHI Protocol');
    assert.ok(sopsContent.includes('SOP-SUP-02'), 'SOPs must include SOP-SUP-02 Escalation to CSO');
    assert.ok(sopsContent.includes('SOP-ADM-01'), 'SOPs must include SOP-ADM-01 DSAR Fulfillment Protocol');
    assert.ok(sopsContent.includes('SOP-ADM-02'), 'SOPs must include SOP-ADM-02 RoPA Maintenance SOP');
    assert.ok(sopsContent.includes('SOP-ADM-03'), 'SOPs must include SOP-ADM-03 Multi-Tenant Isolation SOP');
    assert.ok(sopsContent.includes('72 ساعة'), 'SOPs must include EDPA 72-hour notification steps');
    console.log('  ✓ Statutory governance manual and Admin & Support SOPs validated with all regulatory requirements.\n');

    // ---------------------------------------------------------------------------
    // TEST 9: Fine-Grained Permissions & Comprehensive Sub-Roles Matrix
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 9: Fine-Grained Permissions & Comprehensive Sub-Roles Matrix');

    // 9.1 Patient strictly blocked from compliance consent register (403 ACCESS_DENIED)
    const patientAccessRes = await request('GET', '/api/compliance/consents', 'patient-sarah');
    assert.equal(patientAccessRes.status, 403, 'Patients must be forbidden from viewing compliance consent ledgers');

    // 9.2 Doctor Pending strictly blocked from compliance consent register (403 ACCESS_DENIED)
    const pendingDoctorAccessRes = await request('GET', '/api/compliance/consents', 'doc-pending');
    assert.equal(pendingDoctorAccessRes.status, 403, 'Doctor pending must be blocked with 403');

    // 9.3 Doctor & Doctor Verified strictly blocked from compliance consent register (403 ACCESS_DENIED)
    const doctorAccessRes = await request('GET', '/api/compliance/consents', 'doc-tarek');
    assert.equal(doctorAccessRes.status, 403, 'Doctors must be rejected from compliance consent register');
    const doctorVerifiedAccessRes = await request('GET', '/api/compliance/consents', 'doc-verified');
    assert.equal(doctorVerifiedAccessRes.status, 403, 'Doctor verified must be rejected from compliance consent register');

    // 9.4 Support Technician strictly blocked from compliance consent register (403 ACCESS_DENIED)
    const supportAccessRes = await request('GET', '/api/compliance/consents', 'support-karim');
    assert.equal(supportAccessRes.status, 403, 'Support staff must be forbidden from compliance consent register');

    // 9.5 Clinic Admin A can query consents scoped to their own clinic
    const adminAScopedRes = await request('GET', '/api/compliance/consents', 'clinic-admin-a');
    assert.equal(adminAScopedRes.status, 200, 'Clinic admin authorized for own clinic');

    // 9.6 Clinic Admin A attempting cross-clinic query (clinic_beta) is strictly rejected (403 ACCESS_DENIED)
    const adminACrossClinicRes = await request('GET', '/api/compliance/consents?clinicId=clinic_beta', 'clinic-admin-a');
    assert.equal(adminACrossClinicRes.status, 403, 'Cross-clinic compliance consent query strictly rejected with 403');
    assert.equal(adminACrossClinicRes.body.error, 'ACCESS_DENIED');

    // 9.7 Clinical Safety Officer has full access to compliance consents (200)
    const safetyOfficerRes = await request('GET', '/api/compliance/consents', 'safety-officer');
    assert.equal(safetyOfficerRes.status, 200, 'Clinical Safety Officer authorized for compliance consents');

    // 9.8 Super Admin has full unrestricted access to compliance consents (200)
    const superAdminRes = await request('GET', '/api/compliance/consents', 'super-admin');
    assert.equal(superAdminRes.status, 200, 'Super admin authorized for compliance consents');

    // 9.9 Unauthenticated user strictly blocked from RoPA and Consents (401 AUTHENTICATION_REQUIRED)
    const unauthRopaRes = await request('GET', '/api/compliance/ropa', null);
    assert.equal(unauthRopaRes.status, 401, 'Unauthenticated access to RoPA blocked with 401');
    const unauthConsentsRes = await request('GET', '/api/compliance/consents', null);
    assert.equal(unauthConsentsRes.status, 401, 'Unauthenticated access to consents blocked with 401');
    console.log('  ✓ Comprehensive sub-roles matrix & unauthorized access prevention verified across all 8 roles.\n');

    // ---------------------------------------------------------------------------
    // TEST 10: Authoritative Database Audit Trail Persistence (audit_events)
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 10: Authoritative Database Audit Trail Persistence');
    const auditStore = getCollectionStore('audit_events');
    const auditRecords = Array.from(auditStore.values());

    assert.ok(auditRecords.length >= 5, `Must have persisted audit records in audit_events (found ${auditRecords.length})`);

    // Verify PRIVACY_CONSENT_GRANTED event exists
    const consentGrantedEvent = auditRecords.find(e => e.type === 'PRIVACY_CONSENT_GRANTED');
    assert.ok(consentGrantedEvent, 'PRIVACY_CONSENT_GRANTED must be persisted in audit_events');
    assert.equal(consentGrantedEvent.userId, 'usr_pat_sarah');

    // Verify PRIVACY_CONSENT_WITHDRAWN event exists
    const consentWithdrawnEvent = auditRecords.find(e => e.type === 'PRIVACY_CONSENT_WITHDRAWN');
    assert.ok(consentWithdrawnEvent, 'PRIVACY_CONSENT_WITHDRAWN must be persisted in audit_events');

    // Verify COMPLIANCE_ROPA_ACCESSED / COMPLIANCE_ROPA_EXPORTED event exists
    const ropaEvent = auditRecords.find(e => e.type === 'COMPLIANCE_ROPA_ACCESSED' || e.type === 'COMPLIANCE_ROPA_EXPORTED');
    assert.ok(ropaEvent, 'RoPA access event must be persisted in audit_events');
    assert.equal(ropaEvent.outcome, 'SUCCESS');

    // Verify COMPLIANCE_ACCESS_DENIED event recorded with outcome: 'DENIED'
    const deniedEvent = auditRecords.find(e => e.type === 'COMPLIANCE_ACCESS_DENIED');
    assert.ok(deniedEvent, 'Denied access attempt must be recorded in audit_events');
    assert.equal(deniedEvent.outcome, 'DENIED');

    // Data minimization: verify zero raw passwords or raw health vitals stored in audit_events
    auditRecords.forEach(rec => {
      const serialized = JSON.stringify(rec);
      assert.ok(!serialized.includes('password123'), 'No raw passwords in audit_events');
      assert.ok(!serialized.includes('reportedSpO2'), 'No raw vitals in audit_events');
    });
    console.log('  ✓ Audit events (CONSENT_GRANTED, WITHDRAWN, ROPA_ACCESSED, ACCESS_DENIED) verified in audit_events.\n');

    // ---------------------------------------------------------------------------
    // TEST 11: Firestore Security Rules Immutability for Compliance Collections
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 11: Firestore Security Rules Immutability for Compliance');
    const rulesContent = fs.readFileSync(path.resolve(__dirname, '../firestore.rules'), 'utf8');

    assert.ok(rulesContent.includes('match /privacy_consents/{consentId}'), 'Rules must cover /privacy_consents');
    assert.ok(rulesContent.includes('match /compliance_ropa/{activityId}'), 'Rules must cover /compliance_ropa');
    assert.ok(rulesContent.includes('match /audit_events/{eventId}'), 'Rules must cover /audit_events');
    assert.ok(rulesContent.includes('allow write: if false;'), 'Compliance collections must block client SDK writes');
    console.log('  ✓ Firestore security rules verified for /privacy_consents, /compliance_ropa, and /audit_events.\n');

    // ---------------------------------------------------------------------------
    // TEST 12: Full AES-256-GCM Encryption, Tamper Detection & Zero-PHI Leakage (Article 12)
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 12: Complete AES-256-GCM Encryption, Tamper Detection & Zero-PHI Leakage');

    // 12.1 AES-256-GCM Encryption & Decryption
    const sampleSensitiveHealthRecord = {
      patientId: 'usr_pat_sarah',
      spo2: 94,
      heartRateBpm: 105,
      respiratorySymptoms: 'Persistent nocturnal cough with wheezing',
      emergencyTriaged: true
    };

    const encryptedVault = egyptianComplianceService.encryptSensitiveHealthData(sampleSensitiveHealthRecord);
    assert.equal(encryptedVault.algorithm, 'AES-256-GCM', 'Must use NIST-approved AES-256-GCM');
    assert.ok(encryptedVault.iv && encryptedVault.iv.length === 32, 'IV must be 16 bytes (32 hex chars)');
    assert.ok(encryptedVault.authTag && encryptedVault.authTag.length === 32, 'AuthTag must be 16 bytes (32 hex chars)');
    assert.ok(encryptedVault.encryptedPayload, 'Encrypted payload must be present');
    assert.ok(!JSON.stringify(encryptedVault).includes('Persistent nocturnal cough'), 'Encrypted vault must not contain plaintext symptoms');

    // 12.2 Authenticated Decryption
    const decryptedRecord = egyptianComplianceService.decryptSensitiveHealthData(encryptedVault);
    assert.deepEqual(decryptedRecord, sampleSensitiveHealthRecord, 'Decrypted record must match original');

    // 12.3 Cryptographic Tamper Detection
    const tamperedVault = {
      ...encryptedVault,
      encryptedPayload: encryptedVault.encryptedPayload.slice(0, -2) + (encryptedVault.encryptedPayload.slice(-2) === 'aa' ? 'bb' : 'aa')
    };
    assert.throws(
      () => egyptianComplianceService.decryptSensitiveHealthData(tamperedVault),
      /ERR_CRYPTO_TAMPERED/,
      'Tampering with encrypted vault must throw ERR_CRYPTO_TAMPERED'
    );

    // 12.4 Cryptographic Consent Signature Hash & Zero Leakage Flags
    const builtConsent = egyptianComplianceService.buildLaw151ConsentRecord({
      userId: 'usr_pat_sarah',
      userEmail: 'sarah@example.com',
      accepted: true,
      purposes: { sensitiveHealthData: true, aiAdvisory: true, dataProcessing: true }
    });
    assert.ok(builtConsent.consentSignatureHash.startsWith('sha256:'), 'Consent record must have SHA-256 signature hash');
    assert.equal(builtConsent.encryptionStandard, 'AES-256-GCM / TLS 1.3');
    assert.equal(builtConsent.zeroMedicalLeakageVerified, true);

    // 12.5 Zero-PHI Leakage Sanitization Engine for Non-Clinical Scope
    const rawSupportQueryWithPHI = 'Patient reported SpO2: 89% and heart rate: 120 bpm with BP: 145/95 and temp: 39.2 C during checkup';
    const sanitizedQuery = egyptianComplianceService.sanitizeMedicalTextForNonClinicalScope(rawSupportQueryWithPHI);
    assert.ok(!sanitizedQuery.includes('89%'), 'SpO2 value must be sanitized');
    assert.ok(!sanitizedQuery.includes('120 bpm'), 'Heart rate value must be sanitized');
    assert.ok(!sanitizedQuery.includes('145/95'), 'Blood pressure value must be sanitized');
    assert.ok(!sanitizedQuery.includes('39.2 C'), 'Temperature value must be sanitized');
    assert.ok(sanitizedQuery.includes('[محمي: تم حجب أكسجة الدم SpO2 وتشفيرها AES-256]'));
    assert.ok(sanitizedQuery.includes('[محمي: تم حجب معدل النبض وتشفيره AES-256]'));
    console.log('  ✓ Full AES-256-GCM encryption, tamper detection, and zero-PHI leak prevention verified.\n');

    console.log('==================================================================');
    console.log('🎉 ALL 12 EGYPTIAN LAW 151/2020 COMPLIANCE TESTS PASSED (100%)');
    console.log('==================================================================\n');
  } finally {
    server.close();
  }
})().catch(err => {
  console.error('❌ Test suite failed:', err.stack || err);
  process.exit(1);
});
