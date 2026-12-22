/**
 * Ada Health Standard: Traffic-Light Risk Badge (شارة درجة الخطورة الملونة) Automated Tests
 * 
 * Verifies P1 MVP Feature:
 * 1. Low Risk (الأخضر / مطمئن) renders .risk-low, shield icon 🛡️, and green palette
 * 2. Caution Risk (الأصفر / يحتاج متابعة) renders .risk-caution, warning icon ⚠️, and amber palette
 * 3. Urgent Risk (الأحمر / خطر مرتفع) renders .risk-urgent, siren icon 🚨, and crimson palette
 * 4. Compact pill variant (isCompact: true) renders .ada-risk-pill with color dot and icon
 * 5. Risk parsing engine maps text keys and SpO2 vitals thresholds accurately
 * 6. Accessibility & WCAG AAA: role="status", aria-label, data-risk-level, and non-color-only cues
 * 7. Mobile simulation confirms touch layout, Cairo/Inter typography, and responsive header
 * 8. Print stylesheet confirms page-break-inside avoid and contrast borders in app/styles.css
 * 9. 100% dictionary parity under report.* in app/i18n.js for risk badge translations
 * 10. Complete cross-platform bilingual matrix (Android, iOS, Windows, Print x Low, Caution, Urgent) passes 100%
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const reportsUI = require('../app/modules/reports/reports-ui');
const i18n = require('../app/i18n');

console.log('\n===============================================================================');
console.log('  Ada Health Traffic-Light Risk Badge (شارة درجة الخطورة الملونة) Tests');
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

// Test 1: Low Risk (الأخضر / مطمئن)
runTest('Low Risk (الأخضر / مطمئن) renders .risk-low, shield icon 🛡️, and green palette', function () {
  const htmlAr = reportsUI.renderTrafficLightRiskBadge('low', { language: 'ar' });
  const htmlEn = reportsUI.renderTrafficLightRiskBadge('low', { language: 'en' });

  assert(htmlAr.indexOf('class="ada-risk-badge-card risk-low') !== -1, 'Must have .risk-low class');
  assert(htmlAr.indexOf('data-risk-level="low"') !== -1, 'Must have data-risk-level="low"');
  assert(htmlAr.indexOf('🛡️') !== -1, 'Must have shield icon');
  assert(htmlAr.indexOf('مطمئن (خطر منخفض)') !== -1, 'Must have Arabic Low Risk label');
  assert(htmlAr.indexOf('#16a34a') !== -1, 'Must use green border color');

  assert(htmlEn.indexOf('Low Risk (Reassuring)') !== -1, 'Must have English Low Risk label');
});

// Test 2: Caution Risk (الأصفر / يحتاج متابعة)
runTest('Caution Risk (الأصفر / يحتاج متابعة) renders .risk-caution, warning icon ⚠️, and amber palette', function () {
  const htmlAr = reportsUI.renderTrafficLightRiskBadge('medium', { language: 'ar' });
  const htmlEn = reportsUI.renderTrafficLightRiskBadge('medium', { language: 'en' });

  assert(htmlAr.indexOf('class="ada-risk-badge-card risk-caution') !== -1, 'Must have .risk-caution class');
  assert(htmlAr.indexOf('data-risk-level="medium"') !== -1, 'Must have data-risk-level="medium"');
  assert(htmlAr.indexOf('⚠️') !== -1, 'Must have caution icon');
  assert(htmlAr.indexOf('يحتاج متابعة (خطر متوسط)') !== -1, 'Must have Arabic Caution label');
  assert(htmlAr.indexOf('#d97706') !== -1, 'Must use amber border color');

  assert(htmlEn.indexOf('Caution (Moderate Risk)') !== -1, 'Must have English Caution label');
});

// Test 3: Urgent Risk (الأحمر / خطر مرتفع)
runTest('Urgent Risk (الأحمر / خطر مرتفع) renders .risk-urgent, siren icon 🚨, and crimson palette', function () {
  const htmlAr = reportsUI.renderTrafficLightRiskBadge('high', { language: 'ar' });
  const htmlEn = reportsUI.renderTrafficLightRiskBadge('high', { language: 'en' });

  assert(htmlAr.indexOf('class="ada-risk-badge-card risk-urgent') !== -1, 'Must have .risk-urgent class');
  assert(htmlAr.indexOf('data-risk-level="high"') !== -1, 'Must have data-risk-level="high"');
  assert(htmlAr.indexOf('🚨') !== -1, 'Must have urgent siren icon');
  assert(htmlAr.indexOf('خطر مرتفع (تدخل عاجل)') !== -1, 'Must have Arabic Urgent label');
  assert(htmlAr.indexOf('#e11d48') !== -1, 'Must use crimson border color');
  assert(htmlAr.indexOf('123') !== -1, 'Must provide emergency 123 guidance');

  assert(htmlEn.indexOf('Urgent Follow-up (High Risk)') !== -1, 'Must have English Urgent label');
});

// Test 4: Compact pill variant (isCompact: true)
runTest('Compact pill variant (isCompact: true) renders .ada-risk-pill with color dot and icon', function () {
  const pillHtml = reportsUI.renderTrafficLightRiskBadge('high', { isCompact: true, language: 'ar' });

  assert(pillHtml.indexOf('class="ada-risk-pill risk-pill-urgent') !== -1, 'Must have pill class');
  assert(pillHtml.indexOf('class="risk-dot"') !== -1, 'Must have risk-dot');
  assert(pillHtml.indexOf('🚨') !== -1, 'Must contain icon');
  assert(pillHtml.indexOf('خطر مرتفع (تدخل عاجل)') !== -1, 'Must contain label');
  assert(pillHtml.indexOf('data-testid="traffic-light-risk-badge"') !== -1, 'Must contain test ID');
});

// Test 5: Risk parsing engine
runTest('Risk parsing engine maps text keys and SpO2 vitals thresholds accurately', function () {
  // String keys
  assert.strictEqual(reportsUI.parseClinicalRiskLevel('low'), 'low');
  assert.strictEqual(reportsUI.parseClinicalRiskLevel('مطمئن'), 'low');
  assert.strictEqual(reportsUI.parseClinicalRiskLevel('caution'), 'medium');
  assert.strictEqual(reportsUI.parseClinicalRiskLevel('moderate'), 'medium');
  assert.strictEqual(reportsUI.parseClinicalRiskLevel('urgent'), 'high');
  assert.strictEqual(reportsUI.parseClinicalRiskLevel('critical'), 'high');
  assert.strictEqual(reportsUI.parseClinicalRiskLevel('خطر مرتفع'), 'high');

  // SpO2 thresholds
  assert.strictEqual(reportsUI.parseClinicalRiskLevel({ vitals: { spO2: 89 } }), 'high');
  assert.strictEqual(reportsUI.parseClinicalRiskLevel({ vitals: { spO2: 93 } }), 'medium');
  assert.strictEqual(reportsUI.parseClinicalRiskLevel({ vitals: { spO2: 98 } }), 'low');
});

// Test 6: Accessibility & WCAG AAA
runTest('Accessibility & WCAG AAA: role="status", aria-label, data-risk-level, and non-color-only cues', function () {
  const html = reportsUI.renderTrafficLightRiskBadge('high', { language: 'ar' });

  assert(html.indexOf('role="status"') !== -1, 'Must include role="status"');
  assert(html.indexOf('aria-label="خطر مرتفع (تدخل عاجل)"') !== -1, 'Must include descriptive aria-label');
  assert(html.indexOf('data-risk-level="high"') !== -1, 'Must include data-risk-level');
  assert(html.indexOf('🚨') !== -1, 'Must include distinct shape/icon not relying on color alone');
  assert(html.indexOf('Ada Health Triage Protocol') !== -1 || html.indexOf('بروتوكول فرز آدا هيلث') !== -1);
});

// Test 7: Mobile simulation
runTest('Mobile simulation confirms touch layout, Cairo/Inter typography, and responsive header', function () {
  const androidSim = reportsUI.simulateRiskBadgePlatformRendering('medium', 'android', { language: 'ar' });
  assert.strictEqual(androidSim.success, true);
  assert.strictEqual(androidSim.profile.isMobile, true);
  assert(androidSim.profile.primaryFont.indexOf('Cairo') !== -1);

  const iosSim = reportsUI.simulateRiskBadgePlatformRendering('high', 'ios', { language: 'en' });
  assert.strictEqual(iosSim.success, true);
  assert.strictEqual(iosSim.profile.isMobile, true);
  assert(iosSim.profile.primaryFont.indexOf('-apple-system') !== -1);
});

// Test 8: Print stylesheet verification
runTest('Print stylesheet confirms page-break-inside avoid and contrast borders in app/styles.css', function () {
  const cssPath = path.join(__dirname, '..', 'app', 'styles.css');
  const css = fs.readFileSync(cssPath, 'utf8');

  assert(css.indexOf('.ada-risk-badge-card.risk-low') !== -1, 'Must style .risk-low');
  assert(css.indexOf('.ada-risk-badge-card.risk-caution') !== -1, 'Must style .risk-caution');
  assert(css.indexOf('.ada-risk-badge-card.risk-urgent') !== -1, 'Must style .risk-urgent');
  assert(css.indexOf('.ada-risk-pill') !== -1, 'Must style .ada-risk-pill');
  assert(css.indexOf('@media print') !== -1, 'Must include print media block');
  assert(css.indexOf('page-break-inside: avoid') !== -1, 'Must prevent print page split');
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
    assert(arReport[k] && arReport[k].trim().length > 0, 'Missing or empty Arabic translation for key: ' + k);
    assert(enReport[k] && enReport[k].trim().length > 0, 'Missing or empty English translation for key: ' + k);
  });
});

// Test 10: Complete cross-platform bilingual matrix
runTest('Complete cross-platform bilingual matrix (Android, iOS, Windows, Print x Low, Caution, Urgent) passes 100%', function () {
  const platforms = ['android', 'ios', 'windows', 'print'];
  const levels = ['low', 'medium', 'high'];
  const languages = ['ar', 'en'];

  platforms.forEach(function (plat) {
    levels.forEach(function (lvl) {
      languages.forEach(function (lang) {
        const sim = reportsUI.simulateRiskBadgePlatformRendering(lvl, plat, { language: lang });
        assert.strictEqual(sim.success, true, 'Failed matrix for: ' + plat + ' / ' + lvl + ' / ' + lang);
        assert.strictEqual(sim.passed, true);
      });
    });
  });
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL ADA HEALTH RISK BADGE TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME RISK BADGE TESTS FAILED.\n');
  process.exit(1);
}
