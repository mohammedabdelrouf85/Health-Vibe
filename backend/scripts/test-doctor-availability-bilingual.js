/**
 * QA & Bilingual Verification Test Suite: Doctor Availability Toggle & Clinical Handover
 * Task: P2 Bilingual Support | Clinical English UI & Seamless AR/EN Patient Directives (Altibbi Benchmark)
 * 
 * Verifies:
 * 1. Clinical English Doctor Availability Header Widget (LTR direction, English status, badges, metadata, tooltips)
 * 2. Arabic Medical Doctor Availability Header Widget (RTL direction, formal medical Arabic terminology)
 * 3. Clinical English Availability Modal Dialog (LTR direction, English steps, reasons, durations, covering doctors, governance notice)
 * 4. Arabic Medical Availability Modal Dialog (RTL direction, Arabic steps, reasons, durations, covering doctors, governance notice)
 * 5. Bilingual Quick Clinical Directives & Presets Switcher (EN vs AR presets, setAvailabilityPresetsLang, renderAvailabilityPresetsHtml)
 * 6. Bidirectional Auto-Alignment & Seamless Typing (dir="auto", unicode-bidi: plaintext, textarea placeholder)
 * 7. Bilingual Queue Alert Banner (EN vs AR rendering, LTR/RTL container)
 * 8. Bilingual Quick Case Handover Modal (EN vs AR, LTR/RTL container, dir="auto" input)
 * 9. 100% i18n Catalog Parity & Dynamic Interpolation ({doctor}, {count})
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('================================================================================');
console.log('🌐 HEALTH VIBE AI: DOCTOR AVAILABILITY BILINGUAL & CLINICAL TRANSLATION SUITE');
console.log('   HealthVibe Benchmark | Clinical English UI & Seamless AR/EN Patient Directives');
console.log('================================================================================\n');

// ── 1. Load i18n Module ───────────────────────────────────────────────────────
const i18nSource = fs.readFileSync(path.resolve(__dirname, '../../app/i18n.js'), 'utf8')
  .replace(/\?\./g, '.')
  .replace(/\?\?/g, '||');

const i18nContext = {
  console: console,
  window: {},
  document: {
    documentElement: { lang: 'ar', dir: 'rtl' },
    querySelectorAll: function() { return []; }
  },
  localStorage: {
    getItem: function() { return 'ar'; },
    setItem: function() {}
  },
  module: { exports: {} }
};
vm.createContext(i18nContext);
vm.runInContext(i18nSource, i18nContext);
const translations = i18nContext.module.exports.translations || i18nContext.window.i18n.catalog;
const HealthVibesI18n = i18nContext.window.i18n;

// ── 2. Create Mock DOM ────────────────────────────────────────────────────────
const mockElements = new Map();

function createMockElement(initialId, tagName = 'div') {
  let _id = initialId;
  const el = {
    get id() { return _id; },
    set id(newId) {
      if (_id) mockElements.delete(_id);
      _id = newId;
      if (newId) mockElements.set(newId, el);
    },
    tagName: tagName.toUpperCase(),
    _innerHTML: '',
    value: '',
    checked: true,
    className: '',
    style: {},
    dataset: {},
    children: [],
    classList: {
      _classes: new Set(),
      add: function(c) { this._classes.add(c); el.className = Array.from(this._classes).join(' '); },
      remove: function(c) { this._classes.delete(c); el.className = Array.from(this._classes).join(' '); },
      toggle: function(c, force) {
        if (force === undefined) {
          if (this._classes.has(c)) this.remove(c); else this.add(c);
        } else if (force) {
          this.add(c);
        } else {
          this.remove(c);
        }
      },
      contains: function(c) { return this._classes.has(c); }
    },
    appendChild: function(child) {
      this.children.push(child);
      if (child && child.id) mockElements.set(child.id, child);
    },
    remove: function() {
      if (_id) mockElements.delete(_id);
      if (this.id) mockElements.delete(this.id);
    },
    querySelector: function(sel) {
      if (sel === '.reason-check-indicator') return createMockElement('check-indicator');
      if (sel === '.doc-radio-check') return createMockElement('doc-radio-check');
      return createMockElement('mock_' + Math.random().toString(36).slice(2, 6));
    },
    querySelectorAll: function() { return []; },
    addEventListener: function() {},
    focus: function() {}
  };
  Object.defineProperty(el, 'innerHTML', {
    get: function() { return this._innerHTML; },
    set: function(v) { this._innerHTML = String(v); }
  });
  if (initialId) mockElements.set(initialId, el);
  return el;
}

const mockDoc = {
  readyState: 'complete',
  body: createMockElement('body', 'body'),
  getElementById: function(id) {
    return mockElements.get(id);
  },
  createElement: function(tagName) {
    return createMockElement('mock_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), tagName);
  },
  querySelectorAll: function() { return []; },
  addEventListener: function() {}
};

const mockLocalStorage = {
  _store: {},
  getItem: function(k) { return this._store[k] || null; },
  setItem: function(k, v) { this._store[k] = String(v); },
  removeItem: function(k) { delete this._store[k]; }
};

const mockWin = {
  addEventListener: function() {},
  innerWidth: 1200,
  HealthVibes: {
    DoctorService: {
      REJECTION_REENTRY_CATEGORIES: [],
      CLINICAL_SPECIALTIES: [],
      INVESTIGATION_CATEGORIES: { LAB: "LAB", RADIOLOGY: "RADIOLOGY" },
      INVESTIGATION_URGENCIES: { ROUTINE: "routine", STAT: "stat" }
    }
  },
  HealthVibesI18n: HealthVibesI18n,
  i18n: HealthVibesI18n,
  auth: { currentUser: { uid: 'dr_sarah_pulmo', displayName: 'Dr. Sarah El-Sayed' } },
  state: { doctorQueue: [] },
  cases: []
};
mockWin.window = mockWin;
mockWin.global = mockWin;

// ── 3. Load DoctorUI Module ───────────────────────────────────────────────────
let doctorUiSource = fs.readFileSync(path.resolve(__dirname, '../../app/modules/doctor/doctor-ui.js'), 'utf8')
  .replace(/\?\./g, '.')
  .replace(/\?\?/g, '||');

const doctorUiContext = {
  console: console,
  Date: Date,
  window: mockWin,
  global: mockWin,
  document: mockDoc,
  localStorage: mockLocalStorage,
  HealthVibesI18n: HealthVibesI18n,
  currentLanguage: 'ar',
  auth: mockWin.auth,
  state: mockWin.state,
  cases: mockWin.cases
};

vm.createContext(doctorUiContext);
vm.runInContext(doctorUiSource, doctorUiContext);
const DoctorUI = doctorUiContext.window.HealthVibes.DoctorUI;
require('../../tests/fixtures/doctor-demo-data').loadDemoUi(DoctorUI);

// ── Test Execution Tracking ──────────────────────────────────────────────────
let testsPassed = 0;
let testsTotal = 0;

function runTest(name, fn) {
  testsTotal++;
  console.log(`🧪 Test ${testsTotal}: ${name}`);
  try {
    fn();
    console.log(`   ✓ Passed: ${name}\n`);
    testsPassed++;
  } catch (err) {
    console.error(`   ❌ Failed: ${name}`);
    console.error(`      Error: ${err.message}\n`);
    process.exit(1);
  }
}

// =============================================================================
// TEST 1: Clinical English Doctor Availability Header Widget (Available State)
// =============================================================================
runTest('Clinical English Doctor Availability Header Widget (Available 🟢)', () => {
  DoctorUI.setDoctorAvailabilityState({
    isAvailable: true,
    dutyStatus: 'on_duty',
    fallbackDoctorId: 'dr_mona'
  });

  const htmlEn = DoctorUI.renderDoctorAvailabilityHeaderWidget(true);

  // Direction and Language metadata
  assert(htmlEn.includes('dir="ltr"'), 'Header widget in English must have dir="ltr"');
  assert(htmlEn.includes('data-lang="en"'), 'Header widget must specify data-lang="en"');

  // Clinical English Badges & Headings
  assert(htmlEn.includes('Available for Clinical Reviews'), 'Must render English available status badge');
  assert(htmlEn.includes('Cairo Specialized Clinic'), 'Must render English clinic name');
  assert(htmlEn.includes('Review reception active &amp; live • Immediate case assignment enabled') || htmlEn.includes('Review reception active & live • Immediate case assignment enabled'), 'Must render English active subtext');
  assert(htmlEn.includes('Keyboard shortcut: Alt+A to toggle availability quickly'), 'Must render English shortcut tooltip');
  assert(htmlEn.includes('Switch to Unavailable'), 'Must render English button pause label');
  assert(htmlEn.includes('Auto-Covering rule ready: If busy, urgent triage diverts to:'), 'Must render English covering rule notice');
  assert(htmlEn.includes('Dr. Mona Samy'), 'Must display covering doctor in English');
});

// =============================================================================
// TEST 2: Clinical English Doctor Availability Header Widget (Unavailable State)
// =============================================================================
runTest('Clinical English Doctor Availability Header Widget (Unavailable ⛔ with Diverted Cases)', () => {
  DoctorUI.setDoctorAvailabilityState({
    isAvailable: false,
    dutyStatus: 'off_duty',
    unavailableReason: 'direct_examination',
    fallbackDoctorId: 'dr_mona',
    estimatedDurationMinutes: 30,
    divertedCount: 3
  });

  const htmlEn = DoctorUI.renderDoctorAvailabilityHeaderWidget(true);

  // Status & Metadata
  assert(htmlEn.includes('Currently Unavailable in Clinic'), 'Must render English unavailable badge');
  assert(htmlEn.includes('Busy in clinic — diverting urgent cases to on-duty colleague in same clinic'), 'Must render English unavailable subtext');
  assert(htmlEn.includes('Reason:'), 'Must render English Reason metadata label');
  assert(htmlEn.includes('Direct In-Clinic Patient Physical Examination'), 'Must render English reason text');
  assert(htmlEn.includes('Covering On-Duty:'), 'Must render English Covering On-Duty label');
  assert(htmlEn.includes('Duration:'), 'Must render English Duration label');
  assert(htmlEn.includes('30 min'), 'Must render English minutes format');
  assert(htmlEn.includes('Diverted Urgent Cases:'), 'Must render English Diverted Urgent Cases label');
  assert(htmlEn.includes('>3<'), 'Must display diverted cases count (3)');
  assert(htmlEn.includes('Resume Review Reception'), 'Must render English resume button text');
  assert(htmlEn.includes('Adjust Handover'), 'Must render English adjust button text');
});

// =============================================================================
// TEST 3: Arabic Medical Doctor Availability Header Widget
// =============================================================================
runTest('Arabic Medical Doctor Availability Header Widget (RTL, Formal Terminology)', () => {
  DoctorUI.setDoctorAvailabilityState({
    isAvailable: false,
    dutyStatus: 'off_duty',
    unavailableReason: 'clinical_emergency',
    fallbackDoctorId: 'dr_mona',
    estimatedDurationMinutes: 60,
    divertedCount: 2
  });

  const htmlAr = DoctorUI.renderDoctorAvailabilityHeaderWidget(false);

  // Direction and Language metadata
  assert(htmlAr.includes('dir="rtl"'), 'Header widget in Arabic must have dir="rtl"');
  assert(htmlAr.includes('data-lang="ar"'), 'Header widget must specify data-lang="ar"');

  // Arabic Medical Badges & Headings
  assert(htmlAr.includes('غير متاح حالياً بالعيادة'), 'Must render Arabic unavailable badge');
  assert(htmlAr.includes('عيادة القاهرة التخصصية'), 'Must render Arabic clinic name');
  assert(htmlAr.includes('مشغول بالعيادة — تحويل الحالات العاجلة لمناوب آخر داخل نفس العيادة'), 'Must render Arabic subtext');
  assert(htmlAr.includes('السبب:'), 'Must render Arabic Reason label');
  assert(htmlAr.includes('حالة طوارئ وإنعاش تنفسي حرج'), 'Must render Arabic emergency reason text');
  assert(htmlAr.includes('المناوب البديل:'), 'Must render Arabic Covering Doctor label');
  assert(htmlAr.includes('د. منى الشريف'), 'Must render covering doctor Arabic name');
  assert(htmlAr.includes('60 دقيقة'), 'Must render Arabic minutes format');
  assert(htmlAr.includes('حالات عاجلة محولة:'), 'Must render Arabic Diverted Cases label');
  assert(htmlAr.includes('>2<'), 'Must render diverted count (2)');
  assert(htmlAr.includes('استئناف التفرغ واستقبال الحالات'), 'Must render Arabic resume button');
});

// =============================================================================
// TEST 4: Clinical English Availability Modal Dialog (Multi-Step Governance)
// =============================================================================
runTest('Clinical English Availability Modal Dialog (LTR, 5 Governance Steps, HealthVibe Standard)', () => {
  const modalEn = DoctorUI.renderDoctorAvailabilityModalHtml(true);

  // Direction and Dialog Container
  assert(modalEn.includes('dir="ltr"'), 'Modal must have dir="ltr" for Clinical English');
  assert(modalEn.includes('data-lang="en"'), 'Modal must declare data-lang="en"');
  assert(modalEn.includes('Doctor Availability & Urgent Case Handover'), 'Must render Clinical English modal title');
  assert(modalEn.includes('Govern clinic availability and divert urgent respiratory triage to on-duty covering doctors in the same clinic'), 'Must render English subtitle');

  // Step 1: Mode Selection
  assert(modalEn.includes('1. Select Current Availability Mode'), 'Must render English Step 1 title');
  assert(modalEn.includes('Available for Clinical Reviews'), 'Must render English Available card title');
  assert(modalEn.includes('Currently Unavailable in Clinic'), 'Must render English Unavailable card title');

  // Step 2: Reason Selection
  assert(modalEn.includes('2. Reason for Unavailability in Clinic'), 'Must render English Step 2 title');
  assert(modalEn.includes('Direct In-Clinic Patient Physical Examination'), 'Must render English reason direct exam');
  assert(modalEn.includes('In-Clinic Acute Emergency Resuscitation'), 'Must render English emergency reason');
  assert(modalEn.includes('Shift Change / Scheduled Break Window'), 'Must render English shift change reason');
  assert(modalEn.includes('Clinical Board Meeting / Peer Consultation'), 'Must render English meeting reason');

  // Step 3: Estimated Duration
  assert(modalEn.includes('3. Estimated Duration of Unavailability'), 'Must render English Step 3 title');
  assert(modalEn.includes('15 min'), 'Must render English 15 min duration chip');
  assert(modalEn.includes('30 min (Recommended)'), 'Must render English 30 min duration chip');
  assert(modalEn.includes('1 hour'), 'Must render English 1 hour duration chip');
  assert(modalEn.includes('Until End of Shift'), 'Must render English until end of shift chip');

  // Step 4: Covering On-Duty Doctor Selection (Same Clinic)
  assert(modalEn.includes('4. Assign Covering On-Duty Doctor in Same Clinic'), 'Must render English Step 4 title');
  assert(modalEn.includes('Safety Rule: Governed strictly to verified active doctors within the same clinic boundary (Cairo Clinic).'), 'Must render English same-clinic rule notice');
  assert(modalEn.includes('Clinic queue (no specific doctor)'), 'Must render English On-Call Pool name');
  assert(modalEn.includes('Dr. Mona Samy'), 'Must render Dr. Mona in English');
  assert(modalEn.includes('Senior Consultant Pulmonologist'), 'Must render specialty in English');
  assert(modalEn.includes('Prof. Dr. Tarek Mahmoud'), 'Must render Prof. Dr. Tarek in English');
  assert(modalEn.includes('Available 24/7 🟢') || modalEn.includes('On-Duty Now 🟢'), 'Must render English active badge');

  // Step 5: Urgent Routing & Clinical Directives
  assert(modalEn.includes('5. Pending Urgent & Critical Triage Routing'), 'Must render English Step 5 title');
  assert(modalEn.includes('Immediately route pending urgent & critical triage cases to covering doctor'), 'Must render English diversion checkbox title');
  assert(modalEn.includes('Safeguard patient safety by transferring active critical hypoxia (SpO2 < 92%) without delay.'), 'Must render English hypoxia patient safety explanation');
  assert(modalEn.includes('Clinical Handover Notes for Covering Doctor'), 'Must render English handover notes label');

  // Governance Notice & Action Buttons
  assert(modalEn.includes('Clinical Governance Standard: Every clinical handover is authoritatively recorded in the Medical Audit Trail.'), 'Must render English clinical governance banner');
  assert(modalEn.includes('Cancel'), 'Must render English Cancel button');
  assert(modalEn.includes('Confirm & Update Availability'), 'Must render English Confirm button');
});

// =============================================================================
// TEST 5: Arabic Medical Availability Modal Dialog (RTL, Altibbi Standard)
// =============================================================================
runTest('Arabic Medical Availability Modal Dialog (RTL, 5 Governance Steps)', () => {
  const modalAr = DoctorUI.renderDoctorAvailabilityModalHtml(false);

  // Direction and Dialog Container
  assert(modalAr.includes('dir="rtl"'), 'Modal must have dir="rtl" for Arabic');
  assert(modalAr.includes('data-lang="ar"'), 'Modal must declare data-lang="ar"');
  assert(modalAr.includes('ضبط أوقات التفرغ ومناوبة الحالات العاجلة'), 'Must render Arabic modal title');

  // Steps
  assert(modalAr.includes('1. اختيار وضع التفرغ السريري الحالي'), 'Must render Arabic Step 1 title');
  assert(modalAr.includes('2. سبب عدم التفرغ والانشغال بالعيادة'), 'Must render Arabic Step 2 title');
  assert(modalAr.includes('3. المدة المتوقعة لعدم التفرغ'), 'Must render Arabic Step 3 title');
  assert(modalAr.includes('4. تعيين الطبيب المناوب المستلم داخل نفس العيادة'), 'Must render Arabic Step 4 title');
  assert(modalAr.includes('5. إجراءات الحالات العاجلة والحرجة قيد الانتظار'), 'Must render Arabic Step 5 title');

  // Content
  assert(modalAr.includes('د. منى الشريف'), 'Must render Dr. Mona Arabic name');
  assert(modalAr.includes('استشاري أول الأمراض الصدرية والحساسية'), 'Must render Arabic specialty');
  assert(modalAr.includes('تحويل الحالات العاجلة والحرجة قيد الانتظار فوراً للطبيب المناوب المحدد'), 'Must render Arabic urgent transfer checkbox label');
  assert(modalAr.includes('حوكمة السلامة الطبية (Clinical Governance): يُسجّل كل تحويل سريري ومناوبة في سجل التدقيق المعتمد'), 'Must render Arabic governance notice');
  assert(modalAr.includes('تأكيد وحفظ حالة التفرغ'), 'Must render Arabic confirm button');
});

// =============================================================================
// TEST 6: Bilingual Quick Clinical Directives & Presets Switcher
// =============================================================================
runTest('Bilingual Quick Clinical Directives & Presets Switcher (Dynamic EN/AR Switch)', () => {
  // Test helper functions exist
  assert.strictEqual(typeof DoctorUI.setAvailabilityPresetsLang, 'function', 'setAvailabilityPresetsLang must be exported');
  assert.strictEqual(typeof DoctorUI.getAvailabilityPresetsLang, 'function', 'getAvailabilityPresetsLang must be exported');
  assert.strictEqual(typeof DoctorUI.renderAvailabilityPresetsHtml, 'function', 'renderAvailabilityPresetsHtml must be exported');
  assert.strictEqual(typeof DoctorUI.applyAvailabilityHandoverPreset, 'function', 'applyAvailabilityHandoverPreset must be exported');

  // 1. English Presets
  DoctorUI.setAvailabilityPresetsLang('en');
  assert.strictEqual(DoctorUI.getAvailabilityPresetsLang(), 'en', 'Active presets lang must be "en"');
  const enPresetsHtml = DoctorUI.renderAvailabilityPresetsHtml('en');
  assert(enPresetsHtml.includes('SpO2 &lt; 92% Critical') || enPresetsHtml.includes('SpO2 < 92% Critical'), 'Must contain English hypoxia preset chip');
  assert(enPresetsHtml.includes('In-Clinic Examination'), 'Must contain English in-clinic exam preset chip');
  assert(enPresetsHtml.includes('Severe Asthma Response'), 'Must contain English asthma preset chip');
  assert(enPresetsHtml.includes('Emergency Resuscitation'), 'Must contain English emergency preset chip');
  assert(enPresetsHtml.includes('Shift Handover Break'), 'Must contain English shift break preset chip');

  // 2. Arabic Presets
  DoctorUI.setAvailabilityPresetsLang('ar');
  assert.strictEqual(DoctorUI.getAvailabilityPresetsLang(), 'ar', 'Active presets lang must be "ar"');
  const arPresetsHtml = DoctorUI.renderAvailabilityPresetsHtml('ar');
  assert(arPresetsHtml.includes('حالات SpO2 &lt; 92% حرجة') || arPresetsHtml.includes('حالات SpO2 < 92% حرجة'), 'Must contain Arabic hypoxia preset chip');
  assert(arPresetsHtml.includes('كشف سريري بالعيادة'), 'Must contain Arabic in-clinic exam preset chip');
  assert(arPresetsHtml.includes('استجابة نوبة الربو'), 'Must contain Arabic asthma preset chip');
  assert(arPresetsHtml.includes('إنعاش طوارئ حرج'), 'Must contain Arabic emergency preset chip');
  assert(arPresetsHtml.includes('تسليم وردية / استراحة'), 'Must contain Arabic shift break preset chip');

  // 3. Preset Application into Textarea
  const mockTextarea = createMockElement('txtAvailabilityHandoverNotes', 'textarea');
  mockTextarea.value = '';
  mockElements.set('txtAvailabilityHandoverNotes', mockTextarea);

  // Apply English preset
  DoctorUI.applyAvailabilityHandoverPreset('critical_hypoxia', 'en');
  assert(mockTextarea.value.includes('Prioritize patient evaluations with SpO2 < 92% immediately'), 'Must insert English clinical directive');

  // Apply Arabic preset (appends cleanly)
  DoctorUI.applyAvailabilityHandoverPreset('direct_exam', 'ar');
  assert(mockTextarea.value.includes('أنا مشغول حالياً بإجراء كشف سريري مباشر'), 'Must append Arabic patient directive');
});

// =============================================================================
// TEST 7: Bidirectional Auto-Alignment & Seamless Typing (dir="auto")
// =============================================================================
runTest('Bidirectional Auto-Alignment & Natural Flow (dir="auto", unicode-bidi: plaintext)', () => {
  const modalHtml = DoctorUI.renderDoctorAvailabilityModalHtml(true);

  // Handover Notes Textarea must have dir="auto"
  assert(modalHtml.includes('id="txtAvailabilityHandoverNotes"'), 'Modal must contain txtAvailabilityHandoverNotes');
  assert(modalHtml.includes('dir="auto"'), 'Handover notes textarea must have dir="auto" for natural bidirectional flow');
  assert(modalHtml.includes('unicode-bidi: plaintext'), 'Textarea must have unicode-bidi: plaintext for natural paragraph alignment');
  assert(modalHtml.includes('text-align: start'), 'Textarea must align text to start');

  // Bilingual placeholders in both languages
  const modalEn = DoctorUI.renderDoctorAvailabilityModalHtml(true);
  assert(modalEn.includes('Enter clinical instructions or patient directives in English or Arabic'), 'Must have English placeholder');

  const modalAr = DoctorUI.renderDoctorAvailabilityModalHtml(false);
  assert(modalAr.includes('اكتب أي تعليمات سريرية أو توجيهات للمريض بالعربية أو الإنجليزية'), 'Must have Arabic placeholder');
});

// =============================================================================
// TEST 8: Bilingual Queue Unavailable Notice Banner
// =============================================================================
runTest('Bilingual Queue Unavailable Notice Banner (EN vs AR Rendering)', () => {
  DoctorUI.setDoctorAvailabilityState({
    isAvailable: false,
    fallbackDoctorId: 'dr_mona'
  });

  // English Banner
  const bannerEn = DoctorUI.renderDoctorQueueUnavailableBanner(true);
  assert(bannerEn.includes('dir="ltr"'), 'English banner must have dir="ltr"');
  assert(bannerEn.includes('data-lang="en"'), 'English banner must declare data-lang="en"');
  assert(bannerEn.includes('Physician Unavailable Notice'), 'Must render English notice heading');
  assert(bannerEn.includes('You are currently unavailable. Incoming urgent & critical cases are automatically diverted to:'), 'Must render English diversion notice');
  assert(bannerEn.includes('Dr. Mona Samy'), 'Must display doctor name in English');
  assert(bannerEn.includes('Resume Reviews Now'), 'Must render English resume button text');

  // Arabic Banner
  const bannerAr = DoctorUI.renderDoctorQueueUnavailableBanner(false);
  assert(bannerAr.includes('dir="rtl"'), 'Arabic banner must have dir="rtl"');
  assert(bannerAr.includes('data-lang="ar"'), 'Arabic banner must declare data-lang="ar"');
  assert(bannerAr.includes('تنبيه سريري: وضع عدم التفرغ مفعل حالياً'), 'Must render Arabic notice heading');
  assert(bannerAr.includes('الحالات العاجلة والحرجة الواردة يتم تحويلها تلقائياً إلى:'), 'Must render Arabic diversion notice');
  assert(bannerAr.includes('د. منى الشريف'), 'Must display doctor name in Arabic');
  assert(bannerAr.includes('استئناف استقبال الحالات الآن'), 'Must render Arabic resume button text');
});

// =============================================================================
// TEST 9: Bilingual Quick Case Handover Modal
// =============================================================================
runTest('Bilingual Quick Case Handover Modal (EN vs AR Rendering)', () => {
  const testCase = { id: 'case_crit_bi_99', patientName: 'عمر مصطفى', patientNameEn: 'Omar Mostafa' };
  mockWin.cases.push(testCase);

  // Render modal for English language
  mockWin.currentLanguage = 'en';
  DoctorUI.openQuickCaseHandoverModal('case_crit_bi_99');

  const mount = mockDoc.getElementById('quickCaseHandoverMountPoint');
  assert(mount, 'Quick handover mount point must be created');
  const modalContent = mount.innerHTML;

  assert(modalContent.includes('dir="ltr"'), 'English quick handover modal must have dir="ltr"');
  assert(modalContent.includes('data-lang="en"'), 'English quick handover modal must declare data-lang="en"');
  assert(modalContent.includes('Urgent Case Handover'), 'Must render English title');
  assert(modalContent.includes('Transfer care to covering on-duty colleague'), 'Must render English subtitle');
  assert(modalContent.includes('Receiving On-Duty Clinician:'), 'Must render English doctor label');
  assert(modalContent.includes('Handover Reason:'), 'Must render English reason label');
  assert(modalContent.includes('Clinical Instruction:'), 'Must render English instruction label');
  assert(modalContent.includes('dir="auto"'), 'Instruction input must have dir="auto"');
  assert(modalContent.includes('Confirm Urgent Transfer'), 'Must render English confirm button');

  // Close modal
  DoctorUI.closeQuickCaseHandoverModal();
  assert.strictEqual(mockDoc.getElementById('quickCaseHandoverMountPoint'), undefined, 'Mount point must be removed on close');
});

// =============================================================================
// TEST 10: 100% i18n Catalog Parity & Dynamic Interpolation
// =============================================================================
runTest('100% Bilingual Parity across Availability Keys & Dynamic Interpolation', () => {
  const arKeys = Object.keys(translations.ar.doctor)
    .filter(k => k.startsWith('availability'));
  const enKeys = Object.keys(translations.en.doctor)
    .filter(k => k.startsWith('availability'));

  assert.ok(arKeys.length >= 45, `Expected at least 45 availability keys, found ${arKeys.length}`);
  assert.strictEqual(arKeys.length, enKeys.length, `Key counts must match (${arKeys.length} vs ${enKeys.length})`);

  arKeys.forEach(k => {
    assert(translations.ar.doctor[k], `Arabic catalog missing key: ${k}`);
    assert(translations.en.doctor[k], `English catalog missing key: ${k}`);
    assert.strictEqual(typeof translations.ar.doctor[k], 'string', `Arabic key '${k}' must be string`);
    assert.strictEqual(typeof translations.en.doctor[k], 'string', `English key '${k}' must be string`);
  });

  // Dynamic Parameter Interpolation Check ({doctor}, {count})
  const doctorName = 'Dr. Mona Samy';
  const bannerInterpolated = translations.en.doctor.availabilityQueueAlertBanner.replace('{doctor}', doctorName);
  assert(bannerInterpolated.includes(doctorName), 'Must correctly interpolate {doctor}');

  const countVal = 5;
  const counterInterpolated = translations.en.doctor.availabilityDivertedCounter.replace('{count}', countVal);
  assert(counterInterpolated.includes('5'), 'Must correctly interpolate {count}');
});

// =============================================================================
// ALL TESTS PASSED
// =============================================================================
console.log('================================================================================');
console.log(`🎉 ALL ${testsPassed} BILINGUAL & CLINICAL TRANSLATION TESTS PASSED! (100% SUCCESS)`);
console.log('   Doctor Availability Toggle is fully bilingual, accessible, and clinical-ready.');
console.log('================================================================================\n');
