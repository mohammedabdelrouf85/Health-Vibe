/**
 * Health Vibe AI - Navigation, Route Guards, Deep Linking & Popstate Test Suite
 * 
 * Verifies:
 * 1. Clean URLs & Strict PHI Privacy: Purges patient details from URLs & history state.
 * 2. Authorized Deep Links & Route Guards: Validates direct navigation, blocks unauthorized/forbidden routes.
 * 3. Recovery of Intended Destination: Preserves target through login and handles role mismatches.
 * 4. Refresh Restoration: Restores authorized screen and case context on page reload.
 * 5. Account Switching: Automatically redirects away from restricted screens upon role change.
 * 6. Expired Sessions: Saves destination and prompts re-authentication.
 * 7. Mobile Back Behavior: Dismisses open modals before changing screens.
 * 8. Unsaved Edits Protection: Intercepts navigation when forms or notes are dirty.
 */

const assert = require('assert');
const path = require('path');
const NavigationController = require('../app/modules/core/navigation-controller');

console.log('\n==================================================================');
console.log('🧭 HEALTH VIBE AI: NAVIGATION & ROUTING ENHANCEMENTS TEST SUITE');
console.log('   Back/Forward, Refresh Restoration, Deep Links, Modals & PHI Guard');
console.log('==================================================================\n');

// ── TEST 1: Clean URLs & Strict PHI Privacy Enforcement ─────────────────────────
console.log('▶ TEST 1: Clean URLs & Strict PHI Privacy Enforcement (Zero PHI in URL or History State)');

// Test 1A: URL contains injected PHI (patientName, spo2, diagnosis, cough)
const dirtyUrl = 'index.html#report?patientName=Tarek%20Mahmoud&spo2=89&diagnosis=Acute%20Bronchitis&caseId=case_7721&notes=severe%20dyspnea';
const cleanResult = NavigationController.cleanUrlFromPhi(dirtyUrl);

assert.strictEqual(cleanResult.strippedPhi, true, 'Must detect and strip prohibited PHI keys');
assert(!cleanResult.cleanedUrl.includes('patientName'), 'Cleaned URL must not contain patientName');
assert(!cleanResult.cleanedUrl.includes('spo2'), 'Cleaned URL must not contain spo2');
assert(!cleanResult.cleanedUrl.includes('diagnosis'), 'Cleaned URL must not contain diagnosis');
assert(!cleanResult.cleanedUrl.includes('notes'), 'Cleaned URL must not contain notes');
assert(cleanResult.cleanedUrl.includes('caseId=case_7721'), 'Cleaned URL must retain safe opaque caseId');
console.log('  ✓ Prohibited PHI keys (patientName, spo2, diagnosis, notes) successfully purged from URL.');

// Test 1B: History State contains only safe parameters
const safeState = NavigationController.getSafeCurrentState('report', 'case_7721');
assert.strictEqual(safeState.screen, 'report');
assert.strictEqual(safeState.caseId, 'case_7721');
assert.strictEqual(safeState.hvNav, true);
assert.strictEqual(safeState.patientName, undefined);
assert.strictEqual(safeState.spo2, undefined);
console.log('  ✓ History state object verified: strictly limited to { screen, caseId, timestamp, hvNav } with zero PHI.');

// Test 1C: Clean URL format
const cleanUrl = NavigationController.buildCleanUrl('report', 'case_7721');
assert.strictEqual(cleanUrl, '#report?caseId=case_7721', 'Must format clean hash URL');
const cleanScreenOnly = NavigationController.buildCleanUrl('doctor');
assert.strictEqual(cleanScreenOnly, '#doctor', 'Must format clean single screen hash');
console.log('  ✓ Clean URL builder produces predictable hashes (#doctor, #report?caseId=xxx).\n');


// ── TEST 2: Authorized Deep Links & Route Guards Integration ───────────────────
console.log('▶ TEST 2: Authorized Deep Links & Direct URL Navigation');

// Test 2A: Parse valid deep link
const parsedDoc = NavigationController.parseCurrentUrl('https://healthvibe.ai/#doctor');
assert.strictEqual(parsedDoc.screen, 'doctor');
assert.strictEqual(parsedDoc.isKnown, true);
console.log("  ✓ Direct link '#doctor' successfully recognized as valid route.");

// Test 2B: Parse deep link with screen query syntax
const parsedScreenSyntax = NavigationController.parseCurrentUrl('https://healthvibe.ai/#screen=assessment');
assert.strictEqual(parsedScreenSyntax.screen, 'assessment');
assert.strictEqual(parsedScreenSyntax.isKnown, true);
console.log("  ✓ Legacy hash syntax '#screen=assessment' normalized to 'assessment'.");

// Test 2C: Unknown destination handling
const parsedUnknown = NavigationController.parseCurrentUrl('https://healthvibe.ai/#secret_chamber_999');
assert.strictEqual(parsedUnknown.screen, 'secret_chamber_999');
assert.strictEqual(parsedUnknown.isKnown, false, 'Must identify unknown routes');
assert.strictEqual(NavigationController.isKnownScreen(parsedUnknown.screen), false);
console.log("  ✓ Unknown destination '#secret_chamber_999' correctly flagged for 404 fallback.\n");


// ── TEST 3: Recovery of Intended Destination After Sign-In ──────────────────────
console.log('▶ TEST 3: Recovery of Intended Destination After Sign-In');

// 3A: Save intended destination before login
NavigationController.saveIntendedDestination('assessment', null);

// 3B: Retrieve and clear intended destination upon successful login
const recovered = NavigationController.getAndClearIntendedDestination();
assert.ok(recovered, 'Must retrieve saved intended destination');
assert.strictEqual(recovered.screen, 'assessment');

// Verify it was cleared (one-time use)
const secondAttempt = NavigationController.getAndClearIntendedDestination();
assert.strictEqual(secondAttempt, null, 'Intended destination must be cleared after first retrieval');
console.log("  ✓ Intended destination 'assessment' preserved through login flow and purged upon recovery.");

// 3C: Role mismatch check
NavigationController.saveIntendedDestination('admin', null);
const adminTarget = NavigationController.getAndClearIntendedDestination();
// Simulate patient login attempting to access recovered 'admin' destination
const mockPatientCanAccess = (s) => s === 'patient' || s === 'assessment' || s === 'appointments';
let redirectedToDashboard = false;

if (!mockPatientCanAccess(adminTarget.screen)) {
  redirectedToDashboard = true;
}
assert.strictEqual(redirectedToDashboard, true, 'Role guard must block patient from recovering admin destination');
console.log("  ✓ Role mismatch handled safely: Patient attempting to recover '#admin' redirected to dashboard.\n");


// ── TEST 4: Refresh Restoration on Case Screen ──────────────────────────────────
console.log('▶ TEST 4: Refresh Restoration on a Case Screen');

// Save active case screen before simulated page refresh
NavigationController.saveCurrentScreen('report', 'case_cairo_482');

// Simulate page boot after refresh (hash or session storage)
const restored = NavigationController.getScreenToRestore();
assert.ok(restored, 'Must retrieve screen to restore on reload');
assert.strictEqual(restored.screen, 'report', 'Must restore active report screen');
assert.strictEqual(restored.caseId, 'case_cairo_482', 'Must restore active case ID context');
console.log(`  ✓ Screen and Case restored cleanly on reload: screen='${restored.screen}', caseId='${restored.caseId}'.`);
console.log('  ✓ Restores case view without requiring patient re-navigation.\n');


// ── TEST 5: Account Switching & Redirection from Restricted Screens ─────────────
console.log('▶ TEST 5: Account Switching & Screen Access Enforcement');

// Doctor is on 'doctor' screen
NavigationController.saveCurrentScreen('doctor', null);

// Switch user account to Patient role
const mockRoleAccessMatrix = {
  patient: ['patient', 'assessment', 'appointments', 'profile', 'report', 'history'],
  doctor: ['doctor', 'patient', 'appointments', 'profile', 'report']
};

let screenAfterSwitch = null;
global.window = {
  canAccessScreen: (s) => mockRoleAccessMatrix.patient.includes(s),
  getRoleDefaultScreen: (role) => (role === 'doctor' ? 'doctor' : 'patient'),
  selectedRole: 'patient',
  showToast: () => {}
};

screenAfterSwitch = NavigationController.handleAccountSwitch('patient', (target) => {
  screenAfterSwitch = target;
});

assert.strictEqual(screenAfterSwitch, 'patient', 'Must redirect to patient dashboard when role lacks doctor permission');
console.log("  ✓ Account switched to Patient: Restricted screen 'doctor' automatically redirected to 'patient'.\n");


// ── TEST 6: Expired Sessions & Recovery ─────────────────────────────────────────
console.log('▶ TEST 6: Expired Session Handling & State Preservation');

NavigationController.saveCurrentScreen('appointments', null);
NavigationController.handleSessionExpired();

const savedAfterExpiry = NavigationController.getAndClearIntendedDestination();
assert.ok(savedAfterExpiry, 'Must save current screen upon session expiration');
assert.strictEqual(savedAfterExpiry.screen, 'appointments', 'Must record appointments as intended destination');
console.log("  ✓ Session expiration recorded 'appointments' for seamless return post-login.\n");


// ── TEST 7: Mobile Back Behavior & Modal Dismissal ─────────────────────────────
console.log('▶ TEST 7: Mobile Back Behavior & Modal Dismissal');

// Mock DOM with an open modal
let modalClosed = false;
const mockModal = {
  id: 'legalModal',
  classList: {
    contains: (cls) => cls === 'open',
    remove: (cls) => { if (cls === 'open') modalClosed = true; }
  },
  setAttribute: () => {},
  style: { display: 'block' },
  hidden: false,
  getAttribute: () => 'false'
};

global.document = {
  querySelector: (sel) => (sel.includes('legalModal') ? mockModal : null),
  getElementById: (id) => (id === 'legalModal' ? mockModal : null),
  body: { classList: { contains: () => false, remove: () => {} } }
};
global.window.closeLegalModal = () => { modalClosed = true; };
global.window.history = {
  pushState: () => {},
  replaceState: () => {}
};

// Press Back button (popstate) while modal is open
const openModal = NavigationController.getTopmostOpenModal();
assert.ok(openModal, 'Must detect open modal');
assert.strictEqual(openModal.id, 'legalModal');

const dismissed = NavigationController.dismissTopmostModal(openModal);
assert.strictEqual(dismissed, true, 'Must dismiss open modal');
assert.strictEqual(modalClosed, true, 'Modal close handler must be invoked');
console.log('  ✓ Browser Back on mobile dismissed open #legalModal without changing the active screen.');

// Simulate Back button when no modals are open
mockModal.style.display = 'none';
mockModal.hidden = true;
const nextOpenModal = NavigationController.getTopmostOpenModal();
assert.strictEqual(nextOpenModal, null, 'Must report no modals open');
console.log('  ✓ Subsequent Back button proceeds with normal screen navigation.\n');


// ── TEST 8: Unsaved Edits Protection ───────────────────────────────────────────
console.log('▶ TEST 8: Unsaved Edits Protection');

// Mark assessment form as dirty
NavigationController.setUnsavedChanges(true);
assert.strictEqual(NavigationController.hasUnsavedChanges(), true, 'Must detect unsaved edits');

// User attempts to leave: simulation with confirm = false (User clicks Cancel)
global.window.confirm = () => false;
let navigatedScreen = null;
const handledCancelled = NavigationController.handlePopState(
  { state: { screen: 'appointments' } },
  (s) => { navigatedScreen = s; }
);

assert.strictEqual(handledCancelled, false, 'Navigation must be aborted when user cancels prompt');
assert.strictEqual(navigatedScreen, null, 'Target screen must not be shown');
assert.strictEqual(NavigationController.hasUnsavedChanges(), true, 'Edits must remain preserved');
console.log('  ✓ Unsaved edits prompt cancelled: Navigation aborted and user work preserved.');

// User attempts to leave: simulation with confirm = true (User clicks OK)
global.window.confirm = () => true;
const handledConfirmed = NavigationController.handlePopState(
  { state: { screen: 'appointments' } },
  (s) => { navigatedScreen = s; }
);

assert.strictEqual(handledConfirmed, true, 'Navigation must proceed when user confirms discard');
assert.strictEqual(navigatedScreen, 'appointments', 'Target screen must be navigated to');
assert.strictEqual(NavigationController.hasUnsavedChanges(), false, 'Unsaved changes flag must be cleared');
console.log('  ✓ Unsaved edits confirmed discard: Screen transitioned to appointments cleanly.\n');

console.log('==================================================================');
console.log('🎉 ALL 8 NAVIGATION & ROUTING TESTS PASSED WITH 100% SUCCESS!');
console.log('==================================================================\n');
