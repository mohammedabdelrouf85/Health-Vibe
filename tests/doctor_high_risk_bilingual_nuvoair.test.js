/**
 * HEALTH VIBE AI: NUVOAIR DOCTOR HIGH-RISK BILINGUAL & CLINICAL DIRECTIVES TEST SUITE
 * Benchmark: NuvoAir Medical Emergency & Triage Flow
 *
 * Verifies:
 * 1. 100% Arabic & English Bilingual Parity in app/i18n.js under doctor.highRisk
 * 2. Clinical English Emergency Alert Banner Rendering (LTR, Pulmonology Terminology)
 * 3. Arabic Emergency Alert Banner Rendering (RTL, Formal Medical Arabic)
 * 4. NuvoAir Emergency Triage Station Modal in Clinical English (LTR Hierarchy)
 * 5. NuvoAir Emergency Triage Station Modal in Medical Arabic (RTL Layout)
 * 6. Dynamic Bilingual Recommendations Presets Data Structure & Toggle (🇬🇧 vs 🇪🇬)
 * 7. 1-Tap Emergency Directives Preset Application & Multi-line Bullet Insertion
 * 8. Bidirectional Directives Input (dir="auto", unicode-bidi: plaintext) & Storage Persistence
 * 9. Standalone Recommendations Modal Rendering & DOM Lifecycle (Open, Focus, Dismiss)
 * 10. Verified Email Preview & Notification Preferences Modals Bilingual Rendering
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function runTests() {
  console.log('================================================================================');
  console.log('🚨 HEALTH VIBE AI: NUVOAIR HIGH-RISK BILINGUAL & CLINICAL DIRECTIVES TEST SUITE');
  console.log('   HealthVibe Benchmark | Clinical English & Medical Arabic Triage Experience');
  console.log('================================================================================\n');

  // Load files
  const doctorUiPath = path.resolve(__dirname, '../app/modules/doctor/doctor-ui.js');
  const i18nPath = path.resolve(__dirname, '../app/i18n.js');
  const doctorUiCode = fs.readFileSync(doctorUiPath, 'utf8').replace(/\?\./g, '.').replace(/\?\?/g, '||');
  const i18nCode = fs.readFileSync(i18nPath, 'utf8');

  // Setup DOM & Storage Mock
  const storageMap = {};
  const mockLocalStorage = {
    getItem: function(k) { return storageMap[k] || null; },
    setItem: function(k, v) { storageMap[k] = String(v); },
    removeItem: function(k) { delete storageMap[k]; },
    clear: function() { Object.keys(storageMap).forEach(k => delete storageMap[k]); }
  };

  const elementsMap = {};
  function createMockElement(id, tag) {
    if (!tag) tag = 'div';
    return {
      id: id,
      tagName: tag.toUpperCase(),
      innerHTML: '',
      textContent: '',
      value: '',
      checked: false,
      style: {},
      classList: {
        _classes: new Set(),
        add: function(c) { this._classes.add(c); },
        remove: function(c) { this._classes.delete(c); },
        contains: function(c) { return this._classes.has(c); },
        toggle: function(c, force) {
          if (force !== undefined) {
            if (force) this._classes.add(c);
            else this._classes.delete(c);
          } else {
            if (this._classes.has(c)) this._classes.delete(c);
            else this._classes.add(c);
          }
        }
      },
      remove: function() {
        delete elementsMap[this.id];
      },
      focus: function() {
        mockDocument.activeElement = this;
      }
    };
  }

  const mockDocument = {
    getElementById: function(id) {
      return elementsMap[id] || null;
    },
    createElement: function(tag) {
      const el = createMockElement('el_' + Math.random().toString(36).substring(2), tag);
      elementsMap[el.id] = el;
      return el;
    },
    querySelectorAll: function(sel) {
      const results = [];
      Object.keys(elementsMap).forEach(id => {
        const el = elementsMap[id];
        if (sel.startsWith('.') && el.classList && el.classList.contains(sel.substring(1))) {
          results.push(el);
        }
      });
      return results;
    },
    body: {
      appendChild: function(node) {
        if (node && node.id) elementsMap[node.id] = node;
      }
    },
    addEventListener: function() {},
    activeElement: null
  };

  const mockWin = {
    localStorage: mockLocalStorage,
    document: mockDocument,
    console: console,
    currentLanguage: 'ar',
    showToast: function(msg) {},
    setDoctorWorkspaceMode: function(m) {},
    addEventListener: function() {},
    HealthVibes: {
      DoctorService: {
        REJECTION_REENTRY_CATEGORIES: [],
        CLINICAL_SPECIALTIES: [],
        INVESTIGATION_CATEGORIES: {},
        INVESTIGATION_URGENCIES: {}
      }
    },
    AudioContext: function() {
      return {
        currentTime: 0,
        destination: {},
        createOscillator: function() {
          return {
            type: 'sine',
            frequency: { setValueAtTime: function() {}, exponentialRampToValueAtTime: function() {} },
            connect: function() {},
            start: function() {},
            stop: function() {}
          };
        },
        createGain: function() {
          return {
            gain: { setValueAtTime: function() {}, exponentialRampToValueAtTime: function() {} },
            connect: function() {}
          };
        }
      };
    }
  };

  const context = vm.createContext(mockWin);
  vm.runInContext(doctorUiCode, context);
  const DoctorUI = mockWin.HealthVibes.DoctorUI;
require('./fixtures/doctor-demo-data').loadDemoUi(DoctorUI);
  assert(DoctorUI, 'DoctorUI must be exported');

  // Load i18n
  const i18nContext = { window: {} };
  vm.createContext(i18nContext);
  vm.runInContext(i18nCode, i18nContext);
  const i18n = i18nContext.window.i18n;
  assert(i18n, 'i18n module must load correctly');

  // ---------------------------------------------------------------------------
  // Test 1: 100% Arabic & English Parity in app/i18n.js
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 1: 100% Bilingual Parity in app/i18n.js under doctor.highRisk');
  {
    const requiredKeys = [
      'doctor.highRisk.alertTitle',
      'doctor.highRisk.alertSubtitle',
      'doctor.highRisk.emergencyStation',
      'doctor.highRisk.actionReview',
      'doctor.highRisk.actionAcknowledge',
      'doctor.highRisk.actionDismiss',
      'doctor.highRisk.protocolO2',
      'doctor.highRisk.protocolNebulizer',
      'doctor.highRisk.protocolIcu',
      'doctor.highRisk.protocolExam',
      'doctor.highRisk.emailDispatched',
      'doctor.highRisk.viewEmail',
      'doctor.highRisk.alertSettings',
      'doctor.highRisk.quietModeOn',
      'doctor.highRisk.quietModeOff',
      'doctor.highRisk.criticalHypoxemia',
      'doctor.highRisk.redFlagHeader',
      'doctor.highRisk.navBadge',
      'doctor.highRisk.recommsTitle',
      'doctor.highRisk.recommsSubtitle',
      'doctor.highRisk.recommsPlaceholder',
      'doctor.highRisk.recommsHint',
      'doctor.highRisk.quickPresetsHeader',
      'doctor.highRisk.presetHypoxiaO2',
      'doctor.highRisk.presetNebulizer',
      'doctor.highRisk.presetIcuTransfer',
      'doctor.highRisk.presetPostCrisis',
      'doctor.highRisk.saveRecomms',
      'doctor.highRisk.recommsSaved',
      'doctor.highRisk.langAr',
      'doctor.highRisk.langEn',
      'doctor.highRisk.emergencyDirectives',
      'doctor.highRisk.openRecommsModal'
    ];

    requiredKeys.forEach(k => {
      const arVal = i18n.t(k, null, '', 'ar');
      const enVal = i18n.t(k, null, '', 'en');
      assert(arVal && arVal !== k, `Missing or unconfigured Arabic translation for: ${k}`);
      assert(enVal && enVal !== k, `Missing or unconfigured English translation for: ${k}`);
      assert(arVal.length > 0, `Empty Arabic translation for: ${k}`);
      assert(enVal.length > 0, `Empty English translation for: ${k}`);
    });

    console.log(`   ✓ Passed: 100% Bilingual Parity across all ${requiredKeys.length} HealthVibe high-risk keys`);
  }

  // ---------------------------------------------------------------------------
  // Test 2: Clinical English Emergency Alert Banner Rendering
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 2: Clinical English Emergency Alert Banner Rendering (LTR, Pulmonology Terminology)');
  {
    const bannerEn = DoctorUI.renderDoctorHighRiskAlertBanner(true);
    assert(bannerEn.includes('dir="ltr"'), 'English banner must specify dir="ltr"');
    assert(bannerEn.includes('Immediate Clinical Alert: High-Risk Red Case'), 'English banner must render English title');
    assert(bannerEn.includes('HealthVibe Triage'), 'English banner must display HealthVibe tag');
    assert(bannerEn.includes('Ahmed Mahmoud Kamal'), 'English banner must use English patient name');
    assert(bannerEn.includes('Severe Acute Asthma Exacerbation'), 'English banner must render English condition');
    assert(bannerEn.includes('Cleopatra Hospital - Heliopolis'), 'English banner must render English facility');
    assert(bannerEn.includes('Urgent Clinical Review'), 'English banner review action must be in English');
    assert(bannerEn.includes('SpO2'), 'English banner must use SpO2 vital label');

    console.log('   ✓ Passed: Clinical English Emergency Alert Banner Rendering');
  }

  // ---------------------------------------------------------------------------
  // Test 3: Arabic Emergency Alert Banner Rendering
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 3: Arabic Emergency Alert Banner Rendering (RTL, Formal Medical Arabic)');
  {
    const bannerAr = DoctorUI.renderDoctorHighRiskAlertBanner(false);
    assert(bannerAr.includes('dir="rtl"'), 'Arabic banner must specify dir="rtl"');
    assert(bannerAr.includes('تنبيه سريري فوري: وصول حالة حمراء حرجة'), 'Arabic banner must render Arabic title');
    assert(bannerAr.includes('أحمد محمود كمال'), 'Arabic banner must use Arabic patient name');
    assert(bannerAr.includes('نوبة ربو شعبي حادة مفرطة الشدة'), 'Arabic banner must render Arabic condition');
    assert(bannerAr.includes('مستشفى كليوباترا - مصر الجديدة'), 'Arabic banner must render Arabic facility');
    assert(bannerAr.includes('فحص وتدخل سريري عاجل'), 'Arabic banner review action must be in Arabic');
    assert(bannerAr.includes('الأكسجين'), 'Arabic banner must use Arabic vital label');

    console.log('   ✓ Passed: Arabic Emergency Alert Banner Rendering');
  }

  // ---------------------------------------------------------------------------
  // Test 4: NuvoAir Emergency Triage Station Modal in Clinical English
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 4: HealthVibe Emergency Triage Station Modal in Clinical English (LTR Hierarchy)');
  {
    const modalEn = DoctorUI.renderHighRiskEmergencyModalHtml('alert_hr_201', true);
    assert(modalEn.includes('dir="ltr"'), 'Modal must specify dir="ltr" for English');
    assert(modalEn.includes('HealthVibe Emergency Clinical Triage Station'), 'Modal must render English triage header');
    assert(modalEn.includes('🔴 Level 1 Emergent'), 'Modal must render Level 1 Emergent badge');
    assert(modalEn.includes('Critical Hypoxemia'), 'Modal must render Critical Hypoxemia warning');
    assert(modalEn.includes('Clinical Red Flag Indicators:'), 'Modal must render English Red Flags header');
    assert(modalEn.includes('Oxygen saturation 84% on ambient air'), 'Modal must render English red flags list item');
    assert(modalEn.includes('High-Flow O2 Protocol'), 'Modal must render High-Flow O2 Protocol button');
    assert(modalEn.includes('Nebulizer & IV Steroids'), 'Modal must render Nebulizer button');
    assert(modalEn.includes('Escalate to ICU / RRT'), 'Modal must render Escalate to ICU button');
    assert(modalEn.includes('Immediate Doctor Examination'), 'Modal must render Examination button');

    console.log('   ✓ Passed: HealthVibe Emergency Triage Station Modal in Clinical English');
  }

  // ---------------------------------------------------------------------------
  // Test 5: NuvoAir Emergency Triage Station Modal in Medical Arabic
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 5: HealthVibe Emergency Triage Station Modal in Medical Arabic (RTL Layout)');
  {
    const modalAr = DoctorUI.renderHighRiskEmergencyModalHtml('alert_hr_201', false);
    assert(modalAr.includes('dir="rtl"'), 'Modal must specify dir="rtl" for Arabic');
    assert(modalAr.includes('غرفة الفرز السريري الطارئ للحالات الحمراء (HealthVibe)'), 'Modal must render Arabic triage header');
    assert(modalAr.includes('🔴 المستوى 1 طوارئ'), 'Modal must render Arabic Level 1 badge');
    assert(modalAr.includes('نقص أكسجة حاد'), 'Modal must render Arabic hypoxemia warning');
    assert(modalAr.includes('علامات الخطورة السريرية (Red Flags):'), 'Modal must render Arabic Red Flags header');
    assert(modalAr.includes('تشبع الأكسجين 84% على هواء الغرفة'), 'Modal must render Arabic red flag list item');
    assert(modalAr.includes('بروتوكول أكسجين عالي التدفق'), 'Modal must render Arabic O2 Protocol button');
    assert(modalAr.includes('موسعات وجلسات كورتيزون'), 'Modal must render Arabic Nebulizer button');
    assert(modalAr.includes('تصعيد للعناية المركزة / RRT'), 'Modal must render Arabic ICU escalation button');

    console.log('   ✓ Passed: HealthVibe Emergency Triage Station Modal in Medical Arabic');
  }

  // ---------------------------------------------------------------------------
  // Test 6: Dynamic Bilingual Recommendations Presets Data Structure & Toggle
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 6: Dynamic Bilingual Recommendations Presets Data Structure & Toggle (🇬🇧 vs 🇪🇬)');
  {
    const presets = DoctorUI.HIGH_RISK_EMERGENCY_RECOMMENDATIONS_PRESETS;
    assert(presets, 'Presets map must exist');
    assert(Array.isArray(presets.en) && presets.en.length >= 4, 'English presets must have at least 4 items');
    assert(Array.isArray(presets.ar) && presets.ar.length >= 4, 'Arabic presets must have at least 4 items');

    // Check language setter & getter
    DoctorUI.setHighRiskRecommsLang('en');
    assert.strictEqual(DoctorUI.getHighRiskRecommsLang(), 'en');
    DoctorUI.setHighRiskRecommsLang('ar');
    assert.strictEqual(DoctorUI.getHighRiskRecommsLang(), 'ar');

    // Setup mock DOM for toggle
    const emPresetsContainer = createMockElement('highRiskEmergencyModalPresetsContainer');
    elementsMap['highRiskEmergencyModalPresetsContainer'] = emPresetsContainer;

    DoctorUI.toggleHighRiskRecommsPresetsLang('en');
    assert.strictEqual(DoctorUI.getHighRiskRecommsLang(), 'en');
    assert(emPresetsContainer.innerHTML.includes('Venturi O2 Titration'), 'Presets container must update with English chips');

    DoctorUI.toggleHighRiskRecommsPresetsLang('ar');
    assert.strictEqual(DoctorUI.getHighRiskRecommsLang(), 'ar');
    assert(emPresetsContainer.innerHTML.includes('معايرة قناع فنتوري'), 'Presets container must update with Arabic chips');

    console.log('   ✓ Passed: Dynamic Bilingual Recommendations Presets Data Structure & Toggle');
  }

  // ---------------------------------------------------------------------------
  // Test 7: 1-Tap Emergency Directives Preset Application
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 7: 1-Tap Emergency Directives Preset Application & Multi-line Bullet Insertion');
  {
    const txtArea = createMockElement('txtHighRiskEmergencyDirectives', 'textarea');
    txtArea.value = '';
    elementsMap['txtHighRiskEmergencyDirectives'] = txtArea;

    // Apply first preset
    const preset1 = 'Titrate high-flow oxygen via Venturi mask (40-60%) to maintain SpO2 93-95%.';
    DoctorUI.applyHighRiskRecommsPreset(preset1, 'txtHighRiskEmergencyDirectives');
    assert.strictEqual(txtArea.value, '• ' + preset1, 'First preset should be prefixed with bullet point');

    // Apply second preset
    const preset2 = 'Administer Salbutamol 5mg + Ipratropium 500mcg q20m x 3 doses.';
    DoctorUI.applyHighRiskRecommsPreset(preset2, 'txtHighRiskEmergencyDirectives');
    assert(txtArea.value.includes('• ' + preset1));
    assert(txtArea.value.includes('\n• ' + preset2));

    // Apply Arabic preset
    const presetAr = 'تحويل فوري لقسم رعاية الصدر المركزة (ICU).';
    DoctorUI.applyHighRiskRecommsPreset(presetAr, 'txtHighRiskEmergencyDirectives');
    assert(txtArea.value.includes('\n• ' + presetAr));

    console.log('   ✓ Passed: 1-Tap Emergency Directives Preset Application & Multi-line Bullet Insertion');
  }

  // ---------------------------------------------------------------------------
  // Test 8: Bidirectional Directives Input & Storage Persistence
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 8: Bidirectional Directives Input (dir="auto", unicode-bidi: plaintext) & Storage Persistence');
  {
    const modalHtml = DoctorUI.renderHighRiskEmergencyModalHtml('alert_hr_201', true);
    assert(modalHtml.includes('dir="auto"'), 'Emergency directives textarea must declare dir="auto"');
    assert(modalHtml.includes('unicode-bidi: plaintext'), 'Emergency directives textarea must declare unicode-bidi: plaintext');

    // Verify saving recommendation updates alert
    const customDirectives = 'Patient stabilized on 4L O2 nasal cannula. Prepare for ABG in 30 minutes.';
    const updatedAlert = DoctorUI.saveHighRiskRecommendations('alert_hr_201', customDirectives);
    assert(updatedAlert, 'saveHighRiskRecommendations must return updated alert');
    assert.strictEqual(updatedAlert.recommendations, customDirectives);
    assert(updatedAlert.recommendationsUpdatedAt, 'Timestamp must be recorded');

    // Verify persistence in storage
    const storedAlerts = DoctorUI.getHighRiskAlerts();
    const foundAlert = storedAlerts.find(a => a.id === 'alert_hr_201');
    assert(foundAlert, 'Alert must be saved to storage');
    assert.strictEqual(foundAlert.recommendations, customDirectives);

    console.log('   ✓ Passed: Bidirectional Directives Input & Storage Persistence');
  }

  // ---------------------------------------------------------------------------
  // Test 9: Standalone Recommendations Modal Rendering & DOM Lifecycle
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 9: Standalone Recommendations Modal Rendering & DOM Lifecycle (Open, Focus, Dismiss)');
  {
    const recommsModalEn = DoctorUI.renderHighRiskRecommendationsModalHtml('alert_hr_201', true);
    assert(recommsModalEn.includes('dir="ltr"'));
    assert(recommsModalEn.includes('Clinical Directives & Patient Recommendations'));
    assert(recommsModalEn.includes('id="txtHighRiskDirectivesModal"'));

    const recommsModalAr = DoctorUI.renderHighRiskRecommendationsModalHtml('alert_hr_201', false);
    assert(recommsModalAr.includes('dir="rtl"'));
    assert(recommsModalAr.includes('التوجيهات السريرية وتوصيات المريض الطارئة'));

    // Open modal into DOM
    DoctorUI.openHighRiskRecommendationsModal('alert_hr_201', true);
    assert(elementsMap['doctorHighRiskRecommsModalContainer'] !== undefined, 'Container must be appended to DOM');

    // Close modal
    DoctorUI.closeHighRiskRecommendationsModal();
    assert(elementsMap['doctorHighRiskRecommsModalContainer'] === undefined, 'Container must be removed on close');

    console.log('   ✓ Passed: Standalone Recommendations Modal Rendering & DOM Lifecycle');
  }

  // ---------------------------------------------------------------------------
  // Test 10: Verified Email Preview & Notification Preferences Modals Bilingual Rendering
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 10: Verified Email Preview & Notification Preferences Modals Bilingual Rendering');
  {
    // English Email Preview
    const emailEn = DoctorUI.renderHighRiskEmailPreviewModalHtml('alert_hr_201', true);
    assert(emailEn.includes('dir="ltr"'), 'Email preview English must have dir="ltr"');
    assert(emailEn.includes('Alert E-mail Preview (not sent)'));
    assert(emailEn.includes('Dear Doctor,'));
    assert(emailEn.includes('Access Patient Emergency Dossier in Doctor Workspace'));

    // Arabic Email Preview
    const emailAr = DoctorUI.renderHighRiskEmailPreviewModalHtml('alert_hr_201', false);
    assert(emailAr.includes('dir="rtl"'), 'Email preview Arabic must have dir="rtl"');
    assert(emailAr.includes('معاينة نص التنبيه (لم يُرسل)'));
    assert(emailAr.includes('سعادة الطبيب الاستشاري المحترم،'));
    assert(emailAr.includes('فتح ملف الحالة الطارئة في لوحة الطبيب'));

    // English Notification Prefs
    const prefsEn = DoctorUI.renderHighRiskNotificationPrefsModalHtml(true);
    assert(prefsEn.includes('dir="ltr"'));
    assert(prefsEn.includes('Critical Alert Notification Preferences'));
    assert(prefsEn.includes('Instant Email Alerts'));
    assert(prefsEn.includes('Acoustic Clinical Chime'));

    // Arabic Notification Prefs
    const prefsAr = DoctorUI.renderHighRiskNotificationPrefsModalHtml(false);
    assert(prefsAr.includes('dir="rtl"'));
    assert(prefsAr.includes('إعدادات وتفضيلات التنبيهات الحرجة'));
    assert(prefsAr.includes('تنبيهات البريد الإلكتروني الفورية'));
    assert(prefsAr.includes('نغمة التنبيه الصوتي السريري'));

    console.log('   ✓ Passed: Verified Email Preview & Notification Preferences Modals Bilingual Rendering');
  }

  console.log('\n================================================================================');
  console.log('🎉 ALL 10/10 NUVOAIR HIGH-RISK BILINGUAL TESTS PASSED! (100% SUCCESS)');
  console.log('   Clinical English (LTR) and Medical Arabic (RTL) workflows fully certified.');
  console.log('================================================================================\n');
}

runTests();
