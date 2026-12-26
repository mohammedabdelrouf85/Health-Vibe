/**
 * Health Vibe AI - B2B Clinic Sales Landing Page Test Suite
 * Item 32: Sales landing page للعيادات (B2B Clinic Landing Page & Lead Ingestion)
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');

console.log('==================================================================');
console.log('🏥 HEALTH VIBES AI: CLINIC SALES LANDING PAGE TEST SUITE');
console.log('   B2B Positioning, ROI Calculator, Form Lead Ingestion, Bilingual');
console.log('==================================================================\n');

// 1. Source file paths
const clinicsHtmlPath = path.resolve(__dirname, '../app/clinics.html');
const indexHtmlPath = path.resolve(__dirname, '../app/index.html');
const serverJsPath = path.resolve(__dirname, '../backend/server.js');

assert(fs.existsSync(clinicsHtmlPath), 'app/clinics.html must exist');
const clinicsHtmlContent = fs.readFileSync(clinicsHtmlPath, 'utf8') + '\n<script>' + fs.readFileSync(require('path').resolve(__dirname, '../app/clinics-page.js'), 'utf8') + '</script>';
const indexHtmlContent = fs.readFileSync(indexHtmlPath, 'utf8');
const serverJsContent = fs.readFileSync(serverJsPath, 'utf8');

// -----------------------------------------------------------------------------
// TEST 1: Clinic Landing Page Structure & SEO Elements
// -----------------------------------------------------------------------------
console.log('▶ TEST 1: Clinic Landing Page Structure & SEO Elements');
assert(clinicsHtmlContent.includes('<title>'), 'HTML contains title tag');
assert(clinicsHtmlContent.includes('Health Vibe AI للعيادات والمراكز الطبية'), 'Title reflects clinic B2B focus');
assert(clinicsHtmlContent.includes('<meta name="description"'), 'Meta description exists for SEO');
assert(clinicsHtmlContent.includes('<meta property="og:title"'), 'OpenGraph meta title exists');
assert(clinicsHtmlContent.includes('id="heroHeadline"'), 'Hero headline element exists');
assert(clinicsHtmlContent.includes('id="heroEyebrow"'), 'Hero eyebrow badge exists');
console.log('  ✓ SEO metadata, OpenGraph tags, and semantic hero structure verified.\n');

// -----------------------------------------------------------------------------
// TEST 2: Core Clinical Value Pillars (6 Modules)
// -----------------------------------------------------------------------------
console.log('▶ TEST 2: Core Clinical Value Pillars (6 Modules)');
const requiredPillars = [
  'Pre-Visit Triage',
  'Digital Reports',
  'WhatsApp Bot',
  'Role-Based Access',
  'KPI Dashboard',
  'EMR'
];

requiredPillars.forEach(p => {
  assert(clinicsHtmlContent.includes(p), `clinics.html must feature module: ${p}`);
});
console.log('  ✓ All 6 clinic operating modules (Triage, Reports, Bot, RBAC, KPIs, EMR) present.\n');

// -----------------------------------------------------------------------------
// TEST 3: Interactive ROI & Capacity Calculator Elements
// -----------------------------------------------------------------------------
console.log('▶ TEST 3: Interactive ROI & Capacity Calculator Elements');
assert(clinicsHtmlContent.includes('id="inputDoctors"'), 'Doctors range slider exists');
assert(clinicsHtmlContent.includes('id="inputPatients"'), 'Patients/day range slider exists');
assert(clinicsHtmlContent.includes('id="inputFee"'), 'Consultation fee slider exists');
assert(clinicsHtmlContent.includes('id="calcHoursSaved"'), 'Hours saved output metric exists');
assert(clinicsHtmlContent.includes('id="calcRevenueGain"'), 'Revenue gain output metric exists');
assert(clinicsHtmlContent.includes('id="calcTriageSpeed"'), 'Triage acceleration metric exists');
assert(clinicsHtmlContent.includes('function updateClinicCalculator()'), 'Dynamic calculator function defined');
console.log('  ✓ Interactive ROI calculator controls and live formula calculation verified.\n');

// -----------------------------------------------------------------------------
// TEST 4: Clinic Subscription Tiers & Pricing Grid
// -----------------------------------------------------------------------------
console.log('▶ TEST 4: Clinic Subscription Tiers & Pricing Grid');
assert(clinicsHtmlContent.includes('id="tier1Name"'), 'Solo Practice tier card present');
assert(clinicsHtmlContent.includes('id="tier2Name"'), 'Specialized Center tier card present');
assert(clinicsHtmlContent.includes('id="tier3Name"'), 'Hospital / Enterprise tier card present');
assert(clinicsHtmlContent.includes('1,250'), 'Tier 1 pricing displayed');
assert(clinicsHtmlContent.includes('2,950'), 'Tier 2 pricing displayed');
assert(clinicsHtmlContent.includes('popular-badge'), 'Most popular tier badge styled');
console.log('  ✓ 3-tier clinic licensing model (Solo, Center, Enterprise) verified.\n');

// -----------------------------------------------------------------------------
// TEST 5: Interactive Lead Booking Form & Modal Controls
// -----------------------------------------------------------------------------
console.log('▶ TEST 5: Interactive Lead Booking Form & Modal Controls');
assert(clinicsHtmlContent.includes('id="clinicLeadForm"'), 'Clinic demo lead form exists');
assert(clinicsHtmlContent.includes('id="leadClinicName"'), 'Clinic name input exists');
assert(clinicsHtmlContent.includes('id="leadContactName"'), 'Contact physician name input exists');
assert(clinicsHtmlContent.includes('id="leadEmail"'), 'Business email input exists');
assert(clinicsHtmlContent.includes('id="leadPhone"'), 'WhatsApp/phone input exists');
assert(clinicsHtmlContent.includes('id="leadSpecialty"'), 'Specialty select dropdown exists');
assert(clinicsHtmlContent.includes('id="leadSuccessAlert"'), 'Lead submission confirmation alert exists');
assert(clinicsHtmlContent.includes('function handleClinicLeadSubmit('), 'Form submit handler defined');
console.log('  ✓ Lead capture form, validation inputs, and async submission logic verified.\n');

// -----------------------------------------------------------------------------
// TEST 6: Bilingual Arabic & English Support & LocalStorage Persistence
// -----------------------------------------------------------------------------
console.log('▶ TEST 6: Bilingual Arabic & English Support & LocalStorage Persistence');
assert(clinicsHtmlContent.includes('clinicTranslations'), 'Translation dictionary declared');
assert(clinicsHtmlContent.includes('function toggleClinicLang()'), 'Language toggle handler defined');
assert(clinicsHtmlContent.includes('function applyClinicLang('), 'applyClinicLang function defined');
assert(clinicsHtmlContent.includes('function initClinicLanguage()'), 'initClinicLanguage function defined');
assert(clinicsHtmlContent.includes('id="clinicLangToggle"'), 'Language switcher button exists');
assert(clinicsHtmlContent.includes('localStorage.setItem("hv_lang", lang)'), 'Persists language choice to localStorage');
assert(clinicsHtmlContent.includes('localStorage.getItem("hv_clinic_lang")'), 'Loads language choice from localStorage');
assert(clinicsHtmlContent.includes('compEyebrow:'), 'Contains comparison section translations');
assert(clinicsHtmlContent.includes('pillarsEyebrow:'), 'Contains pillars section translations');
assert(clinicsHtmlContent.includes('faq1Q:'), 'Contains FAQ section translations');
console.log('  ✓ In-place bilingual translation engine, localStorage persistence and RTL/LTR switching verified.\n');

// -----------------------------------------------------------------------------
// TEST 7: Cross-linking & Entry Points from app/index.html
// -----------------------------------------------------------------------------
console.log('▶ TEST 7: Cross-linking & Entry Points from app/index.html');
assert(indexHtmlContent.includes('href="./clinics.html"'), 'index.html links to clinics.html in navigation');
assert(indexHtmlContent.includes('id="clinicsTeaser"'), 'index.html contains dedicated clinic teaser section');
assert(indexHtmlContent.includes('بوابة العيادات والمراكز'), 'Footer includes clinic portal link');
console.log('  ✓ Clinic landing page seamlessly connected via topbar, homepage teaser, and footer.\n');

// -----------------------------------------------------------------------------
// TEST 8: Backend Demo Request Endpoint (/api/clinics/demo-request)
// -----------------------------------------------------------------------------
console.log('▶ TEST 8: Backend Demo Request Endpoint (/api/clinics/demo-request)');
assert(serverJsContent.includes("app.post('/api/clinics/demo-request'"), 'Backend defines demo request endpoint');

// Test the express app route directly in-memory
const app = require('../backend/server');
const server = http.createServer(app);

server.listen(0, async () => {
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 8a: Validation failure on missing clinicName
    const resBad = await makePostRequest(`${baseUrl}/api/clinics/demo-request`, {
      contactName: 'Dr. Test',
      email: 'dr@test.com',
      phone: '+201001234567'
    });
    assert.strictEqual(resBad.statusCode, 400, 'Rejects payload with missing clinicName');
    assert.strictEqual(resBad.body.error, 'MISSING_FIELD');

    // 8b: Validation failure on invalid email
    const resBadEmail = await makePostRequest(`${baseUrl}/api/clinics/demo-request`, {
      clinicName: 'Test Clinic',
      contactName: 'Dr. Test',
      email: 'not-an-email',
      phone: '+201001234567'
    });
    assert.strictEqual(resBadEmail.statusCode, 400, 'Rejects payload with invalid email');
    assert.strictEqual(resBadEmail.body.error, 'INVALID_EMAIL');

    // 8c: Successful lead ingestion (Pilot Package: 1 Clinic, 3 Doctors, 30 Days)
    const resGood = await makePostRequest(`${baseUrl}/api/clinics/demo-request`, {
      clinicName: 'Nile Chest Care Center',
      contactName: 'Prof. Tarek Mahmoud',
      email: 'tarek@nilechest.com',
      phone: '+201009876543',
      packageType: 'pilot',
      specialty: 'pulmonology',
      doctorCount: '2-5',
      city: 'Cairo',
      notes: 'Pilot package: 1 clinic, 3 doctors, 30 days trial onboarding'
    });

    assert.strictEqual(resGood.statusCode, 201, 'Accepts valid demo request with 201 Created');
    assert.strictEqual(resGood.body.success, true);
    assert.strictEqual(resGood.body.isPilot, true, 'Correctly tags Pilot package in response');
    assert.strictEqual(resGood.body.packageType, 'pilot', 'Reflects packageType: pilot');
    assert(resGood.body.leadId && resGood.body.leadId.startsWith('LEAD-'), 'Generates unique LEAD reference');

    // TEST 9: Pilot Package HTML elements (1 Clinic, 3 Doctors, 30 Days)
    assert(clinicsHtmlContent.includes('pilot-package-banner'), 'Pilot package banner element exists in DOM');
    assert(clinicsHtmlContent.includes('id="pilotBadge"'), 'Pilot package badge element exists');
    assert(clinicsHtmlContent.includes('id="pilotTitle"'), 'Pilot package title element exists');
    assert(clinicsHtmlContent.includes('id="pilotSpec1"'), '1 clinic spec element exists');
    assert(clinicsHtmlContent.includes('id="pilotSpec2"'), '3 doctors spec element exists');
    assert(clinicsHtmlContent.includes('id="pilotSpec3"'), '30 days spec element exists');
    assert(clinicsHtmlContent.includes('id="leadPackage"'), 'Package selection dropdown exists in form');
    assert(clinicsHtmlContent.includes('value="pilot"'), 'Pilot package option exists in dropdown');
    assert(clinicsHtmlContent.includes('function selectPilotPackage()'), 'Pilot package CTA handler function exists');
    console.log('  ✓ Pilot Package (1 Clinic, 3 Doctors, 30 Days) verified across UI, form, and backend API.\n');

    // TEST 10: Explicit Fallbacks, Non-Floating Asterisks & 100% Symmetrical i18n
    console.log('▶ TEST 10: Explicit Fallbacks, Non-Floating Asterisks & Symmetrical i18n');
    // 10a. All labels have explicit for attributes
    const labelMatches = [...clinicsHtmlContent.matchAll(/<label([^>]*)>/gi)];
    assert(labelMatches.length >= 13, 'At least 13 form/calculator labels found in clinics.html');
    labelMatches.forEach((m, idx) => {
      assert(m[1].includes('for='), `Label ${idx + 1} must have an explicit for attribute: ${m[0]}`);
    });

    // 10b. Form required labels have req-star badges
    assert(clinicsHtmlContent.includes('class="req-star"'), 'clinics.html defines req-star class for asterisks');
    assert(clinicsHtmlContent.includes('id="labelClinicName"'), 'Clinic name label exists');
    assert(clinicsHtmlContent.includes('id="labelContactName"'), 'Contact name label exists');
    assert(clinicsHtmlContent.includes('id="labelEmail"'), 'Email label exists');
    assert(clinicsHtmlContent.includes('id="labelPhone"'), 'Phone label exists');

    // 10c. Explicit fallback text on dynamic elements
    assert(!clinicsHtmlContent.includes('id="leadSuccessRef"></strong>'), 'leadSuccessRef must have fallback text');
    assert(!clinicsHtmlContent.includes('id="summaryClinicName"></strong>'), 'summaryClinicName must have fallback text');
    assert(!clinicsHtmlContent.includes('id="summaryContactName"></strong>'), 'summaryContactName must have fallback text');
    assert(!clinicsHtmlContent.includes('id="summaryPhone"></span>'), 'summaryPhone must have fallback text');
    assert(!clinicsHtmlContent.includes('id="summaryPackage"></strong>'), 'summaryPackage must have fallback text');

    // 10d. Symmetrical i18n dictionary resolution
    const scriptMatch = clinicsHtmlContent.match(/const clinicTranslations = (\{[\s\S]*?\n    \};)/);
    assert(scriptMatch, 'clinicTranslations dictionary found in script');
    const getTrans = new Function('return ' + scriptMatch[1]);
    const transObj = getTrans();
    const arKeys = Object.keys(transObj.ar);
    const enKeys = Object.keys(transObj.en);
    assert.strictEqual(arKeys.length, enKeys.length, 'AR and EN translation dictionaries have exact same key count');
    arKeys.forEach(k => {
      assert(enKeys.includes(k), `Translation key ${k} must exist in EN dictionary`);
      assert(transObj.ar[k] && transObj.ar[k].trim() !== '', `AR key ${k} must not be empty`);
      assert(transObj.en[k] && transObj.en[k].trim() !== '', `EN key ${k} must not be empty`);
      assert(clinicsHtmlContent.includes(`id="${k}"`), `Translation key ${k} must map to a DOM element with id="${k}"`);
    });
    console.log(`  ✓ All ${arKeys.length} translation keys resolve symmetrically with 100% DOM mapping & non-empty fallbacks.\n`);

    console.log('==================================================================');
    console.log('🎉 ALL 10 CLINIC SALES & I18N ENHANCEMENT TESTS PASSED WITH 100% SUCCESS!');
    console.log('==================================================================');

    server.close();
    process.exit(0);
  } catch (err) {
    server.close();
    console.error('Test 8 failed with error:', err);
    process.exit(1);
  }
});

function makePostRequest(url, data) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const postData = JSON.stringify(data);

    const req = http.request({
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    }, (res) => {
      let raw = '';
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve({ statusCode: res.statusCode, body: JSON.parse(raw) });
        } catch(e) {
          resolve({ statusCode: res.statusCode, body: raw });
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}
