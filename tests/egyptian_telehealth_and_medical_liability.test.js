/**
 * HEALTH VIBE AI: EGYPTIAN TELEHEALTH & MEDICAL LIABILITY TEST SUITE
 *
 * Validates:
 * 1. Egyptian Medical Liability & Telehealth Governance Framework (Law 51/1981, MOH Decree 238/2003).
 * 2. Mandatory Human Licensed Physician Sign-Off & Credentials Validation.
 * 3. Cryptographic Sign-Off Hash (HMAC-SHA256) & Tamper-Evidence.
 * 4. Telehealth Ledger Querying, Multi-Dimensional Filtering & CSV Export.
 * 5. Server Endpoints:
 *    - GET /api/telehealth/governance/framework
 *    - GET /api/telehealth/governance/ledger (RBAC, Multi-Tenant Isolation, CSV Export)
 *    - POST /api/telehealth/governance/sign-off (Physician Only, Audit Persistence)
 *    - GET /api/telehealth/governance/verify/:reportRef (Public Authenticity Verification)
 * 6. UI Markup & Responsive Screen Components (screen-telehealth-governance, table, filters, modal).
 * 7. Client Script Functions in app/app.js.
 * 8. Statutory Governance Documentation.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { createRequire } = require('node:module');

const serverPath = path.resolve(__dirname, '../backend/server.js');
const backendRequire = createRequire(serverPath);
const telehealthGovernanceService = require('../backend/telehealth-governance-service');

console.log('==================================================================');
console.log('🇪🇬 HEALTH VIBE AI: EGYPTIAN TELEHEALTH & MEDICAL LIABILITY TEST SUITE');
console.log('   Human Physician Sign-Off, Syndicate Registry & Telehealth Ledger');
console.log('==================================================================\n');

// Mock User Accounts for Compliance & RBAC testing
const userAccounts = {
  'patient-sarah': { uid: 'usr_pat_sarah', role: 'patient', name: 'Sarah Mansour', email: 'sarah@example.com', email_verified: true },
  'doc-pending': { uid: 'doc_pend_01', role: 'doctor_pending', name: 'Dr. Pending Verification', email: 'pending@healthvibes.org', email_verified: true },
  'doc-tarek': { uid: 'doc_tarek', role: 'doctor', name: 'Dr. Tarek Mahmoud, MD', medicalLicenseNumber: 'EGY-MED-241908', mohLicenseNumber: 'MOH-EGY-88412', email: 'tarek@healthvibes.org', email_verified: true, clinicId: 'clinic_alpha' },
  'doc-verified': { uid: 'doc_ver_01', role: 'doctor_verified', clinicId: 'clinic_alpha', name: 'Dr. Verified Alpha', medicalLicenseNumber: 'EGY-MED-190842', mohLicenseNumber: 'MOH-EGY-77319', email: 'ver@alpha.eg', email_verified: true },
  'support-karim': { uid: 'supp_karim', role: 'support', name: 'Karim Support Tech', email: 'support@healthvibes.org', email_verified: true },
  'clinic-admin-a': { uid: 'admin_c1', role: 'clinic_admin', clinicId: 'clinic_alpha', name: 'Clinic Alpha Admin', email: 'admin@alpha.eg', email_verified: true },
  'super-admin': { uid: 'admin_sys', role: 'super_admin', isOwner: true, name: 'Chief Medical Officer', medicalLicenseNumber: 'EGY-MED-10001', mohLicenseNumber: 'MOH-EGY-10001', email: 'cmo@healthvibes.org', email_verified: true },
  'safety-officer': { uid: 'clin_safety_officer', role: 'clinical_safety_officer', name: 'Prof. Ahmed Hegazy, MD', medicalLicenseNumber: 'EGY-MED-99412', email: 'safety@healthvibes.org', email_verified: true }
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
        where: (field, op, val) => {
          return {
            limit: () => {
              const matches = Array.from(store.values()).filter(d => {
                if (op === '==') return d[field] === val;
                return true;
              });
              const docList = matches.map(d => ({ data: () => d, id: d.id, ...d }));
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
              const matches = Array.from(store.values()).filter(d => {
                if (op === '==') return d[field] === val;
                return true;
              });
              const docList = matches.map(d => ({ data: () => d, id: d.id, ...d }));
              return {
                docs: docList,
                empty: docList.length === 0,
                size: docList.length,
                forEach: (cb) => docList.forEach(cb)
              };
            }
          };
        },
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

    // Seed test cases into Firestore
    const casesStore = getCollectionStore('cases');
    const sampleCases = [
      {
        id: 'case_egy_001',
        patientName: 'أحمد محمود رضوان',
        patientId: 'usr_pat_sarah',
        oxygenLevel: 88,
        o2: 88,
        status: 'pending_doctor_review',
        doctorApproved: false,
        clinicId: 'clinic_alpha',
        submittedAt: '2026-10-15T14:30:00.000Z',
        reportRef: 'HV-REP-EGY001'
      },
      {
        id: 'case_egy_002',
        patientName: 'مريم السيد البدوي',
        patientId: 'usr_pat_sarah',
        oxygenLevel: 96,
        o2: 96,
        status: 'approved',
        doctorApproved: true,
        approvedAt: '2026-10-15T15:00:00.000Z',
        approvingDoctorId: 'doc_tarek',
        approvingDoctorName: 'Dr. Tarek Mahmoud, MD',
        doctorLicense: 'EGY-MED-241908',
        clinicId: 'clinic_alpha',
        reportRef: 'HV-REP-EGY002'
      },
      {
        id: 'case_egy_003',
        patientName: 'ياسين كمال الشريف',
        patientId: 'usr_pat_yassin',
        oxygenLevel: 91,
        o2: 91,
        status: 'rejected',
        doctorApproved: false,
        clinicId: 'clinic_beta',
        submittedAt: '2026-10-15T15:15:00.000Z',
        reportRef: 'HV-REP-EGY003'
      }
    ];
    sampleCases.forEach(c => casesStore.set(c.id, c));

    // ---------------------------------------------------------------------------
    // TEST 1: Telehealth Regulatory Framework & Statutory Guidelines
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 1: Telehealth Regulatory Framework (Law 51/1981 & Code of Ethics)');
    const framework = telehealthGovernanceService.TELEHEALTH_REGULATORY_FRAMEWORK;
    assert.ok(framework.governingLaws.some(l => l.includes('51 لسنة 1981')), 'Must cite Law 51/1981');
    assert.ok(framework.governingLaws.some(l => l.includes('238 لسنة 2003')), 'Must cite MOH Decree 238/2003');
    assert.ok(framework.humanInTheLoopRequirement.includes('طبيب بشري مرخص'), 'Must mandate licensed human physician sign-off');
    assert.equal(framework.physicianSignOffRateTarget, '100% Human Licensed Physician Sign-off');
    console.log('  ✓ Regulatory framework and 100% physician sign-off mandate verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 2: Physician Credentials & Non-Repudiation Sign-Off Hash
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 2: Physician Credentials & Non-Repudiation Sign-Off Hash');
    const validDoctorCheck = telehealthGovernanceService.validatePhysicianCredentials(userAccounts['doc-tarek']);
    assert.equal(validDoctorCheck.isValid, true);
    assert.equal(validDoctorCheck.syndicateLicense, 'EGY-MED-241908');

    const invalidPatientCheck = telehealthGovernanceService.validatePhysicianCredentials(userAccounts['patient-sarah']);
    assert.equal(invalidPatientCheck.isValid, false, 'Patient cannot validate as physician');

    const signOffRecord = telehealthGovernanceService.buildPhysicianSignOffRecord({
      caseId: 'case_egy_001',
      reportRef: 'HV-REP-EGY001',
      doctorUser: userAccounts['doc-tarek'],
      clinicalDiagnosis: 'التهاب شعبي حاد تحت الملاحظة السريرية',
      recommendations: ['استنشاق بخار موسع للشعب', 'متابعة تشبع الأكسجين كل ساعتين'],
      clinicId: 'clinic_alpha'
    });

    assert.equal(signOffRecord.isCertifiedByHumanPhysician, true);
    assert.equal(signOffRecord.physician.syndicateRegistrationNumber, 'EGY-MED-241908');
    assert.ok(signOffRecord.reportMetadata.digitalSignatureHash.startsWith('sha256:'));
    assert.ok(signOffRecord.disclaimerAr.includes('قانون المنشآت الطبية'));

    // Verify AES-256-GCM encrypted clinical vault
    assert.ok(signOffRecord.encryptedClinicalVault, 'Must produce encryptedClinicalVault');
    assert.equal(signOffRecord.encryptedClinicalVault.algorithm, 'AES-256-GCM');
    const decryptedVault = telehealthGovernanceService.decryptTelehealthClinicalRecord(signOffRecord.encryptedClinicalVault);
    assert.equal(decryptedVault.clinicalDiagnosis, 'التهاب شعبي حاد تحت الملاحظة السريرية');
    console.log('  ✓ Credentials validation, HMAC-SHA256 hash, and AES-256-GCM encrypted vault verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 3: Telehealth Ledger Querying & Multi-Dimensional Filters
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 3: Telehealth Ledger Querying & Fast Filters');
    const allCases = Array.from(casesStore.values());

    // Status filter: pending
    const pendingCases = telehealthGovernanceService.filterTelehealthLedger(allCases, { status: 'pending_signoff' });
    assert.equal(pendingCases.length, 1);
    assert.equal(pendingCases[0].id, 'case_egy_001');

    // Risk filter: critical (SpO2 < 90%)
    const criticalCases = telehealthGovernanceService.filterTelehealthLedger(allCases, { risk: 'critical' });
    assert.equal(criticalCases.length, 1);
    assert.equal(criticalCases[0].oxygenLevel, 88);

    // Search query
    const searchByName = telehealthGovernanceService.filterTelehealthLedger(allCases, { search: 'مريم' });
    assert.equal(searchByName.length, 1);
    assert.equal(searchByName[0].id, 'case_egy_002');

    // CSV Export
    const csvData = telehealthGovernanceService.exportTelehealthLedgerCsv(allCases);
    assert.ok(csvData.includes('Report Ref'), 'CSV must contain headers');
    assert.ok(csvData.includes('Syndicate License No'), 'CSV must contain license header');
    assert.ok(csvData.includes('HV-REP-EGY001'), 'CSV must contain case ref');
    console.log('  ✓ Multi-dimensional filters and statutory CSV export verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 4: Server Endpoint: Public Regulatory Framework
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 4: Server Regulatory Framework Endpoint');
    const frameworkRes = await request('GET', '/api/telehealth/governance/framework');
    assert.equal(frameworkRes.status, 200);
    assert.equal(frameworkRes.body.success, true);
    assert.ok(frameworkRes.body.framework.governingLaws.length >= 3);
    console.log('  ✓ Public framework endpoint verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 5: Server Endpoint: Telehealth Ledger & RBAC Enforcement
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 5: Telehealth Ledger Endpoint & RBAC Enforcement');

    // 5.1 Patient blocked (403)
    const patientLedgerRes = await request('GET', '/api/telehealth/governance/ledger', 'patient-sarah');
    assert.equal(patientLedgerRes.status, 403, 'Patients must be blocked from administrative telehealth ledger');

    // 5.2 Doctor authorized (200)
    const doctorLedgerRes = await request('GET', '/api/telehealth/governance/ledger', 'doc-tarek');
    assert.equal(doctorLedgerRes.status, 200);
    assert.equal(doctorLedgerRes.body.success, true);
    assert.ok(Array.isArray(doctorLedgerRes.body.reports));

    // 5.3 Clinic Admin cross-clinic query blocked (403)
    const crossClinicRes = await request('GET', '/api/telehealth/governance/ledger?clinicId=clinic_beta', 'clinic-admin-a');
    assert.equal(crossClinicRes.status, 403, 'Cross-clinic telehealth queries must be blocked');

    // 5.4 Super Admin full access & CSV export
    const csvExportRes = await request('GET', '/api/telehealth/governance/ledger?format=csv', 'super-admin');
    assert.equal(csvExportRes.status, 200);
    assert.ok(csvExportRes.text.includes('Report Ref'));
    console.log('  ✓ Telehealth ledger RBAC, cross-clinic isolation, and CSV export verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 6: Server Endpoint: Licensed Physician Sign-Off & Audit Logging
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 6: Server Physician Sign-Off Endpoint & Database Audit');

    // 6.1 Unauthorized role (Patient) blocked from sign-off
    const unauthSignRes = await request('POST', '/api/telehealth/governance/sign-off', 'patient-sarah', {
      caseId: 'case_egy_001',
      clinicalDiagnosis: 'Self Diagnosis'
    });
    assert.equal(unauthSignRes.status, 403, 'Non-clinician role must be rejected from sign-off');

    // 6.2 Licensed physician signs off case_egy_001
    const signOffPayload = {
      caseId: 'case_egy_001',
      clinicalDiagnosis: 'التهاب حاد في القصبات الهوائية مع تحسن تدريجي',
      recommendations: ['تناول السوائل الدافئة', 'جلسات استنشاق موسع للشعب عند اللزوم'],
      doctorLicense: 'EGY-MED-241908',
      mohLicense: 'MOH-EGY-88412',
      doctorSpecialty: 'استشاري أمراض صدرية'
    };

    const signOffRes = await request('POST', '/api/telehealth/governance/sign-off', 'doc-tarek', signOffPayload);
    assert.equal(signOffRes.status, 200);
    assert.equal(signOffRes.body.success, true);
    assert.equal(signOffRes.body.signOffRecord.isCertifiedByHumanPhysician, true);
    assert.equal(signOffRes.body.signOffRecord.physician.syndicateRegistrationNumber, 'EGY-MED-241908');

    // Verify persistence in Firestore cases
    const updatedCase = casesStore.get('case_egy_001');
    assert.equal(updatedCase.status, 'approved');
    assert.equal(updatedCase.doctorApproved, true);
    assert.ok(updatedCase.physicianSignOff);

    // Verify audit event persisted in audit_events
    const auditStore = getCollectionStore('audit_events');
    const auditRecords = Array.from(auditStore.values());
    const signOffAuditEvent = auditRecords.find(e => e.type === 'TELEHEALTH_PHYSICIAN_SIGNOFF');
    assert.ok(signOffAuditEvent, 'TELEHEALTH_PHYSICIAN_SIGNOFF must be persisted in audit_events');
    assert.equal(signOffAuditEvent.syndicateLicense, 'EGY-MED-241908');
    console.log('  ✓ Physician sign-off successfully updated case and logged authoritative audit record.\n');

    // ---------------------------------------------------------------------------
    // TEST 7: Server Endpoint: Public Authenticity Verification
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 7: Public Report Verification Endpoint');
    const verifyRes = await request('GET', `/api/telehealth/governance/verify/${updatedCase.reportRef}`);
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.verified, true);
    assert.equal(verifyRes.body.certifiedByHumanPhysician, true);
    assert.ok(verifyRes.body.physicianName);
    assert.ok(verifyRes.body.digitalSignatureHash);
    // Zero PHI Leakage Assertions:
    assert.ok(verifyRes.body.patientName.includes('***'), 'Public verification must mask patient legal name');
    assert.equal(verifyRes.body.clinicalDiagnosis, undefined, 'Public verification must not leak clinical diagnosis');
    assert.equal(verifyRes.body.medications, undefined, 'Public verification must not leak prescriptions or medications');
    assert.equal(verifyRes.body.oxygenLevel, undefined, 'Public verification must not leak raw vital signs');

    // Non-existent report
    const notFoundVerify = await request('GET', '/api/telehealth/governance/verify/HV-NONEXISTENT-999');
    assert.equal(notFoundVerify.status, 404);
    assert.equal(notFoundVerify.body.verified, false);
    console.log('  ✓ Public verification endpoint confirmed certified physician details and digital signature.\n');

    // ---------------------------------------------------------------------------
    // TEST 8: UI Markup & Component Integration in app/index.html
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 8: UI Markup & Screen Elements in app/index.html');
    const indexHtml = fs.readFileSync(path.resolve(__dirname, '../app/index.html'), 'utf8');

    assert.ok(indexHtml.includes('id="screen-telehealth-governance"'), 'screen-telehealth-governance must exist');
    assert.ok(indexHtml.includes('id="kpiTelehealthTotalReports"'), 'KPI total reports badge must exist');
    assert.ok(indexHtml.includes('id="kpiTelehealthSignedRate"'), 'KPI signed rate badge must exist');
    assert.ok(indexHtml.includes('id="telehealthSearchInput"'), 'Search input must exist');
    assert.ok(indexHtml.includes('id="telehealthStatusFilter"'), 'Status filter dropdown must exist');
    assert.ok(indexHtml.includes('id="telehealthRiskFilter"'), 'Risk filter dropdown must exist');
    assert.ok(indexHtml.includes('id="telehealthTableContainer"'), 'Telehealth table container must exist');
    assert.ok(indexHtml.includes('id="modalQuickSignOff"'), 'Quick sign-off modal must exist');
    assert.ok(indexHtml.includes('id="chkAcknowledgeMedicalLiability"'), 'Mandatory liability acknowledgment checkbox must exist');
    assert.ok(indexHtml.includes('id="btnOpenTelehealthGovScreen"'), 'Admin button to open telehealth governance must exist');
    console.log('  ✓ UI markup for telehealth governance screen, table, filters, and sign-off modal verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 9: Client Script Functions in app/app.js
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 9: Client Script Functions in app/app.js');
    const appJs = fs.readFileSync(path.resolve(__dirname, '../app/app.js'), 'utf8');

    assert.ok(appJs.includes('window.loadTelehealthGovernanceDashboard = loadTelehealthGovernanceDashboard;'));
    assert.ok(appJs.includes('window.filterTelehealthTable = filterTelehealthTable;'));
    assert.ok(appJs.includes('window.renderTelehealthTable = renderTelehealthTable;'));
    assert.ok(appJs.includes('window.openQuickSignOffModal = openQuickSignOffModal;'));
    assert.ok(appJs.includes('window.submitPhysicianSignOff = submitPhysicianSignOff;'));
    assert.ok(appJs.includes('window.exportTelehealthLedgerCsv = exportTelehealthLedgerCsv;'));
    assert.ok(appJs.includes('name === "telehealth-governance"'), 'showScreen must handle telehealth-governance');
    console.log('  ✓ Client script functions and screen transition handlers verified in app/app.js.\n');

    // ---------------------------------------------------------------------------
    // TEST 10: Statutory Documentation Verification
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 10: Statutory Governance Manual');
    const docPath = path.resolve(__dirname, '../EGYPTIAN_TELEHEALTH_AND_MEDICAL_LIABILITY_COMPLIANCE.md');
    assert.ok(fs.existsSync(docPath), 'EGYPTIAN_TELEHEALTH_AND_MEDICAL_LIABILITY_COMPLIANCE.md must exist in root');
    const docContent = fs.readFileSync(docPath, 'utf8');

    assert.ok(docContent.includes('قانون المنشآت الطبية غير الحكومية رقم 51 لسنة 1981'), 'Must cite Law 51/1981');
    assert.ok(docContent.includes('قرار وزير الصحة والسكان 238 لسنة 2003'), 'Must cite Decree 238/2003');
    assert.ok(docContent.includes('نقابة أطباء مصر'), 'Must document Egyptian Medical Syndicate');
    assert.ok(docContent.includes('Pre-Launch Checklist'), 'Must include pre-launch checklist');

    // Verify Standard Operating Procedures (SOPs) Manual
    const sopPath = path.resolve(__dirname, '../EGYPTIAN_TELEHEALTH_AND_MEDICAL_LIABILITY_SOPS.md');
    assert.ok(fs.existsSync(sopPath), 'EGYPTIAN_TELEHEALTH_AND_MEDICAL_LIABILITY_SOPS.md must exist in root');
    const sopContent = fs.readFileSync(sopPath, 'utf8');
    assert.ok(sopContent.includes('SOP-SUP-TH-01'), 'Must define SOP-SUP-TH-01');
    assert.ok(sopContent.includes('SOP-SUP-TH-02'), 'Must define SOP-SUP-TH-02');
    assert.ok(sopContent.includes('SOP-SUP-TH-03'), 'Must define SOP-SUP-TH-03');
    assert.ok(sopContent.includes('SOP-ADM-TH-01'), 'Must define SOP-ADM-TH-01');
    assert.ok(sopContent.includes('SOP-ADM-TH-02'), 'Must define SOP-ADM-TH-02');
    assert.ok(sopContent.includes('SOP-ADM-TH-03'), 'Must define SOP-ADM-TH-03');
    assert.ok(sopContent.includes('SOP-ADM-TH-04'), 'Must define SOP-ADM-TH-04');
    assert.ok(sopContent.includes('RACI Matrix'), 'Must include RACI Matrix');
    console.log('  ✓ Statutory governance manual and Admin & Support SOPs validated with all regulatory requirements.\n');

    // ---------------------------------------------------------------------------
    // TEST 11: Fine-Grained Permissions & Granular Sub-Roles Matrix
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 11: Fine-Grained Permissions & Granular Sub-Roles Matrix');

    // 11.1 Clinic Admin (non-doctor) blocked from signing off reports (403)
    const clinicAdminSignRes = await request('POST', '/api/telehealth/governance/sign-off', 'clinic-admin-a', {
      caseId: 'case_egy_002',
      clinicalDiagnosis: 'Administrative Attempted Diagnosis'
    });
    assert.equal(clinicAdminSignRes.status, 403, 'Clinic Admin must be prohibited from signing medical reports under Law 51/1981');
    assert.equal(clinicAdminSignRes.body.error, 'LICENSED_PHYSICIAN_REQUIRED');

    // 11.2 Support role blocked from administrative telehealth ledger (403) & sign-off (403)
    const supportLedgerRes = await request('GET', '/api/telehealth/governance/ledger', 'support-karim');
    assert.equal(supportLedgerRes.status, 403, 'Support role must be blocked from clinical telehealth ledger');

    const supportSignRes = await request('POST', '/api/telehealth/governance/sign-off', 'support-karim', {
      caseId: 'case_egy_002',
      clinicalDiagnosis: 'Support Attempt'
    });
    assert.equal(supportSignRes.status, 403, 'Support cannot sign off medical reports');

    // 11.3 Patient role blocked from administrative telehealth ledger (403) & sign-off (403)
    const patientLedgerRes2 = await request('GET', '/api/telehealth/governance/ledger', 'patient-sarah');
    assert.equal(patientLedgerRes2.status, 403, 'Patient cannot access administrative telehealth ledger');

    const patientSignRes2 = await request('POST', '/api/telehealth/governance/sign-off', 'patient-sarah', {
      caseId: 'case_egy_002',
      clinicalDiagnosis: 'Patient Self-Sign'
    });
    assert.equal(patientSignRes2.status, 403, 'Patient cannot sign off medical reports');

    // 11.4 Doctor Pending role blocked from ledger (403) and sign-off (403)
    const pendingDocLedgerRes = await request('GET', '/api/telehealth/governance/ledger', 'doc-pending');
    assert.equal(pendingDocLedgerRes.status, 403, 'Unverified doctor pending application cannot access clinical ledger');

    const pendingDocSignRes = await request('POST', '/api/telehealth/governance/sign-off', 'doc-pending', {
      caseId: 'case_egy_002',
      clinicalDiagnosis: 'Pending Doctor Attempt'
    });
    assert.equal(pendingDocSignRes.status, 403, 'Doctor pending verification cannot sign off medical reports');

    // 11.5 Verified Doctor authorized for ledger (200) & sign-off (200)
    const verifiedDocLedgerRes = await request('GET', '/api/telehealth/governance/ledger', 'doc-verified');
    assert.equal(verifiedDocLedgerRes.status, 200, 'Verified doctor must have ledger access');

    const verifiedDocSignRes = await request('POST', '/api/telehealth/governance/sign-off', 'doc-verified', {
      caseId: 'case_egy_003',
      clinicalDiagnosis: 'فحص سريري معتمد من طبيب مرخص بالنقابة',
      recommendations: ['متابعة العيادة'],
      doctorLicense: 'EGY-MED-190842',
      mohLicense: 'MOH-EGY-77319',
      doctorSpecialty: 'أخصائي أمراض باطنة وصدرية'
    });
    assert.equal(verifiedDocSignRes.status, 200, 'Verified doctor must be able to certify reports');

    // 11.6 Clinical Safety Officer authorized for ledger (200) & CSV export (200)
    const csoLedgerRes = await request('GET', '/api/telehealth/governance/ledger', 'safety-officer');
    assert.equal(csoLedgerRes.status, 200, 'CSO must have oversight ledger access');

    const csoCsvRes = await request('GET', '/api/telehealth/governance/ledger?format=csv', 'safety-officer');
    assert.equal(csoCsvRes.status, 200, 'CSO must be able to export regulatory CSV');

    // 11.7 Super Admin global access (200)
    const superAdminRes = await request('GET', '/api/telehealth/governance/ledger', 'super-admin');
    assert.equal(superAdminRes.status, 200, 'Super admin must have universal ledger access');

    // 11.8 Unauthenticated access blocked (401)
    const unauthLedgerRes = await request('GET', '/api/telehealth/governance/ledger');
    assert.equal(unauthLedgerRes.status, 401, 'Unauthenticated ledger request must return 401');

    const unauthSignRes2 = await request('POST', '/api/telehealth/governance/sign-off', null, { caseId: 'case_egy_001' });
    assert.equal(unauthSignRes2.status, 401, 'Unauthenticated sign-off request must return 401');

    // 11.9 Doctor with empty/invalid name rejected (400 INVALID_PHYSICIAN_CREDENTIALS)
    const invalidDocPayload = {
      caseId: 'case_egy_002',
      doctorName: ' ', // invalid empty name
      clinicalDiagnosis: 'Valid diagnosis'
    };
    const invalidDocSignRes = await request('POST', '/api/telehealth/governance/sign-off', 'doc-tarek', invalidDocPayload);
    assert.equal(invalidDocSignRes.status, 400);
    assert.equal(invalidDocSignRes.body.error, 'INVALID_PHYSICIAN_CREDENTIALS');

    // 11.10 Client-Side Route Guards (ROLE_ALLOWED_SCREENS in app/app.js)
    assert.ok(appJs.includes('"telehealth-governance"'), 'telehealth-governance screen must be declared');
    const patientAllowedBlock = appJs.match(/\[ROLES\.PATIENT\]:\s*\[([\s\S]*?)\]/)?.[1] || '';
    const supportAllowedBlock = appJs.match(/\[ROLES\.SUPPORT\]:\s*\[([\s\S]*?)\]/)?.[1] || '';
    const pendingAllowedBlock = appJs.match(/\[ROLES\.DOCTOR_PENDING\]:\s*\[([\s\S]*?)\]/)?.[1] || '';
    assert.ok(!patientAllowedBlock.includes('telehealth-governance'), 'Patient must NOT have telehealth-governance in ROLE_ALLOWED_SCREENS');
    assert.ok(!supportAllowedBlock.includes('telehealth-governance'), 'Support must NOT have telehealth-governance in ROLE_ALLOWED_SCREENS');
    assert.ok(!pendingAllowedBlock.includes('telehealth-governance'), 'Doctor pending must NOT have telehealth-governance in ROLE_ALLOWED_SCREENS');

    console.log('  ✓ Granular sub-roles matrix (all 8 roles), route guards, and unauthorized access prevention verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 12: Database Audit Trail & Dedicated Telehealth Signoffs Immutability
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 12: Authoritative Database Audit Trail & Telehealth Sign-Offs Collection');

    // 12.1 Verify audit_events collection contains all statutory audit records
    const auditStoreFinal = getCollectionStore('audit_events');
    const finalAuditEvents = Array.from(auditStoreFinal.values());
    const eventTypes = finalAuditEvents.map(e => e.type);

    assert.ok(eventTypes.includes('TELEHEALTH_PHYSICIAN_SIGNOFF'), 'Must log TELEHEALTH_PHYSICIAN_SIGNOFF');
    assert.ok(eventTypes.includes('TELEHEALTH_UNAUTHORIZED_SIGNOFF_ATTEMPT'), 'Must log TELEHEALTH_UNAUTHORIZED_SIGNOFF_ATTEMPT');
    assert.ok(eventTypes.includes('TELEHEALTH_CROSS_CLINIC_DENIED'), 'Must log TELEHEALTH_CROSS_CLINIC_DENIED');
    assert.ok(eventTypes.includes('TELEHEALTH_INVALID_CREDENTIALS_REJECTED'), 'Must log TELEHEALTH_INVALID_CREDENTIALS_REJECTED');
    assert.ok(eventTypes.includes('TELEHEALTH_LEDGER_ACCESSED'), 'Must log TELEHEALTH_LEDGER_ACCESSED');
    assert.ok(eventTypes.includes('TELEHEALTH_REPORT_VERIFIED'), 'Must log TELEHEALTH_REPORT_VERIFIED');

    // 12.2 Verify persistent document in telehealth_signoffs collection
    const signoffsStore = getCollectionStore('telehealth_signoffs');
    const signoffDoc = signoffsStore.get(updatedCase.reportRef);
    assert.ok(signoffDoc, 'telehealth_signoffs must contain dedicated signed record');
    assert.equal(signoffDoc.isCertifiedByHumanPhysician, true);
    assert.equal(signoffDoc.syndicateRegistrationNumber, 'EGY-MED-241908');
    assert.ok(signoffDoc.digitalSignatureHash.startsWith('sha256:'));

    // 12.3 Verify Firestore security rules protect telehealth collections and server approval keys
    const rulesContent = fs.readFileSync(path.resolve(__dirname, '../firestore.rules'), 'utf8');
    assert.ok(rulesContent.includes('match /telehealth_reports/{reportId}'), 'Rules must govern telehealth_reports');
    assert.ok(rulesContent.includes('match /telehealth_signoffs/{signoffId}'), 'Rules must govern telehealth_signoffs');
    assert.ok(rulesContent.includes("'physicianSignOff'"), 'preservesServerApproval must protect physicianSignOff');
    assert.ok(rulesContent.includes("'reportRef'"), 'preservesServerApproval must protect reportRef');

    console.log('  ✓ Database audit trail persistence, dedicated signoff records, and Firestore rules verified.\n');

    // ---------------------------------------------------------------------------
    // TEST 13: Full AES-256-GCM Encryption, Tamper Detection & Zero PHI Leakage
    // ---------------------------------------------------------------------------
    console.log('▶ TEST 13: Full AES-256-GCM Encryption, Tamper Detection & Zero PHI Leakage');

    // 13.1 Cryptographic Tamper Detection
    const tamperedVault = {
      ...signOffRecord.encryptedClinicalVault,
      encryptedPayload: signOffRecord.encryptedClinicalVault.encryptedPayload.slice(0, -4) + 'abcd'
    };
    assert.throws(
      () => telehealthGovernanceService.decryptTelehealthClinicalRecord(tamperedVault),
      (err) => err.code === 'ERR_CRYPTO_TAMPERED' || err.message.includes('ERR_CRYPTO_TAMPERED'),
      'Tampered encrypted vault must be rejected with cryptographic error'
    );

    // 13.2 Clinic Admin Sanitization: Internal doctor consultation notes are redacted
    const sampleDoctorCase = {
      id: 'case_egy_999',
      patientName: 'عمر شريف حسني',
      clinicalDiagnosis: 'التهاب رئوي',
      doctorNotes: 'ملاحظة سريرية استشارية خاصة بين الأطباء فقط',
      physicianSignOff: {
        clinicalEvaluation: {
          clinicalDiagnosis: 'التهاب رئوي',
          clinicalNotes: 'ملاحظة سريرية خاصة'
        }
      }
    };
    const sanitizedForAdmin = telehealthGovernanceService.sanitizeTelehealthReportForRole(sampleDoctorCase, 'clinic_admin');
    assert.equal(sanitizedForAdmin.doctorNotes, undefined, 'doctorNotes must be redacted for clinic_admin');
    assert.equal(sanitizedForAdmin.physicianSignOff.clinicalEvaluation.clinicalNotes, undefined, 'clinicalNotes must be redacted for clinic_admin');

    // 13.3 Patient Sanitization: Unapproved cases strictly blocked from showing clinical diagnosis
    const unapprovedCase = {
      id: 'case_egy_888',
      patientName: 'مريم علي',
      status: 'pending_doctor_review',
      doctorApproved: false,
      clinicalDiagnosis: 'اشتباه ربو شعبي حاد'
    };
    const sanitizedForPatient = telehealthGovernanceService.sanitizeTelehealthReportForRole(unapprovedCase, 'patient');
    assert.equal(sanitizedForPatient.clinicalDiagnosis, undefined, 'Unapproved clinical diagnosis must be stripped for patients');
    assert.equal(sanitizedForPatient.statusMessage, 'DRAFT_AI_PENDING_PHYSICIAN_SIGNOFF');

    // 13.4 Public Masking: Zero PHI leakage in patient name
    const masked = telehealthGovernanceService.maskPatientIdentityForPublicVerification('حسام الدين محمود إسماعيل');
    assert.equal(masked, 'ح*** ا*** م*** إ***');

    console.log('  ✓ Full AES-256-GCM encryption, tamper rejection, and zero-PHI leak prevention verified.\n');

    console.log('==================================================================');
    console.log('🎉 ALL 13 EGYPTIAN TELEHEALTH & MEDICAL LIABILITY TESTS PASSED (100%)');
    console.log('==================================================================\n');
  } finally {
    server.close();
  }
})().catch(err => {
  console.error('❌ Test suite failed:', err.stack || err);
  process.exit(1);
});
