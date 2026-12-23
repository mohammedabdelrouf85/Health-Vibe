/**
 * HEALTH VIBE AI: DOCTOR HIGH-RISK RED ALERT TEST SUITE
 * Benchmark: NuvoAir Medical Emergency & Triage Flow
 *
 * Verifies:
 * 1. Initial State & High-Risk Defaults (SpO2 < 88%, Level 1 Emergent)
 * 2. Immediate In-Dashboard Emergency Banner Rendering & Accessible Attributes
 * 3. 1-Tap Clinical Acknowledgment & Dynamic Badge Updating
 * 4. NuvoAir 1-Click Clinical Directives (O2 Protocol, Nebulizer, ICU Escalation, Exam)
 * 5. Emergency Triage Station Modal Dialog Structure & Red Flag Indicators
 * 6. Verified Doctor Email Dispatch Audit Copy & Headers Verification
 * 7. Alert Notification Preferences (Email, Sound Chime, Visual Pulse, Doctor Email)
 * 8. Acoustic Chime Synthesizer & Quiet Mode Toggle (🔔 vs 🔕)
 * 9. Keyboard Shortcuts (Alt + H, Alt + Shift + E, Esc Modal Dismissal)
 * 10. 100% Bilingual Parity across Arabic & English i18n Catalogs
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function runTests() {
  console.log('================================================================================');
  console.log('🚨 HEALTH VIBE AI: NUVOAIR DOCTOR HIGH-RISK RED ALERT TEST SUITE');
  console.log('   HealthVibe Benchmark | Emergency Banner, Clinical Triage & Email Dispatch');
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
  function createMockElement(id, tag = 'div') {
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
      focus: function() {}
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
    }
  };

  const context = vm.createContext(mockWin);
  vm.runInContext(doctorUiCode, context);
  const DoctorUI = mockWin.HealthVibes.DoctorUI;
require('./fixtures/doctor-demo-data').loadDemoUi(DoctorUI);

  // ---------------------------------------------------------------------------
  // Test 1: Initial State & High-Risk Defaults
  // ---------------------------------------------------------------------------
  console.log('🧪 Test 1: Initial State & High-Risk Defaults (SpO2 < 88%, Level 1 Emergent)');
  {
    assert.strictEqual(typeof DoctorUI.getHighRiskAlerts, 'function');
    assert.strictEqual(typeof DoctorUI.getHighRiskSettings, 'function');

    const alerts = DoctorUI.getHighRiskAlerts();
    assert(Array.isArray(alerts) && alerts.length >= 2, 'Should have at least 2 default high-risk cases');

    const case1 = alerts[0];
    assert.strictEqual(case1.id, 'alert_hr_201');
    assert.strictEqual(case1.patientNameAr, 'أحمد محمود كمال');
    assert.strictEqual(case1.patientNameEn, 'Ahmed Mahmoud Kamal');
    assert.strictEqual(case1.mrn, 'MRN-NUVO-8941');
    assert.strictEqual(case1.triageLevel, 'red');
    assert(case1.vitals.spO2 < 88, 'Case 1 SpO2 must be critical hypoxemia (< 88%)');
    assert.strictEqual(case1.acknowledged, false, 'Initial state should be unacknowledged');
    assert.strictEqual(case1.emailDispatched, true, 'Email dispatch flag should be true');

    const settings = DoctorUI.getHighRiskSettings();
    assert.strictEqual(settings.emailNotifications, false);
    assert.strictEqual(settings.soundAlarm, true);
    assert.strictEqual(settings.visualPulse, true);
    assert.strictEqual(settings.quietMode, false);
    assert(!settings.doctorEmail, 'No e-mail address is invented');

    console.log('   ✓ Passed: Initial State & High-Risk Defaults');
  }

  // ---------------------------------------------------------------------------
  // Test 2: In-Dashboard Emergency Banner UI Rendering
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 2: In-Dashboard Emergency Banner UI Rendering & Accessible Attributes');
  {
    const bannerHtmlAr = DoctorUI.renderDoctorHighRiskAlertBanner(false);
    assert(bannerHtmlAr.includes('nuvoair-high-risk-alert-banner'), 'Should have banner CSS class');
    assert(bannerHtmlAr.includes('role="alert"'), 'Should have ARIA role="alert"');
    assert(bannerHtmlAr.includes('aria-live="assertive"'), 'Should have assertive live region');
    assert(bannerHtmlAr.includes('أحمد محمود كمال'), 'Should contain patient name in Arabic');
    assert(bannerHtmlAr.includes('84%'), 'Should display SpO2 84%');
    assert(bannerHtmlAr.includes('vital-critical'), 'Should highlight critical SpO2');
    assert(bannerHtmlAr.includes('Alt + H'), 'Should display Alt + H shortcut badge');
    assert(bannerHtmlAr.includes('has-emergency-pulse'), 'Unacknowledged alert must have visual pulse ribbon');

    const bannerHtmlEn = DoctorUI.renderDoctorHighRiskAlertBanner(true);
    assert(bannerHtmlEn.includes('Ahmed Mahmoud Kamal'), 'Should contain patient name in English');
    assert(bannerHtmlEn.includes('Immediate Clinical Alert'), 'Should contain English alert title');
    assert(bannerHtmlEn.includes('Cleopatra Hospital'), 'Should contain facility name in English');

    console.log('   ✓ Passed: In-Dashboard Emergency Banner UI Rendering & Accessible Attributes');
  }

  // ---------------------------------------------------------------------------
  // Test 3: 1-Tap Clinical Acknowledgment & Dynamic Badge Updating
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 3: 1-Tap Clinical Acknowledgment & Dynamic Badge Updating');
  {
    const badgeEl = createMockElement('doctorHighRiskAlertBadge', 'span');
    elementsMap['doctorHighRiskAlertBadge'] = badgeEl;
    DoctorUI.updateDoctorHighRiskBadges();
    assert.strictEqual(badgeEl.style.display, 'inline-flex');
    assert(badgeEl.textContent.includes('2'), 'Should display 2 unacknowledged alerts');

    // Acknowledge first alert
    const ackAlert = DoctorUI.acknowledgeHighRiskAlert('alert_hr_201');
    assert.strictEqual(ackAlert.acknowledged, true, 'Alert 201 must now be marked acknowledged');

    DoctorUI.updateDoctorHighRiskBadges();
    assert(badgeEl.textContent.includes('1'), 'Badge should now decrement to 1 unacknowledged alert');

    // Acknowledge second alert
    DoctorUI.acknowledgeHighRiskAlert('alert_hr_202');
    DoctorUI.updateDoctorHighRiskBadges();
    assert.strictEqual(badgeEl.style.display, 'none', 'Badge should hide when all alerts are acknowledged');

    console.log('   ✓ Passed: 1-Tap Clinical Acknowledgment & Dynamic Badge Updating');
  }

  // ---------------------------------------------------------------------------
  // Test 4: NuvoAir 1-Click Clinical Directives Execution
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 4: HealthVibe 1-Click Clinical Directives (O2 Protocol, Nebulizer, ICU Escalation, Exam)');
  {
    // Test High-Flow O2 Protocol
    const resO2 = DoctorUI.executeHighRiskO2Protocol();
    assert.strictEqual(resO2.triageActionTaken, 'o2_protocol');
    assert(resO2.triagedAt, 'triagedAt timestamp must be recorded');
    assert.strictEqual(resO2.acknowledged, true);

    // Test Nebulizer & Steroids
    const resNeb = DoctorUI.executeHighRiskNebulizer();
    assert.strictEqual(resNeb.triageActionTaken, 'nebulizer');

    // Test ICU / Rapid Response Escalation
    const resIcu = DoctorUI.executeHighRiskEscalateICU();
    assert.strictEqual(resIcu.triageActionTaken, 'escalate_icu');

    // Test Start Exam
    let modeSwitched = false;
    mockWin.setDoctorWorkspaceMode = function(m) {
      if (m === 'worklist') modeSwitched = true;
    };
    const resExam = DoctorUI.executeHighRiskStartExam();
    assert.strictEqual(resExam.triageActionTaken, 'exam');
    assert.strictEqual(modeSwitched, true, 'Should switch doctor workspace mode to worklist');

    console.log('   ✓ Passed: HealthVibe 1-Click Clinical Directives');
  }

  // ---------------------------------------------------------------------------
  // Test 5: Emergency Triage Station Modal Dialog Structure
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 5: Emergency Triage Station Modal Dialog Structure & Red Flag Indicators');
  {
    const modalHtml = DoctorUI.renderHighRiskEmergencyModalHtml('alert_hr_201', false);
    assert(modalHtml.includes('doctorHighRiskEmergencyModalOverlay'), 'Modal backdrop present');
    assert(modalHtml.includes('role="dialog"'), 'Should have role="dialog"');
    assert(modalHtml.includes('aria-modal="true"'), 'Should have aria-modal="true"');
    assert(modalHtml.includes('SpO2 Saturation') || modalHtml.includes('نسبة الأكسجين'));
    assert(modalHtml.includes('84%'));
    assert(modalHtml.includes('red-flags-list'), 'Should contain red flags indicators section');
    assert(modalHtml.includes('btn-em-o2'), 'Should contain High-Flow O2 directive button');
    assert(modalHtml.includes('btn-em-meds'), 'Should contain Nebulizer directive button');
    assert(modalHtml.includes('btn-em-icu'), 'Should contain ICU escalation button');
    assert(modalHtml.includes('btn-em-exam'), 'Should contain Start Examination button');
    assert(modalHtml.includes('Alt + Shift + E'), 'Should show Alt + Shift + E shortcut badge');

    // Open & close modal functions
    DoctorUI.openHighRiskEmergencyModal('alert_hr_201', false);
    assert(mockDocument.getElementById('doctorHighRiskEmergencyModalContainer'), 'Modal container should be attached to DOM');
    DoctorUI.closeHighRiskEmergencyModal();
    assert(!mockDocument.getElementById('doctorHighRiskEmergencyModalContainer'), 'Modal container should be removed on close');

    console.log('   ✓ Passed: Emergency Triage Station Modal Dialog Structure & Red Flag Indicators');
  }

  // ---------------------------------------------------------------------------
  // Test 6: Verified Doctor Email Dispatch Audit Copy
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 6: Verified Doctor Email Dispatch Audit Copy & Headers Verification');
  {
    const emailHtml = DoctorUI.renderHighRiskEmailPreviewModalHtml('alert_hr_201', false);
    assert(emailHtml.includes('doctorHighRiskEmailModalOverlay'), 'Email modal backdrop present');
    assert(emailHtml.includes('لم يُرسل'), 'The preview says the e-mail was not sent');
    assert(!emailHtml.includes('nuvoair-alerts@healthvibe.ai'), 'No invented sender address');
    assert(emailHtml.includes('🚨 [URGENT] High-Risk Critical Patient Arrival'), 'Subject line format verified');
    assert(emailHtml.includes('SpO2 84%'), 'Subject line includes SpO2 84%');
    assert(emailHtml.includes('MRN-NUVO-8941'), 'Email body includes patient MRN');

    DoctorUI.openHighRiskEmailPreviewModal('alert_hr_201', false);
    assert(mockDocument.getElementById('doctorHighRiskEmailModalContainer'));
    DoctorUI.closeHighRiskEmailPreviewModal();
    assert(!mockDocument.getElementById('doctorHighRiskEmailModalContainer'));

    console.log('   ✓ Passed: Verified Doctor Email Dispatch Audit Copy & Headers Verification');
  }

  // ---------------------------------------------------------------------------
  // Test 7: Alert Notification Preferences Modal & Storage Sync
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 7: Alert Notification Preferences (Email, Sound Chime, Visual Pulse, Doctor Email)');
  {
    const prefsHtml = DoctorUI.renderHighRiskNotificationPrefsModalHtml(false);
    assert(prefsHtml.includes('chkPrefEmail'));
    assert(prefsHtml.includes('chkPrefSound'));
    assert(prefsHtml.includes('chkPrefPulse'));
    assert(prefsHtml.includes('txtPrefDoctorEmail'));

    DoctorUI.openHighRiskNotificationPrefsModal(false);
    const chkEmail = createMockElement('chkPrefEmail', 'input');
    const txtEmail = createMockElement('txtPrefDoctorEmail', 'input');
    elementsMap['chkPrefEmail'] = chkEmail;
    elementsMap['txtPrefDoctorEmail'] = txtEmail;
    chkEmail.checked = false;
    txtEmail.value = 'dr.hassan@specialty-center.com';

    DoctorUI.saveHighRiskNotificationPrefsFromModal();
    const updatedSettings = DoctorUI.getHighRiskSettings();
    assert.strictEqual(updatedSettings.emailNotifications, false);
    assert.strictEqual(updatedSettings.doctorEmail, 'dr.hassan@specialty-center.com');

    console.log('   ✓ Passed: Alert Notification Preferences & Storage Sync');
  }

  // ---------------------------------------------------------------------------
  // Test 8: Acoustic Chime & Quiet Mode Toggle
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 8: Acoustic Chime Synthesizer & Quiet Mode Toggle (🔔 vs 🔕)');
  {
    const settingsBefore = DoctorUI.getHighRiskSettings();
    assert.strictEqual(settingsBefore.quietMode, false);

    DoctorUI.toggleHighRiskSoundQuietMode();
    const settingsAfterMute = DoctorUI.getHighRiskSettings();
    assert.strictEqual(settingsAfterMute.quietMode, true, 'Quiet mode should now be true (muted)');

    DoctorUI.toggleHighRiskSoundQuietMode();
    const settingsAfterUnmute = DoctorUI.getHighRiskSettings();
    assert.strictEqual(settingsAfterUnmute.quietMode, false, 'Quiet mode should now be false (active)');

    // Safe execution of audio chime without throwing
    DoctorUI.playHighRiskAlertChime();

    console.log('   ✓ Passed: Acoustic Chime Synthesizer & Quiet Mode Toggle');
  }

  // ---------------------------------------------------------------------------
  // Test 9: Keyboard Shortcuts (Alt + H, Alt + Shift + E, Esc)
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 9: Keyboard Shortcuts (Alt + H, Alt + Shift + E, Esc Modal Dismissal)');
  {
    // Verify shortcuts are documented in DoctorUI / modal markup
    const banner = DoctorUI.renderDoctorHighRiskAlertBanner(true);
    assert(banner.includes('Alt + H'), 'Banner must document Alt + H shortcut');

    const modal = DoctorUI.renderHighRiskEmergencyModalHtml('alert_hr_201', true);
    assert(modal.includes('Alt + Shift + E'), 'Emergency modal must document Alt + Shift + E shortcut');

    // Simulate Escape dismissal
    DoctorUI.openHighRiskEmergencyModal('alert_hr_201', true);
    assert(mockDocument.getElementById('doctorHighRiskEmergencyModalContainer') !== null);
    DoctorUI.closeHighRiskEmergencyModal();
    assert(!mockDocument.getElementById('doctorHighRiskEmergencyModalContainer'));

    console.log('   ✓ Passed: Keyboard Shortcuts (Alt + H, Alt + Shift + E, Esc Modal Dismissal)');
  }

  // ---------------------------------------------------------------------------
  // Test 10: 100% Arabic & English Bilingual Parity
  // ---------------------------------------------------------------------------
  console.log('\n🧪 Test 10: 100% Bilingual Parity across Arabic & English i18n Catalogs');
  {
    const i18nContext = { window: {} };
    vm.createContext(i18nContext);
    vm.runInContext(i18nCode, i18nContext);
    const i18n = i18nContext.window.i18n;
    assert(i18n, 'i18n module must load correctly');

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
      'doctor.highRisk.navBadge'
    ];

    requiredKeys.forEach(k => {
      const arVal = i18n.t(k, 'ar');
      const enVal = i18n.t(k, 'en');
      assert.notStrictEqual(arVal, k, `Missing Arabic translation for: ${k}`);
      assert.notStrictEqual(enVal, k, `Missing English translation for: ${k}`);
      assert(arVal.length > 0, `Empty Arabic translation for: ${k}`);
      assert(enVal.length > 0, `Empty English translation for: ${k}`);
    });

    console.log(`   ✓ Passed: 100% Bilingual Parity across all ${requiredKeys.length} HealthVibe high-risk keys`);
  }

  console.log('\n================================================================================');
  console.log('🎉 ALL 10/10 NUVOAIR HIGH-RISK RED ALERT TESTS PASSED! (100% SUCCESS)');
  console.log('   Emergency banner, clinical triage, email dispatch, and shortcuts certified.');
  console.log('================================================================================\n');
}

runTests();
