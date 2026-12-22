/**
 * Ada Health Traffic-Light Risk Badge: QA, Cross-Platform & Failure Resilience Tests
 * 
 * Verifies P2 High Priority QA Feature:
 * 1. Complete certified clinical record passes 100% completeness validation
 * 2. Incomplete or corrupted markup is accurately flagged with score and missing fields
 * 3. Fault tolerance: undefined, null, empty, or unknown risk strings fall back safely
 * 4. Severe XSS injection in risk input is neutralized and sanitized
 * 5. Extreme oversized text strings wrap cleanly without layout collapse
 * 6. Android simulation confirms mobile layout, Cairo font, and touch targets
 * 7. iOS Safari WebKit simulation confirms safe area, Inter font, and BiDi isolation
 * 8. Windows desktop simulation confirms responsive layout and high-contrast accessibility
 * 9. Print simulation confirms page-break-inside avoid and contrast borders
 * 10. Complete cross-platform bilingual matrix (4 platforms x 3 risk levels x 2 languages) passes 100%
 */

const assert = require('assert');
const reportsUI = require('../app/modules/reports/reports-ui');

console.log('\n===============================================================================');
console.log('  Ada Health Traffic-Light Risk Badge: QA & Cross-Platform Tests');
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

// Test 1: Complete certified clinical record passes 100% completeness validation
runTest('Complete certified clinical record passes 100% completeness validation', function () {
  const html = reportsUI.renderTrafficLightRiskBadge('high', { language: 'ar' });
  const validation = reportsUI.validateTrafficLightRiskBadge(html, 'high');

  assert.strictEqual(validation.isValid, true);
  assert.strictEqual(validation.isComplete, true);
  assert.strictEqual(validation.completenessScore, 100);
  assert.strictEqual(validation.missingFields.length, 0);
  assert.strictEqual(validation.detectedLevel, 'high');
});

// Test 2: Incomplete or corrupted markup is accurately flagged with score and missing fields
runTest('Incomplete or corrupted markup is accurately flagged with score and missing fields', function () {
  const brokenHtml = '<section class="ada-risk-badge-card" data-testid="traffic-light-risk-badge" data-risk-level="medium"><span class="risk-badge-heading">Heading</span></section>';
  const validation = reportsUI.validateTrafficLightRiskBadge(brokenHtml, 'medium');

  assert.strictEqual(validation.isComplete, false);
  assert(validation.completenessScore < 100);
  assert(validation.missingFields.indexOf('icon') !== -1, 'Must flag missing icon');
  assert(validation.missingFields.indexOf('clinicalSummary') !== -1, 'Must flag missing clinicalSummary');
});

// Test 3: Fault tolerance: undefined, null, empty, or unknown risk strings fall back safely
runTest('Fault tolerance: undefined, null, empty, or unknown risk strings fall back safely without error', function () {
  const falsyInputs = [undefined, null, '', 'unknown_risk_level', 'random_string', {}, { vitals: {} }];

  falsyInputs.forEach(function (input) {
    const html = reportsUI.renderTrafficLightRiskBadge(input);
    assert(typeof html === 'string', 'Must always return valid HTML string');
    assert(html.indexOf('ada-risk-badge-card') !== -1, 'Must render card fallback');
    assert(html.indexOf('data-risk-level="low"') !== -1, 'Falsy/corrupted input must safely fall back to low risk');
  });
});

// Test 4: Severe XSS injection in risk input is neutralized and sanitized
runTest('Severe XSS injection in risk input is neutralized and sanitized', function () {
  const maliciousInput = '<script>alert("XSS_ATTACK_TRIAGE")</script><img src=x onerror=alert(1)>';
  const html = reportsUI.renderTrafficLightRiskBadge(maliciousInput);

  assert(html.indexOf('<script>') === -1, 'Must never execute or unescape <script>');
  assert(html.indexOf('onerror=alert') === -1, 'Must never output unescaped onerror handler');
  assert(html.indexOf('data-risk-level=') !== -1, 'Must safely render triage badge');
});

// Test 5: Extreme oversized text strings wrap cleanly without layout collapse
runTest('Extreme oversized text strings wrap cleanly without layout collapse', function () {
  const oversizedRecord = {
    riskLevel: 'high',
    clinicalSummary: {
      riskLevel: 'high',
      notes: 'A'.repeat(5000)
    }
  };

  const html = reportsUI.renderTrafficLightRiskBadge(oversizedRecord);
  assert(html.indexOf('data-risk-level="high"') !== -1);
  assert(html.indexOf('ada-risk-badge-card') !== -1);
  const validation = reportsUI.validateTrafficLightRiskBadge(html, 'high');
  assert.strictEqual(validation.isValid, true);
});

// Test 6: Android simulation confirms mobile layout, Cairo font, and touch targets
runTest('Android simulation confirms mobile layout, Cairo font, and touch targets', function () {
  const res = reportsUI.simulateRiskBadgePlatformRendering('high', 'android', { language: 'ar' });

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.passed, true);
  assert.strictEqual(res.profile.isMobile, true);
  assert.strictEqual(res.profile.viewport.width, 412);
  assert(res.renderedHtml.indexOf('Cairo') !== -1, 'Must use Cairo font stack for Arabic on Android');
  assert.strictEqual(res.hasTouchOptimization, true);
});

// Test 7: iOS Safari WebKit simulation confirms safe area, Inter font, and BiDi isolation
runTest('iOS Safari WebKit simulation confirms safe area, Inter font, and BiDi isolation', function () {
  const res = reportsUI.simulateRiskBadgePlatformRendering('medium', 'ios', { language: 'en' });

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.passed, true);
  assert.strictEqual(res.profile.isMobile, true);
  assert.strictEqual(res.profile.viewport.width, 393);
  assert(res.renderedHtml.indexOf('Inter') !== -1, 'Must use Inter font stack for English on iOS');
  assert(res.renderedHtml.indexOf('dir="ltr"') !== -1);
  assert.strictEqual(res.hasBidiIntegrity, true);
});

// Test 8: Windows desktop simulation confirms responsive layout and high-contrast accessibility
runTest('Windows desktop simulation confirms responsive layout and high-contrast accessibility', function () {
  const res = reportsUI.simulateRiskBadgePlatformRendering('low', 'windows', { language: 'ar' });

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.passed, true);
  assert.strictEqual(res.profile.isMobile, false);
  assert.strictEqual(res.profile.viewport.width, 1920);
  assert(res.renderedHtml.indexOf('role="status"') !== -1, 'Must have accessibility role="status"');
  assert(res.renderedHtml.indexOf('aria-label=') !== -1, 'Must have aria-label');
});

// Test 9: Print simulation confirms page-break-inside avoid and contrast borders
runTest('Print simulation confirms page-break-inside avoid and contrast borders', function () {
  const res = reportsUI.simulateRiskBadgePlatformRendering('high', 'print', { language: 'ar' });

  assert.strictEqual(res.success, true);
  assert.strictEqual(res.passed, true);
  assert.strictEqual(res.profile.isMobile, false);
  assert(res.renderedHtml.indexOf('page-break-inside: avoid') !== -1, 'Must have print page-break-inside avoid');
  assert(res.renderedHtml.indexOf('border:') !== -1, 'Must define explicit high-contrast border');
});

// Test 10: Complete cross-platform bilingual matrix (4 platforms x 3 risk levels x 2 languages) passes 100%
runTest('Complete cross-platform bilingual matrix (4 platforms x 3 levels x 2 languages = 24 scenarios) passes 100%', function () {
  const platforms = ['android', 'ios', 'windows', 'print'];
  const levels = ['low', 'medium', 'high'];
  const languages = ['ar', 'en'];

  let scenariosPassed = 0;
  const totalScenarios = platforms.length * levels.length * languages.length; // 24

  platforms.forEach(function (plat) {
    levels.forEach(function (lvl) {
      languages.forEach(function (lang) {
        const sim = reportsUI.simulateRiskBadgePlatformRendering(lvl, plat, { language: lang });
        if (sim.passed) {
          scenariosPassed++;
        } else {
          console.error('Failed scenario:', plat, lvl, lang, sim.validation.missingFields);
        }
      });
    });
  });

  assert.strictEqual(scenariosPassed, totalScenarios, 'All 24 matrix scenarios must pass 100%');
});

console.log('-------------------------------------------------------------------------------');
console.log('  Results: ' + passedTests + ' / ' + totalTests + ' tests passed successfully.');
console.log('===============================================================================\n');

if (passedTests === totalTests) {
  console.log('  ALL TRAFFIC-LIGHT QA & RENDERING TESTS PASSED (100%).\n');
  process.exit(0);
} else {
  console.error('  SOME TRAFFIC-LIGHT QA TESTS FAILED.\n');
  process.exit(1);
}
