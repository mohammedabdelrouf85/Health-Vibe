/**
 * HEALTH VIBE AI: DOCTOR MULTI-BRANCH CLINIC & SCHEDULE MANAGEMENT
 * BILINGUAL CLINICAL TRANSLATION & BIDIRECTIONAL PATIENT DIRECTIVES SUITE (VEZEETA BENCHMARK)
 * 
 * Verifies:
 * 1. Clinical English Doctor Branch Switcher Bar Rendering
 * 2. Arabic Medical Doctor Branch Switcher Bar Rendering
 * 3. Clinical English Branches Management Dashboard & Cards Grid
 * 4. Arabic Medical Branches Management Dashboard & Cards Grid
 * 5. Clinical English Appointments Table with Action Badges
 * 6. Arabic Medical Appointments Table with Action Badges
 * 7. Seamless Bidirectional Patient Directives & Recommendations Modal (dir="auto", unicode-bidi)
 * 8. Bilingual Quick Directives & Clinical Presets Switcher (EN vs AR presets)
 * 9. Dynamic Language Toggle & Real-Time Context Switching (No Page Reload)
 * 10. 100% Bilingual Parity across Arabic & English Doctor Catalogs in app/i18n.js
 */

'use strict';

var assert = require('assert');
var path = require('path');
var fs = require('fs');

console.log('================================================================================');
console.log('🌐 HEALTH VIBE AI: DOCTOR BRANCHES BILINGUAL & BIDIRECTIONAL TEST SUITE');
console.log('   HealthVibe Benchmark | Clinical English UI & Bilingual Patient Directives');
console.log('================================================================================\n');

// Mock Browser Environment
var mockStorage = {};
var mockElements = new Map();

function createMockElement(id, tagName) {
  tagName = tagName || 'div';
  var el = {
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
    querySelector: function(sel) { return null; },
    querySelectorAll: function() { return []; },
    addEventListener: function(event, handler) { this['_on_' + event] = handler; },
    removeEventListener: function(event) { delete this['_on_' + event]; },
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
  getElementById: function(id) {
    if (!mockElements.has(id)) {
      mockElements.set(id, createMockElement(id));
    }
    return mockElements.get(id);
  },
  createElement: function(tag) {
    return createMockElement('el_' + Math.random().toString(36).substring(7), tag);
  },
  body: createMockElement('body', 'body')
};

var vm = require('vm');

var mockLocalStorage = {
  getItem: function(k) { return mockStorage[k] || null; },
  setItem: function(k, v) { mockStorage[k] = String(v); },
  removeItem: function(k) { delete mockStorage[k]; },
  clear: function() { mockStorage = {}; }
};

var mockWin = {
  listeners: {},
  addEventListener: function(event, handler) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(handler);
  },
  removeEventListener: function(event, handler) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(function(h) { return h !== handler; });
    }
  },
  dispatchEvent: function(event) {
    var list = this.listeners[event.type] || [];
    list.forEach(function(h) { return h(event); });
  },
  innerWidth: 1200,
  localStorage: mockLocalStorage,
  currentLanguage: 'en',
  showToast: function(msg) { this._lastToast = msg; },
  setDoctorWorkspaceMode: function(m) { this._mode = m; },
  HealthVibes: {
    t: function(key) { return key; },
    DoctorService: {
      REJECTION_REENTRY_CATEGORIES: [],
      CLINICAL_SPECIALTIES: [],
      INVESTIGATION_CATEGORIES: {},
      INVESTIGATION_URGENCIES: {}
    }
  },
  auth: { currentUser: { uid: 'dr_sarah_pulmo', displayName: 'Dr. Sarah El-Sayed' } },
  state: { doctorQueue: [] },
  cases: []
};
mockWin.window = mockWin;
mockWin.global = mockWin;

global.window = mockWin;
global.localStorage = mockLocalStorage;
global.currentLanguage = 'en';

// Load i18n via VM
var i18nSource = fs.readFileSync(path.resolve(__dirname, '../app/i18n.js'), 'utf8')
  .replace(/\?\./g, '.')
  .replace(/\?\?/g, '||');

var i18nContext = {
  console: console,
  window: mockWin,
  document: { documentElement: { lang: 'ar', dir: 'rtl' }, querySelectorAll: function() { return []; } },
  localStorage: mockLocalStorage,
  module: { exports: {} }
};
vm.createContext(i18nContext);
vm.runInContext(i18nSource, i18nContext);
var HealthVibesI18n = i18nContext.window.i18n || i18nContext.module.exports;
mockWin.HealthVibesI18n = HealthVibesI18n;
mockWin.i18n = HealthVibesI18n;

// Load DoctorUI via VM
var doctorUiSource = fs.readFileSync(path.resolve(__dirname, '../app/modules/doctor/doctor-ui.js'), 'utf8')
  .replace(/\?\./g, '.')
  .replace(/\?\?/g, '||');

var doctorUiContext = {
  console: console,
  window: mockWin,
  global: mockWin,
  globalThis: mockWin,
  document: global.document,
  localStorage: mockLocalStorage,
  performance: { now: function() { return Date.now(); } },
  module: { exports: {} },
  exports: {}
};
vm.createContext(doctorUiContext);
vm.runInContext(doctorUiSource, doctorUiContext);

var DoctorUI = doctorUiContext.module.exports || doctorUiContext.window.HealthVibes.DoctorUI;
require('./fixtures/doctor-demo-data').loadDemoUi(DoctorUI);
var i18n = HealthVibesI18n;

var testsPassed = 0;
var totalTests = 0;

function runTest(testName, testFn) {
  totalTests++;
  console.log('🧪 Test ' + totalTests + ': ' + testName);
  try {
    testFn();
    console.log('   ✓ Passed: ' + testName + '\n');
    testsPassed++;
  } catch (err) {
    console.error('   ✗ Failed: ' + testName);
    console.error('     Error: ' + err.message + '\n');
    if (err.stack) {
      console.error(err.stack);
    }
    process.exit(1);
  }
}

// =============================================================================
// TEST 1: Clinical English Doctor Branch Switcher Bar Rendering
// =============================================================================
runTest('Clinical English Doctor Branch Switcher Bar Rendering', function() {
  global.currentLanguage = "en";
  var html = DoctorUI.renderDoctorBranchSwitcher(true);

  assert.ok(html, 'HTML output must be generated');
  assert.ok(html.indexOf('Active Branch') !== -1, 'Should contain English Active Branch label');
  assert.ok(html.indexOf('Switch Clinic Branch') !== -1, 'Should contain English Switch Clinic Branch label');
  assert.ok(html.indexOf('Manage Branches') !== -1, 'Should contain English Manage Branches button');
  assert.ok(html.indexOf('Alt + B') !== -1, 'Should display keyboard shortcut');
  assert.ok(html.indexOf('Cleopatra Hospital - Heliopolis (Main Branch)') !== -1, 'Should display English hospital name');
  assert.ok(html.indexOf('Cairo') !== -1, 'Should display English city name');
  assert.ok(html.indexOf('Bookings Open') !== -1 || html.indexOf('Bookings Paused') !== -1, 'Should display bookings status');
});

// =============================================================================
// TEST 2: Arabic Medical Doctor Branch Switcher Bar Rendering
// =============================================================================
runTest('Arabic Medical Doctor Branch Switcher Bar Rendering (RTL Terminology)', function() {
  global.currentLanguage = "ar";
  var html = DoctorUI.renderDoctorBranchSwitcher(false);

  assert.ok(html, 'HTML output must be generated');
  assert.ok(html.indexOf('الفرع النشط') !== -1, 'Should contain Arabic Active Branch label');
  assert.ok(html.indexOf('التبديل بين الفروع') !== -1, 'Should contain Arabic Switch Clinic Branch label');
  assert.ok(html.indexOf('إدارة الفروع والمواعيد') !== -1, 'Should contain Arabic Manage Branches button');
  assert.ok(html.indexOf('مستشفى كليوباترا - مصر الجديدة (المركز الرئيسي)') !== -1, 'Should display Arabic hospital name');
  assert.ok(html.indexOf('القاهرة') !== -1, 'Should display Arabic city name');
  assert.ok(html.indexOf('الحجز متاح') !== -1 || html.indexOf('الحجز موقوف') !== -1, 'Should display Arabic bookings status');
});

// =============================================================================
// TEST 3: Clinical English Branches Management Dashboard & Cards Grid
// =============================================================================
runTest('Clinical English Branches Management Dashboard & Cards Grid', function() {
  global.currentLanguage = "en";
  var html = DoctorUI.renderDoctorBranchesManagement(true);

  assert.ok(html, 'HTML output must be generated');
  assert.ok(html.indexOf('Clinic & Hospital Branches') !== -1, 'Should display English main title');
  assert.ok(html.indexOf('Link New Clinic or Hospital Branch') !== -1, 'Should display link new branch button');
  assert.ok(html.indexOf('Fee') !== -1, 'Should display Fee label');
  assert.ok(html.indexOf('EGP') !== -1, 'Should use EGP currency code');
  assert.ok(html.indexOf('Slot Duration') !== -1, 'Should display Slot Duration label');
  assert.ok(html.indexOf('mins') !== -1, 'Should use mins abbreviation');
  assert.ok(html.indexOf('Morning') !== -1, 'Should display Morning shift label');
  assert.ok(html.indexOf('Occupancy') !== -1, 'Should display Occupancy label');
  assert.ok(html.indexOf('Edit Schedule') !== -1, 'Should display Edit Schedule button');
  assert.ok(html.indexOf('Bookings Active') !== -1 || html.indexOf('Bookings Paused') !== -1, 'Should display bookings status');
});

// =============================================================================
// TEST 4: Arabic Medical Branches Management Dashboard & Cards Grid
// =============================================================================
runTest('Arabic Medical Branches Management Dashboard & Cards Grid', function() {
  global.currentLanguage = "ar";
  var html = DoctorUI.renderDoctorBranchesManagement(false);

  assert.ok(html, 'HTML output must be generated');
  assert.ok(html.indexOf('فروع العيادات والمستشفيات') !== -1, 'Should display Arabic main title');
  assert.ok(html.indexOf('ربط فرع عيادة أو مستشفى جديد') !== -1, 'Should display Arabic link new branch button');
  assert.ok(html.indexOf('سعر الكشف') !== -1, 'Should display Arabic Consultation Fee label');
  assert.ok(html.indexOf('ج.م') !== -1, 'Should use Egyptian Pound symbol');
  assert.ok(html.indexOf('مدة الكشف') !== -1, 'Should display Arabic Slot Duration label');
  assert.ok(html.indexOf('دقيقة') !== -1, 'Should use Arabic minutes label');
  assert.ok(html.indexOf('السبت') !== -1, 'Should display Arabic working days');
  assert.ok(html.indexOf('صباحي') !== -1, 'Should display Arabic Morning Shift label');
  assert.ok(html.indexOf('نسبة الإشغال') !== -1, 'Should display Arabic Occupancy label');
  assert.ok(html.indexOf('تعديل جدول ومواعيد الفرع') !== -1, 'Should display Arabic Edit Schedule button');
  assert.ok(html.indexOf('الحجز متاح') !== -1 || html.indexOf('الحجز موقوف') !== -1, 'Should display Arabic Toggle Booking button');
});

// =============================================================================
// TEST 5: Clinical English Appointments Table with Action Badges
// =============================================================================
runTest('Clinical English Appointments Table with Action Badges', function() {
  global.currentLanguage = "en";
  var html = DoctorUI.renderDoctorBranchesManagement(true);

  assert.ok(html.indexOf('All Appointments') !== -1 || html.indexOf('All (') !== -1, 'Should contain All filter');
  assert.ok(html.indexOf('Today (') !== -1, 'Should contain Today filter');
  assert.ok(html.indexOf('In-Person Clinic (') !== -1, 'Should contain In-Person filter');
  assert.ok(html.indexOf('Telehealth Online (') !== -1, 'Should contain Telehealth filter');

  // Table columns in English
  assert.ok(html.indexOf('<th>Patient</th>') !== -1);
  assert.ok(html.indexOf('<th>Time</th>') !== -1);
  assert.ok(html.indexOf('<th>Type</th>') !== -1);
  assert.ok(html.indexOf('<th>Status</th>') !== -1);
  assert.ok(html.indexOf('<th>Actions</th>') !== -1);

  // Actions in English
  assert.ok(html.indexOf('Examine') !== -1, 'Examine action button must be in English');
  assert.ok(html.indexOf('Directives') !== -1, 'Directives action button must be in English');
  assert.ok(html.indexOf('WhatsApp') !== -1, 'WhatsApp reminder button must be present');
  assert.ok(html.indexOf('Reschedule') !== -1, 'Reschedule button must be in English');
  assert.ok(html.indexOf('Cancel') !== -1, 'Cancel button must be in English');
});

// =============================================================================
// TEST 6: Arabic Medical Appointments Table with Action Badges
// =============================================================================
runTest('Arabic Medical Appointments Table with Action Badges', function() {
  global.currentLanguage = "ar";
  var html = DoctorUI.renderDoctorBranchesManagement(false);

  assert.ok(html.indexOf('جميع المواعيد') !== -1);
  assert.ok(html.indexOf('اليوم') !== -1);
  assert.ok(html.indexOf('عيادة حضورياً') !== -1);
  assert.ok(html.indexOf('استشارة عن بعد') !== -1);

  // Table columns in Arabic
  assert.ok(html.indexOf('<th>المريض</th>') !== -1);
  assert.ok(html.indexOf('<th>الميعاد</th>') !== -1);
  assert.ok(html.indexOf('<th>نوع الكشف</th>') !== -1);
  assert.ok(html.indexOf('<th>الحالة</th>') !== -1);
  assert.ok(html.indexOf('<th>الإجراءات</th>') !== -1);

  // Actions in Arabic
  assert.ok(html.indexOf('بدء الكشف') !== -1, 'Examine action button must be in Arabic');
  assert.ok(html.indexOf('التوصيات') !== -1, 'Directives action button must be in Arabic');
  assert.ok(html.indexOf('تذكير') !== -1, 'Reminder button must be in Arabic');
  assert.ok(html.indexOf('تأجيل') !== -1, 'Reschedule button must be in Arabic');
  assert.ok(html.indexOf('إلغاء') !== -1, 'Cancel button must be in Arabic');
});

// =============================================================================
// TEST 7: Seamless Bidirectional Patient Directives Modal (dir="auto", unicode-bidi)
// =============================================================================
runTest('Seamless Bidirectional Patient Directives Modal (dir="auto", unicode-bidi)', function() {
  var activeBranch = DoctorUI.getActiveDoctorBranch();
  var apptId = activeBranch.appointments[0].id;

  // 1. Render in English mode
  var enModalHtml = DoctorUI.renderBranchAppointmentRecommendationsModalHtml(activeBranch.id, apptId, true);
  assert.ok(enModalHtml.indexOf('dir="ltr"') !== -1, 'English modal container should be LTR');
  assert.ok(enModalHtml.indexOf('dir="auto"') !== -1, 'Textarea must have dir="auto" for natural bidirectional typing');
  assert.ok(enModalHtml.indexOf('unicode-bidi: plaintext') !== -1, 'Textarea must have unicode-bidi: plaintext');
  assert.ok(enModalHtml.indexOf('Patient Clinical Directives & Recommendations') !== -1);
  assert.ok(enModalHtml.indexOf('Save Directives') !== -1);
  assert.ok(enModalHtml.indexOf('Save & Send WhatsApp') !== -1);

  // 2. Render in Arabic mode
  var arModalHtml = DoctorUI.renderBranchAppointmentRecommendationsModalHtml(activeBranch.id, apptId, false);
  assert.ok(arModalHtml.indexOf('dir="rtl"') !== -1, 'Arabic modal container should be RTL');
  assert.ok(arModalHtml.indexOf('dir="auto"') !== -1, 'Textarea must have dir="auto" for natural bidirectional typing');
  assert.ok(arModalHtml.indexOf('unicode-bidi: plaintext') !== -1, 'Textarea must have unicode-bidi: plaintext');
  assert.ok(arModalHtml.indexOf('التوصيات والتوجيهات السريرية للمريض') !== -1);
  assert.ok(arModalHtml.indexOf('حفظ التوصيات') !== -1);
  assert.ok(arModalHtml.indexOf('حفظ وإرسال بالواتساب') !== -1);

  // 3. Test saving bilingual recommendations
  var testArabicRecomms = "الاستمرار على بخاخة Symbicort 160 مرتين يومياً مع مراجعة وظائف الرئة بعد 14 يوماً.";
  var branches = DoctorUI.getDoctorBranches();
  var targetAppt = branches[0].appointments[0];
  targetAppt.recommendations = testArabicRecomms;
  DoctorUI.saveDoctorBranches(branches);

  // Re-render table and verify preview chip rendered with dir="auto"
  var reloadedHtml = DoctorUI.renderDoctorBranchesManagement(true);
  assert.ok(reloadedHtml.indexOf('patient-recomms-preview') !== -1);
  assert.ok(reloadedHtml.indexOf(testArabicRecomms) !== -1);
  assert.ok(reloadedHtml.indexOf('dir="auto" style="unicode-bidi: plaintext;"') !== -1);
});

// =============================================================================
// TEST 8: Bilingual Quick Directives & Clinical Presets Switcher (EN vs AR)
// =============================================================================
runTest('Bilingual Quick Directives & Clinical Presets Switcher (EN vs AR Presets)', function() {
  var activeBranch = DoctorUI.getActiveDoctorBranch();
  var apptId = activeBranch.appointments[0].id;

  var enModalHtml = DoctorUI.renderBranchAppointmentRecommendationsModalHtml(activeBranch.id, apptId, true);
  assert.ok(enModalHtml.indexOf('Quick Clinical Directives (Click to insert):') !== -1);
  assert.ok(enModalHtml.indexOf('Preventive Inhaler BID') !== -1);
  assert.ok(enModalHtml.indexOf('Repeat Spirometry 2w') !== -1);
  assert.ok(enModalHtml.indexOf('ER if dyspnea escalates') !== -1);
  assert.ok(enModalHtml.indexOf('8hr Fasting Blood Test') !== -1);

  var arModalHtml = DoctorUI.renderBranchAppointmentRecommendationsModalHtml(activeBranch.id, apptId, false);
  assert.ok(arModalHtml.indexOf('توجيهات وتوصيات سريرية سريعة:') !== -1);
  assert.ok(arModalHtml.indexOf('بخاخة وقائية مرتين يومياً') !== -1);
  assert.ok(arModalHtml.indexOf('إعادة قياس وظائف التنفس') !== -1);
  assert.ok(arModalHtml.indexOf('مراجعة الطوارئ عند اللزوم') !== -1);
  assert.ok(arModalHtml.indexOf('صيام 8 ساعات للتحليل') !== -1);
});

// =============================================================================
// TEST 9: Dynamic Language Toggle & Real-Time Context Switching (No Page Reload)
// =============================================================================
runTest('Dynamic Language Toggle & Real-Time Context Switching (No Page Reload)', function() {
  // Select 5th Settlement branch
  DoctorUI.setActiveDoctorBranchId('branch_new_cairo');
  DoctorUI.setDoctorBranchApptFilter('today');

  // Verify state under Arabic
  var arHtml = DoctorUI.renderDoctorBranchesManagement(false);
  assert.ok(arHtml.indexOf('مجمع عيادات التجمع الخامس الاستشاري') !== -1);

  // Switch dynamically to English
  var enHtml = DoctorUI.renderDoctorBranchesManagement(true);
  assert.ok(enHtml.indexOf('5th Settlement Consultant Clinics Complex') !== -1);

  // Verify active branch preserved
  assert.strictEqual(DoctorUI.getActiveDoctorBranchId(), 'branch_new_cairo');
  // Verify filter preserved
  assert.strictEqual(DoctorUI.getDoctorBranchApptFilter(), 'today');
});

// =============================================================================
// TEST 10: 100% Bilingual Parity across Arabic & English Doctor Catalogs
// =============================================================================
runTest('100% Bilingual Parity across Arabic & English Doctor Catalogs in app/i18n.js', function() {
  var allTranslations = (i18nContext.module.exports && i18nContext.module.exports.translations) || (i18n && i18n.translations);
  var arDoctor = allTranslations.ar.doctor;
  var enDoctor = allTranslations.en.doctor;

  assert.ok(arDoctor, 'ar.doctor must exist');
  assert.ok(enDoctor, 'en.doctor must exist');

  var branchKeys = [
    'branchSwitcherLabel',
    'branchSwitcherPrompt',
    'branchSwitchShortcut',
    'branchActiveTag',
    'branchSwitchAction',
    'branchesTabTitle',
    'branchesTitle',
    'branchesSubtitle',
    'linkNewBranchBtn',
    'activeBranchBadge',
    'switchBranchAction',
    'alreadyActive',
    'branchStatusActive',
    'branchStatusPaused',
    'consultationFee',
    'egp',
    'slotDuration',
    'minutes',
    'shifts',
    'morningShift',
    'eveningShift',
    'workingDays',
    'occupancyRate',
    'todayApptsCount',
    'manageScheduleBtn',
    'toggleBookingsBtn',
    'branchDetailsHeading',
    'filterAllAppts',
    'filterTodayAppts',
    'filterInPersonAppts',
    'filterTelehealthAppts',
    'apptPatient',
    'apptTime',
    'apptType',
    'apptStatus',
    'apptActions',
    'apptConfirm',
    'apptExamine',
    'apptReschedule',
    'apptCancel',
    'apptReminder',
    'apptInPerson',
    'apptTelehealth',
    'statusConfirmed',
    'statusPending',
    'statusInProgress',
    'statusCompleted',
    'statusCancelled',
    'modalLinkBranchTitle',
    'modalLinkBranchDesc',
    'branchNameAr',
    'branchNameEn',
    'branchType',
    'branchTypePrivateClinic',
    'branchTypeHospital',
    'branchTypeMedicalComplex',
    'branchCity',
    'branchAddress',
    'branchPhone',
    'branchFeeInput',
    'branchSlotDurationInput',
    'branchDaysInput',
    'branchMorningShiftInput',
    'branchEveningShiftInput',
    'saveNewBranchBtn',
    'cancelModalBtn',
    'modalEditScheduleTitle',
    'modalEditScheduleDesc',
    'saveScheduleBtn',
    'toastBranchSwitched',
    'toastBranchLinked',
    'toastScheduleSaved',
    'toastApptUpdated',
    'toastReminderSent',
    'noAppointmentsForFilter',
    'quickSwitchKeyTip',
    'apptDirectives',
    'apptDirectivesBtn',
    'modalRecommsTitle',
    'modalRecommsDesc',
    'recommsInputLabel',
    'recommsInputPlaceholder',
    'recommsPresetsHeading',
    'recommsPreset1',
    'recommsPreset2',
    'recommsPreset3',
    'recommsPreset4',
    'saveRecommsBtn',
    'saveAndSendWhatsAppBtn',
    'toastRecommsSaved',
    'bidirectionalHint'
  ];

  var missingInAr = [];
  var missingInEn = [];

  for (var i = 0; i < branchKeys.length; i++) {
    var key = branchKeys[i];
    if (!arDoctor[key] || typeof arDoctor[key] !== 'string' || arDoctor[key].trim() === '') {
      missingInAr.push(key);
    }
    if (!enDoctor[key] || typeof enDoctor[key] !== 'string' || enDoctor[key].trim() === '') {
      missingInEn.push(key);
    }
  }

  assert.strictEqual(missingInAr.length, 0, 'Missing Arabic keys: ' + missingInAr.join(', '));
  assert.strictEqual(missingInEn.length, 0, 'Missing English keys: ' + missingInEn.join(', '));
  console.log('     ✨ Total Verified Bilingual Branch Keys: ' + branchKeys.length + ' (100% Exact Parity)');
});

// =============================================================================
// TEST SUMMARY
// =============================================================================
console.log('================================================================================');
console.log('🎉 ALL ' + testsPassed + '/' + totalTests + ' BILINGUAL & BIDIRECTIONAL TESTS PASSED! (100% SUCCESS)');
console.log('   Doctor Multi-Branch UI is fully localized, bilingual, and bidirectional.');
console.log('================================================================================\n');
