/**
 * Ada Health Traffic-Light Risk Badge: Bilingual Rendering & BiDi Protection Tests
 * 
 * Verifies P1 MVP Feature:
 * 1. Arabic mode renders .risk-badge-ar, dir="rtl", lang="ar", Cairo font stack, and Arabic clinical labels
 * 2. English mode renders .risk-badge-en, dir="ltr", lang="en", Inter font stack, and English clinical labels
 * 3. BiDi isolation: priority tier codes (P1, P2, P3) isolated in <bdi class="bidi-isolate" dir="ltr">
 * 4. Alphanumeric isolation: emergency number (123) and timeframe (24-48) protected from BiDi reversal
 * 5. Compact pill variant renders .risk-pill-ar (dir="rtl") vs .risk-pill-en (dir="ltr")
 * 6. Localized protocol ribbon displays Ada Health Arabic vs English text correctly
 * 7. Triage headings and clinical guidance render proper localized text without character corruption
 * 8. Dynamic language switcher integration: switchReportLanguage re-renders without error
 * 9. 100% dictionary parity under report.* in app/i18n.js for risk badge translations
 * 10. Stylesheet verification: confirms .risk-badge-ar, .risk-badge-en, .bidi-isolate, and print media rules
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const reportsUI = require('../app/modules/reports/reports-ui');
const i18n = require('../app/i18n');

console.log('\n===============================================================================');
console.log('  Ada Health Traffic-Light Risk Badge: Bilingual & BiDi Rendering Tests');
console.log('===============================================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log('  [PASS] Test ' + totalTests + ': ' + name);
  } catch (err) {
    console.error('  [FAIL] Test ' + totalTests + ': ' + name);
    console.error('         ' + err.message);
    if (err.stack) {
      console.error('         ' + err.stack.split('\n').slice(1, 4).join('\n         '));
    }
  }
}

// Test 1: Arabic mode
runTest('Arabic mode renders .risk-badge-ar, dir="rtl", lang="ar", Cairo font stack, and Arabic clinical labels', function () {
  const html = reportsUI.renderTrafficLightRiskBadge('high', { language: 'ar' });

  assert(html.indexOf('class="ada-risk-badge-card risk-urgent risk-badge-ar"') !== -1, 'Must include .risk-badge-ar');
  assert(html.indexOf('dir="rtl"') !== -1, 'Must have dir="rtl"');
  assert(html.indexOf('lang="ar"') !== -1, 'Must have lang="ar"');
  assert(html.indexOf('Cairo') !== -1 || html.indexOf('Tajawal') !== -1, 'Must use Cairo/Tajawal font stack');
  assert(html.indexOf('خطر مرتفع (تدخل عاجل)') !== -1, 'Must display Arabic label');
});

// Test 2: English mode
runTest('English mode renders .risk-badge-en, dir="ltr", lang="en", Inter font stack, and English clinical labels', function () {
  const html = reportsUI.renderTrafficLightRiskBadge('high', { language: 'en' });

  assert(html.indexOf('class="ada-risk-badge-card risk-urgent risk-badge-en"') !== -1, 'Must include .risk-badge-en');
  assert(html.indexOf('dir="ltr"') !== -1, 'Must have dir="ltr"');
  assert(html.indexOf('lang="en"') !== -1, 'Must have lang="en"');
  assert(html.indexOf('Inter') !== -1, 'Must use Inter font stack');
  assert(html.indexOf('Urgent Follow-up (High Risk)') !== -1, 'Must display English label');
});

// Test 3: BiDi isolation for priority tier codes (P1, P2, P3)
runTest('BiDi isolation: priority tier codes (P1, P2, P3) isolated in <bdi class="bidi-isolate" dir="ltr">', function () {
  const highHtml = reportsUI.renderTrafficLightRiskBadge('high', { language: 'ar' });
  const medHtml = reportsUI.renderTrafficLightRiskBadge('medium', { language: 'ar' });
  const lowHtml = reportsUI.renderTrafficLightRiskBadge('low', { language: 'ar' });

  assert(highHtml.indexOf('<bdi class="bidi-isolate" dir="ltr">P1</bdi>') !== -1, 'P1 must be isolated in <bdi dir="ltr">');
  assert(medHtml.indexOf('<bdi class="bidi-isolate" dir="ltr">P2</bdi>') !== -1, 'P2 must be isolated in <bdi dir="ltr">');
  assert(lowHtml.indexOf('<bdi class="bidi-isolate" dir="ltr">P3</bdi>') !== -1, 'P3 must be isolated in <bdi dir="ltr">');
});

// Test 4: Alphanumeric isolation for emergency number and timeframe
runTest('Alphanumeric isolation: emergency number (123) and timeframe (24-48) protected from BiDi reversal', function () {
  const urgentAr = reportsUI.renderTrafficLightRiskBadge('high', { language: 'ar' });
  assert(urgentAr.indexOf('<bdi class="bidi-isolate" dir="ltr">123</bdi>') !== -1, 'Emergency 123 must be BiDi isolated');

  const cautionAr = reportsUI.renderTrafficLightRiskBadge('medium', { language: 'ar' });
  assert(cautionAr.indexOf('<bdi class="bidi-isolate" dir="ltr">24-48</bdi>') !== -1, 'Timeframe 24-48 must be BiDi isolated');
});

// Test 5: Compact pill variant renders .risk-pill-ar vs .risk-pill-en
runTest('Compact pill variant renders .risk-pill-ar (dir="rtl") vs .risk-pill-en (dir="ltr")', function () {
  const pillAr = reportsUI.renderTrafficLightRiskBadge('low', { isCompact: true, language: 'ar' });
  assert(pillAr.indexOf('risk-pill-ar') !== -1);
  assert(pillAr.indexOf('dir="rtl"') !== -1);
  assert(pillAr.indexOf('مطمئن (خطر منخفض)') !== -1);

  const pillEn = reportsUI.renderTrafficLightRiskBadge('low', { isCompact: true, language: 'en' });
  assert(pillEn.indexOf('risk-pill-en') !== -1);
  assert(pillEn.indexOf('dir="ltr"') !== -1);
  assert(pillEn.indexOf('Low Risk (Reassuring)') !== -1);
});

// Test 6: Localized protocol ribbon displays Ada Health Arabic vs English text
runTest('Localized protocol ribbon displays Ada Health Arabic vs English text correctly', function () {
  const htmlAr = reportsUI.renderTrafficLightRiskBadge('medium', { language: 'ar' });
  assert(htmlAr.indexOf('بروتوكول فرز آدا هيلث (Ada Health)') !== -1);

  const htmlEn = reportsUI.renderTrafficLightRiskBadge('medium', { language: 'en' });
  assert(htmlEn.indexOf('Ada Health Triage Protocol') !== -1);
});

// Test 7: Triage headings and clinical guidance render proper localized text without corruption
runTest('Triage headings and clinical guidance render proper localized text without character corruption', function () {
  const arLow = reportsUI.renderTrafficLightRiskBadge('low', { language: 'ar' });
  assert(arLow.indexOf('رعاية اعتيادية') !== -1);
  assert(arLow.indexOf('المؤشرات الحيوية مستقرة ومطمئنة') !== -1);

  const enLow = reportsUI.renderTrafficLightRiskBadge('low', { language: 'en' });
  assert(enLow.indexOf('Standard Care') !== -1);
  assert(enLow.indexOf('Vital signs and clinical presentation are stable') !== -1);
});

// Test 8: Dynamic language switcher integration
runTest('Dynamic language switcher integration: switchReportLanguage re-renders without error', function () {
  assert.strictEqual(typeof reportsUI.switchReportLanguage, 'function');
  const switchedAr = reportsUI.switchReportLanguage('rep_sample_01', 'ar');
  assert.strictEqual(switchedAr.success, true);
  assert.strictEqual(switchedAr.language, 'ar');
  assert.strictEqual(switchedAr.direction, 'rtl');

  const switchedEn = reportsUI.switchReportLanguage('rep_sample_01', 'en');
  assert.strictEqual(switchedEn.success, true);
  assert.strictEqual(switchedEn.language, 'en');
  assert.strictEqual(switchedEn.direction, 'ltr');
});

// Test 9: 100% dictionary parity under report.* in app/i18n.js
runTest('100% dictionary parity under report.* in app/i18n.js for risk badge translations', function () {
  const arReport = i18n.translations.ar.report;
  const enReport = i18n.translations.en.report;

  const requiredKeys = [
    'riskBadgeTitle',
    'riskLow',
    'riskCaution',
    'riskUrgent',
    'riskLowDesc',
    'riskCautionDesc',
    'riskUrgentDesc',
    'clinicalTriageLevel',
    'actionableGuidance'
  ];

  requiredKeys.forEach(function (k) {
    assert(arReport[k] && arReport[k].trim().length > 0, 'Missing Arabic translation for: ' + k);
    assert(enReport[k] && enReport[k].trim().length > 0, 'Missing English translation for: ' + k);
  });
});

// Test 10: Stylesheet verification in app/styles.css
runTest('Stylesheet verification: confirms .risk-badge-ar, .risk-badge-en, .bidi-isolate, and print media rules', function () {
  const cssPath = path.join(__dirname, '..', 'app', 'styles.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert(css.indexOf('.ada-risk-badge-card.risk-badge-ar') !== -1, 'Must define .risk-badge-ar in styles.css');
  assert(css.indexOf('.ada-risk-badge-card.risk-badge-en') !== -1, 'Must define .risk-badge-en in styles.css');
  assert(css.indexOf('.ada-risk-badge-card .bidi-isolate') !== -1, 'Must define .bidi-isolate in styles.css');
  assert(css.indexOf('.print-lang-ar .ada-risk-badge-card') !== -1, 'Must define .print-lang-ar in styles.css');
  assert(css.indexOf('.print-lang-en .ada-risk-badge-card') !== -1, 'Must define .print-lang-en in styles.css');
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL BILINGUAL TRAFFIC-LIGHT RISK TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME BILINGUAL RISK TESTS FAILED.\n');
  process.exit(1);
}
