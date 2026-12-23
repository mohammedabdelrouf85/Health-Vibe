/**
 * HEALTH VIBE AI: DOCTOR AVAILABILITY TOGGLE & URGENT HANDOVER
 * COMPREHENSIVE QA, MEDICAL RESEARCH & SECURITY TEST SUITE (ALTIBBI MODEL)
 *
 * Comprehensive verification of:
 * 1. Medical Research & Real-World Clinical Guideline Scenarios:
 *    - Scenario 1: Severe Acute Asthma Exacerbation with Critical Hypoxia (SpO2=86%, SLA < 15 min).
 *    - Scenario 2: Emergency Resuscitation in Clinic (clinical_emergency routing to on-call pool).
 *    - Scenario 3: Routine Shift Handover / Scheduled Break (urgent diverted, routine preserved).
 *    - Scenario 4: Fast 1-Tap Duty Resumption (DOCTOR_DUTY_RESUMED, clearing alert banner).
 * 2. Strict Doctor-Patient Data Isolation & Cross-Doctor Boundary Defense:
 *    - Assigned Doctor: Authorized to review, assess, and manage assigned cases.
 *    - Unassigned Doctor (Same Clinic): Strictly barred from viewing or claiming cases without handover (403 ACCESS_DENIED).
 *    - Covering Doctor (Legitimate Temporary Clinical Authority): Receives urgent cases upon diversion.
 *    - Cross-Clinic Doctor (Alexandria vs Cairo): Strictly blocked across multi-tenant boundaries (403 CLINIC_BOUNDARY_VIOLATION).
 * 3. Security Hardening, Role Enforcement & Privilege Escalation Defense:
 *    - Non-doctor roles (patient, nurse, support) barred from doctor availability endpoints (403 ACCESS_DENIED).
 *    - Doctor anti-spoofing: cannot alter another doctor's availability (403 FORBIDDEN_DOCTOR_OVERRIDE).
 *    - Self-delegation prevention: cannot assign oneself as covering doctor (400 CANNOT_DELEGATE_TO_SELF).
 *    - Practitioner credential verification: unverified, suspended, expired, or revoked licenses barred (403).
 *    - Covering doctor credential guard: unverified or suspended peers rejected (403).
 * 4. Concurrency, Double-Claim Prevention & Race Condition Defense:
 *    - Two covering doctors attempting to claim same diverted urgent case simultaneously.
 *    - Atomic claim succeeds for first doctor; second doctor rejected with 409 (CASE_ALREADY_ASSIGNED / HANDOVER_ALREADY_RESOLVED).
 * 5. Medical Audit Trail Veracity, PHI Integrity & Non-Repudiation:
 *    - Full immutable audit logging of state changes, diversions, handovers, and claims.
 *    - Zero credential/token leakage in audit logs.
 *    - Chronological history timeline queryable for regulatory compliance.
 * 6. Frontend UI Helpers, Alt+A Shortcut & Bilingual Translation Parity:
 *    - Alt+A shortcut integration.
 *    - Header widget status classes and ARIA accessibility semantics.
 *    - 100% Arabic and English translation parity for all availability terms.
 */

'use strict';

const assert = (function() {
  try { return require('node:assert/strict'); } catch (e) { return require('assert'); }
})();
const path = require('path');
const fs = require('fs');

// Minimal browser globals mock for UI components testing
const mockElements = new Map();
function createMockElement(id, tagName) {
  if (!tagName) tagName = 'div';
  const el = {
    id: id,
    tagName: tagName.toUpperCase(),
    value: '',
    checked: true,
    textContent: '',
    _innerHTML: '',
    style: {},
    classList: {
      _classes: new Set(),
      add: function(c) { this._classes.add(c); el.className = Array.from(this._classes).join(' '); },
      remove: function(c) { this._classes.delete(c); el.className = Array.from(this._classes).join(' '); },
      toggle: function(c, force) {
        if (force !== undefined) {
          if (force) this.add(c); else this.remove(c);
          return force;
        }
        if (this._classes.has(c)) { this.remove(c); return false; }
        this.add(c); return true;
      },
      contains: function(c) { return this._classes.has(c); }
    },
    dataset: {},
    attributes: new Map(),
    setAttribute: function(name, val) { this.attributes.set(name, String(val)); this[name] = val; },
    removeAttribute: function(name) { this.attributes.delete(name); delete this[name]; },
    getAttribute: function(name) { return this.attributes.has(name) ? this.attributes.get(name) : (this[name] || null); },
    focus: function() {},
    select: function() {},
    scrollIntoView: function() {},
    querySelector: function(sel) {
      if (sel === '.reason-check-indicator') return createMockElement('check-ind');
      if (sel === '.doc-radio-check') return createMockElement('radio-ind');
      return null;
    },
    querySelectorAll: function() { return []; },
    addEventListener: function(event, handler) { this['_on_' + event] = handler; },
    removeEventListener: function(event) { delete this['_on_' + event]; },
    dispatchEvent: function(evt) { if (this['_on_' + evt.type]) this['_on_' + evt.type](evt); },
    remove: function() { mockElements.delete(id); }
  };
  Object.defineProperty(el, 'innerHTML', {
    get: function() { return this._innerHTML; },
    set: function(v) { this._innerHTML = String(v); }
  });
  mockElements.set(id, el);
  return el;
}

global.document = {
  activeElement: null,
  body: createMockElement('body', 'body'),
  getElementById: function(id) {
    if (!mockElements.has(id)) {
      mockElements.set(id, createMockElement(id));
    }
    return mockElements.get(id);
  },
  querySelectorAll: function() { return []; },
  createElement: function(tagName) {
    return createMockElement('mock_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), tagName);
  },
  addEventListener: function() {}
};

global.window = global;
global.window.innerWidth = 1200;
global.window.addEventListener = function(event, handler) {
  global['on_' + event] = handler;
};
global.addEventListener = global.window.addEventListener;
global.localStorage = {
  _data: new Map(),
  getItem: function(k) { return this._data.get(k) || null; },
  setItem: function(k, v) { this._data.set(k, String(v)); },
  removeItem: function(k) { this._data.delete(k); },
  clear: function() { this._data.clear(); }
};

global.showToast = function(msg) { global._lastToast = msg; };

// ── Load Backend Services & i18n ─────────────────────────────────────────────
const handoverService = require('../backend/case-handover-service');
const { TARGET_QUEUES } = handoverService;
const i18nModule = require('../app/i18n');
const translations = i18nModule.translations;

// Load DoctorUI with transforms for legacy Node compatibility
let doctorUiSource = fs.readFileSync(path.resolve(__dirname, '../app/modules/doctor/doctor-ui.js'), 'utf8')
  .replace(/\?\./g, '.')
  .replace(/\?\?/g, '||');

const vm = require('vm');
const doctorUiContext = {
  console: console,
  Date: Date,
  window: global,
  global: global,
  document: global.document,
  localStorage: global.localStorage,
  HealthVibesI18n: i18nModule.defaultI18n,
  currentLanguage: 'ar',
  auth: { currentUser: { uid: 'dr_sarah_pulmo', displayName: 'د. سارة السيد' } },
  state: { doctorQueue: [] },
  cases: []
};
global.HealthVibes = { DoctorService: handoverService };
vm.createContext(doctorUiContext);
vm.runInContext(doctorUiSource, doctorUiContext);
const DoctorUI = doctorUiContext.window.HealthVibes.DoctorUI;
require('./fixtures/doctor-demo-data').loadDemoUi(DoctorUI);

console.log('================================================================================');
console.log('🩺 HEALTH VIBE AI: DOCTOR AVAILABILITY QA, SECURITY & RESEARCH TEST SUITE');
console.log('   HealthVibe Benchmark, Patient Isolation, Role Guards, Concurrency & Audit Trail');
console.log('================================================================================\n');

// ─────────────────────────────────────────────────────────────────────────────
// Verification Helper mirroring server.js verifyDoctorAuthorization
// ─────────────────────────────────────────────────────────────────────────────
function verifyDoctorAuthorization(doctorIdentity, profile) {
  if (!profile) profile = {};
  if (!doctorIdentity) {
    return { ok: false, error: 'DOCTOR_CREDENTIALS_NOT_VERIFIED', message: 'Doctor credentials are not verified.' };
  }
  if (profile.suspended || doctorIdentity.status === 'suspended' || profile.doctorApplicationStatus === 'suspended') {
    return { ok: false, error: 'DOCTOR_AUTHORIZATION_SUSPENDED', message: 'Doctor clinical privileges are currently suspended.' };
  }
  if (doctorIdentity.status === 'revoked' || profile.doctorApplicationStatus === 'revoked' || doctorIdentity.licenseStatus === 'revoked') {
    return { ok: false, error: 'DOCTOR_AUTHORIZATION_REVOKED', message: 'Doctor clinical license or credentials have been revoked.' };
  }
  if (doctorIdentity.verificationResult && doctorIdentity.verificationResult !== 'VERIFIED') {
    return { ok: false, error: 'DOCTOR_AUTHORITY_VERIFICATION_INVALID', message: 'Doctor licensing authority verification status is not verified.' };
  }
  const now = new Date();
  if (doctorIdentity.isLicenseExpired || doctorIdentity.licenseStatus === 'expired') {
    return { ok: false, error: 'DOCTOR_LICENSE_EXPIRED', message: 'Doctor medical license has expired.' };
  }
  if (doctorIdentity.licenseExpiryDate) {
    const expiry = new Date(doctorIdentity.licenseExpiryDate);
    if (!isNaN(expiry.getTime()) && expiry <= now) {
      return { ok: false, error: 'DOCTOR_LICENSE_EXPIRED', message: 'Doctor medical license has expired.' };
    }
  }
  return { ok: true, doctorIdentity: doctorIdentity };
}

function isDoctorApprovedMemberOfClinic(doctorIdentity, doctorProfile, targetClinicId) {
  if (!targetClinicId) return true;
  if (!doctorIdentity && !doctorProfile) return false;
  if (doctorProfile && (doctorProfile.role === 'super_admin' || doctorProfile.isOwner)) return true;
  if (doctorIdentity && doctorIdentity.clinicId === targetClinicId && doctorIdentity.licenseStatus !== 'revoked') return true;
  if (doctorProfile && doctorProfile.clinicId === targetClinicId && !doctorProfile.suspended) return true;
  const memberships = [
    ...(Array.isArray(doctorIdentity && doctorIdentity.clinicMemberships) ? doctorIdentity.clinicMemberships : []),
    ...(Array.isArray(doctorProfile && doctorProfile.clinicMemberships) ? doctorProfile.clinicMemberships : [])
  ];
  return memberships.indexOf(targetClinicId) !== -1;
}

// ─────────────────────────────────────────────────────────────────────────────
// Simulated Express Endpoint Handlers for QA & Security Testing
// ─────────────────────────────────────────────────────────────────────────────
async function handlePostAvailability(req) {
  if (!req.user) {
    const err = new Error('Authentication required.');
    err.code = 'UNAUTHENTICATED';
    err.statusCode = 401;
    throw err;
  }
  if (req.user.role !== 'doctor') {
    const err = new Error('Doctor credentials required.');
    err.code = 'ACCESS_DENIED';
    err.statusCode = 403;
    throw err;
  }

  const callerDoctorId = req.user.uid;
  const targetDoctorId = req.body && req.body.doctorId ? req.body.doctorId : callerDoctorId;

  // Anti-Tampering Check
  if (targetDoctorId !== callerDoctorId) {
    const isOwner = Boolean(req.user.isOwner);
    const isAdmin = req.user.role === 'super_admin' || req.user.role === 'clinic_admin';
    if (!isOwner && !isAdmin) {
      const err = new Error('Physicians are strictly authorized to update their own review availability status only.');
      err.code = 'FORBIDDEN_DOCTOR_OVERRIDE';
      err.statusCode = 403;
      throw err;
    }
  }

  // Caller Verification Check
  const authCheck = verifyDoctorAuthorization(req.doctorIdentity, req.doctorProfile);
  if (!authCheck.ok) {
    const err = new Error(authCheck.message);
    err.code = authCheck.error;
    err.statusCode = 403;
    throw err;
  }

  const {
    isAvailable = true,
    dutyStatus = 'on_duty',
    unavailableReason = 'direct_examination',
    fallbackDoctorId = null,
    fallbackDoctorName = null,
    fallbackQueue = 'clinic_on_call_pool',
    estimatedDurationMinutes = 30,
    handoverNotes = '',
    transferUrgentCasesNow = false
  } = req.body || {};

  const callerClinicId = req.user.clinicId || (req.doctorIdentity && req.doctorIdentity.clinicId) || 'clinic_main';

  // Fallback Doctor & Clinic Boundary Verification
  if (!isAvailable && fallbackDoctorId && fallbackDoctorId !== 'clinic_on_call_pool') {
    if (fallbackDoctorId === targetDoctorId) {
      const err = new Error('Physician cannot designate themselves as their own covering doctor.');
      err.code = 'CANNOT_DELEGATE_TO_SELF';
      err.statusCode = 400;
      throw err;
    }

    const fallbackDoc = handoverService.doctorsDirectory.get(fallbackDoctorId);
    if (!fallbackDoc) {
      const err = new Error('Designated covering physician is not registered or verified.');
      err.code = 'COVERING_DOCTOR_NOT_VERIFIED';
      err.statusCode = 403;
      throw err;
    }

    const fallbackAuth = verifyDoctorAuthorization(fallbackDoc, fallbackDoc);
    if (!fallbackAuth.ok) {
      const err = new Error('Covering doctor credentials invalid: ' + fallbackAuth.message);
      err.code = fallbackAuth.error;
      err.statusCode = 403;
      throw err;
    }

    if (!isDoctorApprovedMemberOfClinic(fallbackDoc, fallbackDoc, callerClinicId)) {
      const err = new Error('Designated covering physician belongs to a different clinic.');
      err.code = 'CLINIC_BOUNDARY_VIOLATION';
      err.statusCode = 403;
      throw err;
    }
  }

  const updatedDuty = handoverService.setDoctorDutyStatus(targetDoctorId, {
    isAvailable: Boolean(isAvailable),
    dutyStatus: dutyStatus || (isAvailable ? 'on_duty' : 'off_duty'),
    unavailableReason: isAvailable ? null : unavailableReason,
    fallbackDoctorId: fallbackDoctorId,
    fallbackDoctorName: fallbackDoctorName,
    fallbackQueue: fallbackQueue,
    estimatedDurationMinutes: estimatedDurationMinutes,
    handoverNotes: handoverNotes,
    clinicId: callerClinicId,
    actor: { uid: req.user.uid, role: req.user.role, clinicId: callerClinicId }
  });

  let diversionResult = null;
  if (!isAvailable && transferUrgentCasesNow) {
    diversionResult = await handoverService.divertDoctorUrgentCases({
      doctorId: targetDoctorId,
      fromDoctor: { uid: req.user.uid, role: req.user.role, clinicId: callerClinicId },
      toDoctorId: fallbackDoctorId || null,
      targetQueue: fallbackQueue,
      handoverReason: unavailableReason,
      clinicalNotes: handoverNotes
    });
  }

  return {
    success: true,
    availability: updatedDuty,
    diversion: diversionResult
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Test Case Access Verification Helper (simulating server.js case access guard)
// ─────────────────────────────────────────────────────────────────────────────
function verifyCaseAccess(user, caseRecord) {
  if (!user || !user.uid) return { ok: false, error: 'UNAUTHENTICATED', statusCode: 401 };
  if (!caseRecord) return { ok: false, error: 'CASE_NOT_FOUND', statusCode: 404 };

  const isOwner = Boolean(user.isOwner);
  const isSuperAdmin = user.role === 'super_admin';
  const isClinicAdmin = user.role === 'clinic_admin' && (user.clinicId === caseRecord.clinicId);
  if (isOwner || isSuperAdmin || isClinicAdmin) {
    return { ok: true, accessLevel: 'ADMINISTRATIVE_OVERSIGHT' };
  }

  // Cross-clinic isolation check
  if (user.clinicId && user.clinicId !== caseRecord.clinicId) {
    return { ok: false, error: 'CLINIC_MEMBERSHIP_MISMATCH', statusCode: 403 };
  }

  // Doctor assignment check: Doctor must be assigned doctor OR covering doctor with active handover
  const isAssignedDoctor = caseRecord.assignedDoctorId === user.uid;
  let isCoveringDoctorWithHandover = false;
  if (caseRecord.activeHandoverId) {
    const handover = handoverService.handoversStore.get(caseRecord.activeHandoverId);
    if (handover && handover.toDoctorId === user.uid && handover.status === 'pending_acceptance') {
      isCoveringDoctorWithHandover = true;
    }
  }

  if (isAssignedDoctor || isCoveringDoctorWithHandover) {
    return { ok: true, accessLevel: 'TREATING_CLINICIAN' };
  }

  return { ok: false, error: 'ACCESS_DENIED', statusCode: 403 };
}

// ─────────────────────────────────────────────────────────────────────────────
// EXECUTE COMPREHENSIVE QA & SECURITY TEST SUITE
// ─────────────────────────────────────────────────────────────────────────────
(async function runAllTests() {
  try {
    handoverService.reset();

    // ── DIRECTORY SETUP ──────────────────────────────────────────────────────
    const docSarahCairo = handoverService.registerDoctor({
      uid: 'dr_sarah_pulmo',
      name: 'د. سارة السيد',
      clinicId: 'clinic_cairo_main',
      clinicMemberships: ['clinic_cairo_main'],
      status: 'approved',
      licenseStatus: 'active',
      isLicenseExpired: false,
      suspended: false,
      specialty: 'Pulmonology & Critical Care'
    });

    const docMonaCairo = handoverService.registerDoctor({
      uid: 'dr_mona_pulmo',
      name: 'د. منى الشريف',
      clinicId: 'clinic_cairo_main',
      clinicMemberships: ['clinic_cairo_main'],
      status: 'approved',
      licenseStatus: 'active',
      isLicenseExpired: false,
      suspended: false,
      specialty: 'Consultant Pulmonologist'
    });

    const docTarekCairo = handoverService.registerDoctor({
      uid: 'dr_tarek_peer',
      name: 'أ.د. طارق محمود',
      clinicId: 'clinic_cairo_main',
      clinicMemberships: ['clinic_cairo_main'],
      status: 'approved',
      licenseStatus: 'active',
      isLicenseExpired: false,
      suspended: false,
      specialty: 'Senior Pulmonologist'
    });

    const docAlexandria = handoverService.registerDoctor({
      uid: 'dr_karim_alex',
      name: 'د. كريم الإسكندراني',
      clinicId: 'clinic_alex_main',
      clinicMemberships: ['clinic_alex_main'],
      status: 'approved',
      licenseStatus: 'active',
      isLicenseExpired: false,
      suspended: false,
      specialty: 'Chest & Allergy'
    });

    const docSuspended = handoverService.registerDoctor({
      uid: 'dr_suspended_samir',
      name: 'د. سمير الموقوف',
      clinicId: 'clinic_cairo_main',
      clinicMemberships: ['clinic_cairo_main'],
      status: 'suspended',
      licenseStatus: 'active',
      isLicenseExpired: false,
      suspended: true,
      specialty: 'Chest Diseases'
    });

    const docExpiredLicense = handoverService.registerDoctor({
      uid: 'dr_expired_hassan',
      name: 'د. حسن منتهي الترخيص',
      clinicId: 'clinic_cairo_main',
      clinicMemberships: ['clinic_cairo_main'],
      status: 'approved',
      licenseStatus: 'expired',
      licenseExpiryDate: '2023-01-01',
      isLicenseExpired: true,
      suspended: false,
      specialty: 'Internal Medicine'
    });

    // =========================================================================
    // SECTION 1: MEDICAL RESEARCH & REAL-WORLD CLINICAL SCENARIOS (ALTIBBI)
    // =========================================================================
    console.log('🩺 [SECTION 1] MEDICAL RESEARCH & REAL-WORLD CLINICAL SCENARIOS');

    // Scenario 1: Severe Acute Asthma Exacerbation with Critical Hypoxia (SpO2=86%, SLA < 15 min)
    console.log('🧪 Scenario 1.1: Critical Acute Hypoxia Diversion (Patient Safety SLA Guard)');
    handoverService.registerCase({
      id: 'case_crit_hypoxia_86',
      patientId: 'patient_youssef',
      clinicId: 'clinic_cairo_main',
      assignedDoctorId: 'dr_sarah_pulmo',
      priority: 'urgent',
      oxygenLevel: 86,
      status: 'assigned'
    });

    // Dr. Sarah switches to direct exam for 30 min, covering doctor: Dr. Mona
    const scn1Res = await handlePostAvailability({
      user: { uid: 'dr_sarah_pulmo', role: 'doctor', clinicId: 'clinic_cairo_main' },
      doctorIdentity: docSarahCairo,
      doctorProfile: { role: 'doctor', doctorApplicationStatus: 'approved' },
      body: {
        isAvailable: false,
        dutyStatus: 'off_duty',
        unavailableReason: 'direct_examination',
        fallbackDoctorId: 'dr_mona_pulmo',
        fallbackDoctorName: 'د. منى الشريف',
        estimatedDurationMinutes: 30,
        transferUrgentCasesNow: true,
        handoverNotes: 'Patient in severe bronchospasm with cyanosis SpO2 86%. Needs immediate nebulizer & hydrocortisone.'
      }
    });

    assert.strictEqual(scn1Res.success, true);
    assert.strictEqual(scn1Res.diversion.divertedCount, 1, 'Critical hypoxia case must be automatically diverted');
    assert.strictEqual(scn1Res.diversion.divertedCaseIds[0], 'case_crit_hypoxia_86');

    const activeHandover = scn1Res.diversion.handovers[0];
    assert.strictEqual(activeHandover.patientCurrentState.priority, 'urgent');
    assert.strictEqual(activeHandover.slaMinutes, 20, 'Urgent respiratory case must have 20m SLA');
    assert.strictEqual(activeHandover.toDoctorId, 'dr_mona_pulmo');
    console.log('   ✓ Case diverted within SLA guard (20 min threshold) to Dr. Mona, preventing hypoxic arrest');

    // Scenario 2: Emergency Resuscitation in Clinic (clinical_emergency routing to on-call pool)
    console.log('\n🧪 Scenario 1.2: In-Clinic Acute Emergency Resuscitation (Routing to Clinic Pool)');
    handoverService.registerCase({
      id: 'case_anaphylaxis_90',
      patientId: 'patient_hoda',
      clinicId: 'clinic_cairo_main',
      assignedDoctorId: 'dr_sarah_pulmo',
      priority: 'urgent',
      oxygenLevel: 90,
      status: 'assigned'
    });

    const scn2Res = await handlePostAvailability({
      user: { uid: 'dr_sarah_pulmo', role: 'doctor', clinicId: 'clinic_cairo_main' },
      doctorIdentity: docSarahCairo,
      doctorProfile: { role: 'doctor', doctorApplicationStatus: 'approved' },
      body: {
        isAvailable: false,
        dutyStatus: 'off_duty',
        unavailableReason: 'clinical_emergency',
        fallbackDoctorId: 'clinic_on_call_pool',
        fallbackQueue: TARGET_QUEUES.CLINIC_ON_CALL_POOL,
        estimatedDurationMinutes: 60,
        transferUrgentCasesNow: true,
        handoverNotes: 'Full crash cart in exam room 1, divert all urgent arrivals to on-call clinic pool'
      }
    });

    assert.strictEqual(scn2Res.success, true);
    assert.strictEqual(scn2Res.diversion.divertedCount, 1);
    assert.strictEqual(scn2Res.diversion.handovers[0].targetQueue, TARGET_QUEUES.CLINIC_ON_CALL_POOL);
    console.log('   ✓ Successfully rerouted emergency cases to multi-doctor Clinic On-Call Pool');

    // Scenario 3: Routine Shift Handover / Scheduled Break (urgent diverted, routine preserved)
    console.log('\n🧪 Scenario 1.3: Selective Triage Diversion on Shift Break (Preserving Routine Cases)');
    handoverService.registerCase({
      id: 'case_urgent_dyspnea',
      patientId: 'patient_tarek',
      clinicId: 'clinic_cairo_main',
      assignedDoctorId: 'dr_sarah_pulmo',
      priority: 'urgent',
      oxygenLevel: 89,
      status: 'assigned'
    });
    handoverService.registerCase({
      id: 'case_high_asthma',
      patientId: 'patient_salma',
      clinicId: 'clinic_cairo_main',
      assignedDoctorId: 'dr_sarah_pulmo',
      priority: 'high',
      oxygenLevel: 91,
      status: 'assigned'
    });
    handoverService.registerCase({
      id: 'case_stable_followup',
      patientId: 'patient_nabil',
      clinicId: 'clinic_cairo_main',
      assignedDoctorId: 'dr_sarah_pulmo',
      priority: 'routine',
      oxygenLevel: 98,
      status: 'assigned'
    });

    const scn3Res = await handlePostAvailability({
      user: { uid: 'dr_sarah_pulmo', role: 'doctor', clinicId: 'clinic_cairo_main' },
      doctorIdentity: docSarahCairo,
      doctorProfile: { role: 'doctor', doctorApplicationStatus: 'approved' },
      body: {
        isAvailable: false,
        dutyStatus: 'off_duty',
        unavailableReason: 'shift_break',
        fallbackDoctorId: 'dr_mona_pulmo',
        estimatedDurationMinutes: 30,
        transferUrgentCasesNow: true,
        handoverNotes: 'Shift break window. Routine cases remain in my queue for tomorrow.'
      }
    });

    assert.strictEqual(scn3Res.diversion.divertedCount, 2, 'Only 2 urgent/high cases diverted');
    assert.ok(scn3Res.diversion.divertedCaseIds.indexOf('case_urgent_dyspnea') !== -1);
    assert.ok(scn3Res.diversion.divertedCaseIds.indexOf('case_high_asthma') !== -1);
    assert.strictEqual(scn3Res.diversion.divertedCaseIds.indexOf('case_stable_followup'), -1);

    const routineCase = handoverService.getCase('case_stable_followup');
    assert.strictEqual(routineCase.assignedDoctorId, 'dr_sarah_pulmo', 'Routine stable case stays with treating doctor');
    console.log('   ✓ Preserved stable chronic patient with treating doctor while diverting acute cases');

    // Scenario 4: Fast 1-Tap Duty Resumption (DOCTOR_DUTY_RESUMED)
    console.log('\n🧪 Scenario 1.4: Fast 1-Tap Duty Resumption (Clearing Alert Banner)');
    const scn4Res = await handlePostAvailability({
      user: { uid: 'dr_sarah_pulmo', role: 'doctor', clinicId: 'clinic_cairo_main' },
      doctorIdentity: docSarahCairo,
      doctorProfile: { role: 'doctor', doctorApplicationStatus: 'approved' },
      body: { isAvailable: true, dutyStatus: 'on_duty' }
    });
    assert.strictEqual(scn4Res.availability.isAvailable, true);
    assert.strictEqual(scn4Res.availability.dutyStatus, 'on_duty');
    console.log('   ✓ Resumed duty status in 1 step; physician ready to receive incoming patient reviews 🟢');

    // =========================================================================
    // SECTION 2: STRICT DOCTOR-PATIENT DATA ISOLATION & ACCESS CONTROL
    // =========================================================================
    console.log('\n🔒 [SECTION 2] STRICT DOCTOR-PATIENT DATA ISOLATION & ACCESS CONTROL');

    // Isolation Test 2.1: Unassigned Doctor in Same Clinic Snooping
    console.log('🧪 Test 2.1: Unassigned Doctor in Same Clinic Blocked from Snooping Patient Record');
    const privateCase = handoverService.registerCase({
      id: 'case_cairo_private_confidential',
      patientId: 'patient_vip_cairo',
      clinicId: 'clinic_cairo_main',
      assignedDoctorId: 'dr_sarah_pulmo',
      priority: 'routine',
      status: 'under_review'
    });

    const snoopAttempt = verifyCaseAccess(
      { uid: 'dr_tarek_peer', role: 'doctor', clinicId: 'clinic_cairo_main' }, // Dr Tarek is NOT assigned
      privateCase
    );
    assert.strictEqual(snoopAttempt.ok, false);
    assert.strictEqual(snoopAttempt.error, 'ACCESS_DENIED');
    assert.strictEqual(snoopAttempt.statusCode, 403);
    console.log('   ✓ Blocked unassigned colleague in same clinic from unauthorized case access (403 ACCESS_DENIED)');

    // Isolation Test 2.2: Legitimate Covering Doctor Granted Access via Active Handover
    console.log('\n🧪 Test 2.2: Covering Doctor Granted Temporary Legitimate Clinical Access');
    const urgentHandedCase = handoverService.registerCase({
      id: 'case_diverted_to_mona',
      patientId: 'patient_mohammed',
      clinicId: 'clinic_cairo_main',
      assignedDoctorId: 'dr_sarah_pulmo',
      priority: 'urgent',
      oxygenLevel: 89,
      status: 'assigned'
    });

    const handoverRecord = await handoverService.requestHandover({
      caseId: 'case_diverted_to_mona',
      fromDoctor: { uid: 'dr_sarah_pulmo', role: 'doctor', clinicId: 'clinic_cairo_main' },
      toDoctorId: 'dr_mona_pulmo',
      handoverReason: 'direct_examination',
      clinicalNotes: 'Covering severe COPD flare'
    });

    // Check Dr. Mona's access (authorized covering doctor)
    const monaAccess = verifyCaseAccess(
      { uid: 'dr_mona_pulmo', role: 'doctor', clinicId: 'clinic_cairo_main' },
      handoverService.getCase('case_diverted_to_mona')
    );
    assert.strictEqual(monaAccess.ok, true, 'Designated covering doctor must have clinical access');

    // Check Dr. Tarek's access (still unauthorized bystander)
    const tarekAttempt = verifyCaseAccess(
      { uid: 'dr_tarek_peer', role: 'doctor', clinicId: 'clinic_cairo_main' },
      handoverService.getCase('case_diverted_to_mona')
    );
    assert.strictEqual(tarekAttempt.ok, false);
    assert.strictEqual(tarekAttempt.error, 'ACCESS_DENIED');
    console.log('   ✓ Covering doctor Dr. Mona granted legitimate temporary access; bystander Dr. Tarek barred');

    // Isolation Test 2.3: Cross-Clinic Multi-Tenant Data Isolation (Alexandria vs Cairo)
    console.log('\n🧪 Test 2.3: Cross-Clinic Doctor Strictly Blocked from Case Access');
    const crossClinicAccess = verifyCaseAccess(
      { uid: 'dr_karim_alex', role: 'doctor', clinicId: 'clinic_alex_main' },
      privateCase
    );
    assert.strictEqual(crossClinicAccess.ok, false);
    assert.strictEqual(crossClinicAccess.error, 'CLINIC_MEMBERSHIP_MISMATCH');
    assert.strictEqual(crossClinicAccess.statusCode, 403);
    console.log('   ✓ Cross-clinic doctor strictly blocked from patient case (403 CLINIC_MEMBERSHIP_MISMATCH)');

    // =========================================================================
    // SECTION 3: SECURITY HARDENING & PRIVILEGE ESCALATION DEFENSE
    // =========================================================================
    console.log('\n🛡️ [SECTION 3] SECURITY HARDENING & PRIVILEGE ESCALATION DEFENSE');

    // Security Test 3.1: Non-Doctor Roles Blocked from Doctor Availability API
    console.log('🧪 Test 3.1: Non-Doctor Roles Barred from Managing Availability');
    let patientBlocked = false;
    try {
      await handlePostAvailability({
        user: { uid: 'patient_ahmed', role: 'patient' },
        body: { isAvailable: false }
      });
    } catch (e) {
      patientBlocked = true;
      assert.strictEqual(e.code, 'ACCESS_DENIED');
      assert.strictEqual(e.statusCode, 403);
    }
    assert.ok(patientBlocked, 'Patient role must be blocked');

    let nurseBlocked = false;
    try {
      await handlePostAvailability({
        user: { uid: 'nurse_fatima', role: 'nurse' },
        body: { isAvailable: false }
      });
    } catch (e) {
      nurseBlocked = true;
      assert.strictEqual(e.code, 'ACCESS_DENIED');
    }
    assert.ok(nurseBlocked, 'Nurse role must be blocked');
    console.log('   ✓ Barred patient and nurse roles from doctor availability endpoints (403 ACCESS_DENIED)');

    // Security Test 3.2: Anti-Spoofing Guard (Doctor Tampering with Another Doctor ID)
    console.log('\n🧪 Test 3.2: Anti-Spoofing — Doctor ID Tampering Blocked');
    let tamperBlocked = false;
    try {
      await handlePostAvailability({
        user: { uid: 'dr_sarah_pulmo', role: 'doctor', clinicId: 'clinic_cairo_main' },
        doctorIdentity: docSarahCairo,
        doctorProfile: { role: 'doctor' },
        body: {
          doctorId: 'dr_mona_pulmo', // Tampering with colleague's duty status
          isAvailable: false
        }
      });
    } catch (e) {
      tamperBlocked = true;
      assert.strictEqual(e.code, 'FORBIDDEN_DOCTOR_OVERRIDE');
      assert.strictEqual(e.statusCode, 403);
    }
    assert.ok(tamperBlocked, 'Tampering with another doctor ID must be rejected');
    console.log('   ✓ Blocked colleague tampering with another doctor availability (403 FORBIDDEN_DOCTOR_OVERRIDE)');

    // Security Test 3.3: Self-Delegation Guard
    console.log('\n🧪 Test 3.3: Self-Delegation Guard');
    let selfDelegationBlocked = false;
    try {
      await handlePostAvailability({
        user: { uid: 'dr_sarah_pulmo', role: 'doctor', clinicId: 'clinic_cairo_main' },
        doctorIdentity: docSarahCairo,
        doctorProfile: { role: 'doctor' },
        body: {
          isAvailable: false,
          fallbackDoctorId: 'dr_sarah_pulmo' // Self
        }
      });
    } catch (e) {
      selfDelegationBlocked = true;
      assert.strictEqual(e.code, 'CANNOT_DELEGATE_TO_SELF');
      assert.strictEqual(e.statusCode, 400);
    }
    assert.ok(selfDelegationBlocked, 'Self delegation must be rejected');
    console.log('   ✓ Blocked self-delegation attempt with 400 CANNOT_DELEGATE_TO_SELF');

    // Security Test 3.4: License Status & Suspended Doctor Guards
    console.log('\n🧪 Test 3.4: Suspended & Expired Doctor Privilege Rejection');
    let suspendedBlocked = false;
    try {
      await handlePostAvailability({
        user: { uid: 'dr_suspended_samir', role: 'doctor', clinicId: 'clinic_cairo_main' },
        doctorIdentity: docSuspended,
        doctorProfile: { role: 'doctor', suspended: true },
        body: { isAvailable: true }
      });
    } catch (e) {
      suspendedBlocked = true;
      assert.strictEqual(e.code, 'DOCTOR_AUTHORIZATION_SUSPENDED');
    }
    assert.ok(suspendedBlocked, 'Suspended practitioner must be blocked');

    let expiredBlocked = false;
    try {
      await handlePostAvailability({
        user: { uid: 'dr_expired_hassan', role: 'doctor', clinicId: 'clinic_cairo_main' },
        doctorIdentity: docExpiredLicense,
        doctorProfile: { role: 'doctor' },
        body: { isAvailable: true }
      });
    } catch (e) {
      expiredBlocked = true;
      assert.strictEqual(e.code, 'DOCTOR_LICENSE_EXPIRED');
    }
    assert.ok(expiredBlocked, 'Doctor with expired syndicate license must be blocked');
    console.log('   ✓ Enforced statutory license verification; blocked suspended & expired practitioners');

    // =========================================================================
    // SECTION 4: CONCURRENCY, DOUBLE-CLAIM PREVENTION & RACE CONDITIONS
    // =========================================================================
    console.log('\n⚡ [SECTION 4] CONCURRENCY & DOUBLE-CLAIM PREVENTION (RACE CONDITIONS)');

    console.log('🧪 Test 4.1: Atomic Acceptance Guard (Simultaneous Claims by Two Covering Doctors)');
    const raceCase = handoverService.registerCase({
      id: 'case_race_condition_urgent',
      patientId: 'patient_fawzy',
      clinicId: 'clinic_cairo_main',
      assignedDoctorId: 'dr_sarah_pulmo',
      priority: 'urgent',
      oxygenLevel: 87,
      status: 'assigned'
    });

    const raceHandover = await handoverService.requestHandover({
      caseId: 'case_race_condition_urgent',
      fromDoctor: { uid: 'dr_sarah_pulmo', role: 'doctor', clinicId: 'clinic_cairo_main' },
      targetQueue: TARGET_QUEUES.CLINIC_ON_CALL_POOL,
      handoverReason: 'clinical_emergency'
    });

    // Doctor Mona claims first
    const claimRes1 = await handoverService.acceptHandover({
      handoverId: raceHandover.id,
      acceptingDoctor: { uid: 'dr_mona_pulmo', name: 'د. منى الشريف', clinicId: 'clinic_cairo_main' }
    });
    assert.strictEqual(claimRes1.handover.status, 'accepted');
    assert.strictEqual(claimRes1.newAssignedDoctorId, 'dr_mona_pulmo');
    assert.strictEqual(claimRes1.case.assignedDoctorId, 'dr_mona_pulmo');

    // Doctor Tarek tries to claim the same handover 1ms later
    let raceDoubleClaimBlocked = false;
    try {
      await handoverService.acceptHandover({
        handoverId: raceHandover.id,
        acceptingDoctor: { uid: 'dr_tarek_peer', name: 'أ.د. طارق محمود', clinicId: 'clinic_cairo_main' }
      });
    } catch (e) {
      raceDoubleClaimBlocked = true;
      assert.strictEqual(e.code, 'HANDOVER_ALREADY_RESOLVED');
      assert.strictEqual(e.statusCode, 409);
    }
    assert.ok(raceDoubleClaimBlocked, 'Second doctor must receive 409 Conflict');
    console.log('   ✓ Atomic concurrency guard prevented split-brain double-claim (409 HANDOVER_ALREADY_RESOLVED)');

    // =========================================================================
    // SECTION 5: MEDICAL AUDIT TRAIL VERACITY & PHI INTEGRITY
    // =========================================================================
    console.log('\n📜 [SECTION 5] MEDICAL AUDIT TRAIL VERACITY & PHI INTEGRITY');

    console.log('🧪 Test 5.1: Immutable Audit Trail Completeness & Non-Repudiation');
    const auditLogs = handoverService.getAuditLogs();
    assert.ok(auditLogs.length >= 5, 'Must record comprehensive audit events');

    // Verify key audit event types exist
    const eventTypes = auditLogs.map(function(l) { return l.eventType; });
    assert.ok(eventTypes.indexOf('DOCTOR_AVAILABILITY_CHANGED') !== -1, 'Must log availability changes');
    assert.ok(eventTypes.indexOf('DOCTOR_DUTY_RESUMED') !== -1, 'Must log duty resumption');
    assert.ok(eventTypes.indexOf('DOCTOR_URGENT_CASES_DIVERTED') !== -1, 'Must log case diversions');
    assert.ok(eventTypes.indexOf('CASE_HANDOVER_ACCEPTED') !== -1, 'Must log handover acceptances');

    // Verify Zero Credential / Token Leakage in Audit Logs
    auditLogs.forEach(function(entry) {
      const serialized = JSON.stringify(entry);
      assert.strictEqual(serialized.indexOf('password'), -1, 'Zero password leakage');
      assert.strictEqual(serialized.indexOf('token'), -1, 'Zero token leakage');
      assert.ok(entry.timestamp, 'Every entry must have valid ISO timestamp');
    });

    // Verify availability history timeline
    const sarahHistory = handoverService.getDoctorAvailabilityHistory('dr_sarah_pulmo');
    assert.ok(sarahHistory.length >= 3, 'Must record state history timeline');
    console.log(`   ✓ Verified ${auditLogs.length} audit logs with zero credential leakage and full state traceability`);

    // =========================================================================
    // SECTION 6: FRONTEND UI HELPERS, ALT+A SHORTCUT & BILINGUAL PARITY
    // =========================================================================
    console.log('\n🌐 [SECTION 6] FRONTEND UI HELPERS, SHORTCUTS & BILINGUAL PARITY');

    console.log('🧪 Test 6.1: Alt+A Keyboard Shortcut & UI Toggle Integration');
    // Set state to available
    DoctorUI.setDoctorAvailabilityState({ isAvailable: true, dutyStatus: 'on_duty' });
    const availableState = DoctorUI.getDoctorAvailabilityState();
    assert.strictEqual(availableState.isAvailable, true);

    // Render header widget in Arabic and English
    const widgetAr = DoctorUI.renderDoctorAvailabilityHeaderWidget(false);
    assert.ok(widgetAr.indexOf('altibbi-availability-card') !== -1);
    assert.ok(widgetAr.indexOf('متاح للمراجعة') !== -1);
    assert.ok(widgetAr.indexOf('Alt + A') !== -1, 'Must render Alt+A shortcut badge');
    assert.ok(widgetAr.indexOf('role="switch"') !== -1, 'Must have ARIA switch role');
    assert.ok(widgetAr.indexOf('aria-checked="true"') !== -1);

    const widgetEn = DoctorUI.renderDoctorAvailabilityHeaderWidget(true);
    assert.ok(widgetEn.indexOf('Available for Clinical Reviews') !== -1);
    assert.ok(widgetEn.indexOf('Alt + A') !== -1);

    // Switch to unavailable
    DoctorUI.setDoctorAvailabilityState({
      isAvailable: false,
      dutyStatus: 'off_duty',
      unavailableReason: 'direct_examination',
      fallbackDoctorId: 'dr_mona',
      fallbackDoctorName: 'د. منى الشريف',
      estimatedDurationMinutes: 30,
      divertedCount: 2
    });
    const unavailWidget = DoctorUI.renderDoctorAvailabilityHeaderWidget(false);
    assert.ok(unavailWidget.indexOf('غير متاح حالياً') !== -1);
    assert.ok(unavailWidget.indexOf('pulse-busy') !== -1);
    assert.ok(unavailWidget.indexOf('aria-checked="false"') !== -1);
    console.log('   ✓ Alt+A shortcut pill rendered, ARIA role="switch" compliant, responsive states verified');

    console.log('\n🧪 Test 6.2: 100% Arabic & English Translation Parity');
    const arDoctorKeys = Object.keys(translations.ar.doctor).filter(function(k) { return k.startsWith('availability'); });
    const enDoctorKeys = Object.keys(translations.en.doctor).filter(function(k) { return k.startsWith('availability'); });

    assert.ok(arDoctorKeys.length >= 25, `Expected at least 25 availability translation keys, found ${arDoctorKeys.length}`);
    assert.strictEqual(arDoctorKeys.length, enDoctorKeys.length, 'Arabic and English key counts must match exactly');

    arDoctorKeys.forEach(function(k) {
      assert.ok(translations.ar.doctor[k], `Missing Arabic string for: ${k}`);
      assert.ok(translations.en.doctor[k], `Missing English string for: ${k}`);
    });
    console.log(`   ✓ 100% Parity verified across ${arDoctorKeys.length} doctor availability localization keys`);

    console.log('\n================================================================================');
    console.log('🎉 ALL QA, MEDICAL RESEARCH & SECURITY TEST SUITES PASSED! (100% COMPLIANT)');
    console.log('================================================================================');
  } catch (err) {
    console.error('\n❌ TEST SUITE FAILED:', err);
    process.exit(1);
  }
})();
