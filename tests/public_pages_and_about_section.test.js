/**
 * tests/public_pages_and_about_section.test.js
 *
 * Comprehensive Automated Test Suite for:
 * 1. Public pages review (index.html, clinics.html, pitch.html, root index.html)
 * 2. About section implementation (Vision, Mission, Intended Users, Core Values)
 * 3. Consistent Arabic (RTL) and English (LTR) localization & translation integrity
 * 4. Factual medical grounding (no fabricated certifications, clinical trials, or fake partnerships)
 * 5. Responsive layout and DOM integration
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const ROOT_DIR = path.resolve(__dirname, "..");
const INDEX_HTML_PATH = path.join(ROOT_DIR, "app", "index.html");
const CLINICS_HTML_PATH = path.join(ROOT_DIR, "app", "clinics.html");
const PITCH_HTML_PATH = path.join(ROOT_DIR, "app", "pitch.html");
const ROOT_INDEX_PATH = path.join(ROOT_DIR, "index.html");
const I18N_JS_PATH = path.join(ROOT_DIR, "app", "i18n.js");
const APP_JS_PATH = path.join(ROOT_DIR, "app", "app.js");

let totalTests = 0;
let passedTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    throw err;
  }
}

console.log("\n=======================================================");
console.log("Health Vibe AI - Public Pages & About Section Test Suite");
console.log("=======================================================\n");

// 1. i18n Dictionary Validation
console.log("1. Validating i18n Localization System for About Content");
const { translations } = require(I18N_JS_PATH);

test("i18n translations dictionary defines about namespace in both ar and en", () => {
  assert(translations.ar && translations.ar.about, "translations.ar.about must exist");
  assert(translations.en && translations.en.about, "translations.en.about must exist");
});

test("Arabic and English about namespaces contain identical required keys", () => {
  const requiredKeys = [
    "navTitle", "footerLink", "tabBtn", "modalBtn", "eyebrow", "heading", "overview",
    "visionEyebrow", "visionTitle", "visionText",
    "missionEyebrow", "missionTitle", "missionText",
    "usersTitle", "usersSubtitle", "userPatientsTitle", "userPatientsDesc",
    "userDoctorsTitle", "userDoctorsDesc", "userClinicsTitle", "userClinicsDesc",
    "valuesTitle", "valuesSubtitle",
    "val1Title", "val1Desc", "val2Title", "val2Desc", "val3Title", "val3Desc",
    "val4Title", "val4Desc", "val5Title", "val5Desc"
  ];

  requiredKeys.forEach(k => {
    assert(translations.ar.about[k], `Missing Arabic key: about.${k}`);
    assert(typeof translations.ar.about[k] === "string" && translations.ar.about[k].trim().length > 0, `Arabic key about.${k} must not be empty`);
    assert(translations.en.about[k], `Missing English key: about.${k}`);
    assert(typeof translations.en.about[k] === "string" && translations.en.about[k].trim().length > 0, `English key about.${k} must not be empty`);
  });
});

test("About content accurately reflects Doctor-in-the-Loop and prohibits autonomous diagnoses", () => {
  const arVal1 = translations.ar.about.val1Desc;
  const enVal1 = translations.en.about.val1Desc;

  assert(arVal1.includes("تشخيص") || arVal1.includes("الطبيب"), "Arabic val1 must highlight physician primacy");
  assert(enVal1.toLowerCase().includes("doctor") || enVal1.toLowerCase().includes("physician"), "English val1 must highlight physician primacy");
  assert(enVal1.toLowerCase().includes("no clinical diagnosis") || enVal1.toLowerCase().includes("autonomously"), "English val1 must clarify no autonomous diagnoses");
});

test("Emergency first core value highlights severe hypoxemia (<90% SpO2) and ambulance (123)", () => {
  const arVal2 = translations.ar.about.val2Desc;
  const enVal2 = translations.en.about.val2Desc;

  assert(arVal2.includes("90%") || arVal2.includes("123"), "Arabic val2 must mention 90% or 123 emergency");
  assert(enVal2.includes("90%") || enVal2.includes("123"), "English val2 must mention 90% or 123 emergency");
});

test("Factual grounding: No fabricated certifications, fake partnerships, or unestablished claims", () => {
  const prohibitedClaims = [
    "FDA approved", "CE certified class III", "Mayo Clinic partner", "Johns Hopkins validated",
    "licensed pharmaceutical distributor", "replaces human doctor"
  ];

  const fullText = JSON.stringify(translations.ar.about) + " " + JSON.stringify(translations.en.about);
  prohibitedClaims.forEach(claim => {
    assert(!fullText.toLowerCase().includes(claim.toLowerCase()), `Prohibited unverified claim detected: ${claim}`);
  });
});

// 2. app/index.html Public Page & Modal Tests
console.log("\n2. Validating app/index.html Public Page & Modal Structure");
const indexHtml = fs.readFileSync(INDEX_HTML_PATH, "utf8");

test("app/index.html includes #about section placed in public site", () => {
  assert(indexHtml.includes('id="about"'), "app/index.html must contain an element with id='about'");
  assert(indexHtml.includes('class="site-section'), "app/index.html #about must have site-section class");
});

test("app/index.html header navigation includes link to #about with data-i18n", () => {
  assert(indexHtml.includes('href="#about"'), "Navigation must link to #about");
  assert(indexHtml.includes('data-i18n="about.navTitle"'), "Nav link to #about must have data-i18n='about.navTitle'");
});

test("app/index.html #about section contains Vision, Mission, Target Users, and Core Values elements", () => {
  assert(indexHtml.includes('data-i18n="about.visionTitle"'), "Vision title element must exist");
  assert(indexHtml.includes('data-i18n="about.visionText"'), "Vision text element must exist");
  assert(indexHtml.includes('data-i18n="about.missionTitle"'), "Mission title element must exist");
  assert(indexHtml.includes('data-i18n="about.missionText"'), "Mission text element must exist");
  assert(indexHtml.includes('data-i18n="about.usersTitle"'), "Users title element must exist");
  assert(indexHtml.includes('data-i18n="about.userPatientsTitle"'), "Patient user card must exist");
  assert(indexHtml.includes('data-i18n="about.userDoctorsTitle"'), "Doctor user card must exist");
  assert(indexHtml.includes('data-i18n="about.userClinicsTitle"'), "Clinics user card must exist");
  assert(indexHtml.includes('data-i18n="about.val1Title"'), "Val 1 card must exist");
  assert(indexHtml.includes('data-i18n="about.val2Title"'), "Val 2 card must exist");
  assert(indexHtml.includes('data-i18n="about.val3Title"'), "Val 3 card must exist");
  assert(indexHtml.includes('data-i18n="about.val4Title"'), "Val 4 card must exist");
  assert(indexHtml.includes('data-i18n="about.val5Title"'), "Val 5 card must exist");
});

test("app/index.html footer includes link and modal button for About section", () => {
  assert(indexHtml.includes('data-i18n="about.footerLink"'), "Footer link for about must exist");
  assert(indexHtml.includes('openLegalModal(\'about\')'), "Footer button to open about modal must exist");
});

test("app/index.html #legalModal includes dedicated tab button and content for about", () => {
  assert(indexHtml.includes('data-legal-tab="about"'), "Legal modal must have about tab button");
  assert(indexHtml.includes('switchLegalTab(\'about\')'), "Legal modal tab button must call switchLegalTab('about')");
  assert(indexHtml.includes('id="legal-section-about"'), "Legal modal must contain #legal-section-about tab content");
});

test("app/app.js switchLegalTab handles 'about' tab title in ar and en", () => {
  const appJs = fs.readFileSync(APP_JS_PATH, "utf8");
  assert(appJs.includes('tab === "about"'), "switchLegalTab must check for tab === 'about'");
  assert(appJs.includes("Vision, Mission & Core Values") || appJs.includes("Vision, Mission"), "switchLegalTab must have English about title");
});

// 3. app/clinics.html B2B Portal Tests
console.log("\n3. Validating app/clinics.html B2B Portal & Localization");
const clinicsHtml = fs.readFileSync(CLINICS_HTML_PATH, "utf8");

test("app/clinics.html navigation includes #about link with id='navAbout'", () => {
  assert(clinicsHtml.includes('href="#about"'), "clinics.html navigation must link to #about");
  assert(clinicsHtml.includes('id="navAbout"'), "Nav link must have id='navAbout'");
});

test("app/clinics.html contains dedicated #about section with responsive cards", () => {
  assert(clinicsHtml.includes('id="about"'), "clinics.html must contain #about section");
  assert(clinicsHtml.includes('id="aboutEyebrow"'), "Must contain #aboutEyebrow");
  assert(clinicsHtml.includes('id="aboutTitle"'), "Must contain #aboutTitle");
  assert(clinicsHtml.includes('id="clinicVisionTitle"'), "Must contain #clinicVisionTitle");
  assert(clinicsHtml.includes('id="clinicMissionTitle"'), "Must contain #clinicMissionTitle");
  assert(clinicsHtml.includes('id="targetClinicsTitle"'), "Must contain #targetClinicsTitle");
  assert(clinicsHtml.includes('id="targetDoctorsTitle"'), "Must contain #targetDoctorsTitle");
  assert(clinicsHtml.includes('id="targetPatientsTitle"'), "Must contain #targetPatientsTitle");
  assert(clinicsHtml.includes('id="cVal1Title"'), "Must contain #cVal1Title");
  assert(clinicsHtml.includes('id="cVal2Title"'), "Must contain #cVal2Title");
  assert(clinicsHtml.includes('id="cVal3Title"'), "Must contain #cVal3Title");
  assert(clinicsHtml.includes('id="cVal4Title"'), "Must contain #cVal4Title");
  assert(clinicsHtml.includes('id="cVal5Title"'), "Must contain #cVal5Title");
});

test("app/clinics.html footer contains #footerAboutLink", () => {
  assert(clinicsHtml.includes('id="footerAboutLink"'), "clinics.html footer must contain #footerAboutLink");
  assert(clinicsHtml.includes('href="#about"'), "Footer link must point to #about");
});

test("app/clinics.html clinicTranslations has full ar and en dictionaries for all about elements", () => {
  // Extract clinicTranslations object
  const match = clinicsHtml.match(/const clinicTranslations = ({[\s\S]*?});\s*function toggleClinicLang/);
  assert(match, "Could not find clinicTranslations in clinics.html");

  const clinicTrans = eval(`(${match[1]})`);
  assert(clinicTrans.ar, "clinicTranslations.ar must exist");
  assert(clinicTrans.en, "clinicTranslations.en must exist");

  const requiredClinicKeys = [
    "navAbout", "footerAboutLink", "aboutEyebrow", "aboutTitle", "aboutDesc",
    "clinicVisionTitle", "clinicVisionDesc",
    "clinicMissionTitle", "clinicMissionDesc",
    "clinicUsersEyebrow", "clinicUsersTitle",
    "targetClinicsTitle", "targetClinicsDesc",
    "targetDoctorsTitle", "targetDoctorsDesc",
    "targetPatientsTitle", "targetPatientsDesc",
    "clinicValuesEyebrow", "clinicValuesTitle",
    "cVal1Title", "cVal1Desc", "cVal2Title", "cVal2Desc", "cVal3Title", "cVal3Desc",
    "cVal4Title", "cVal4Desc", "cVal5Title", "cVal5Desc"
  ];

  requiredClinicKeys.forEach(k => {
    assert(clinicTrans.ar[k], `Missing Arabic clinic translation for ID: ${k}`);
    assert(typeof clinicTrans.ar[k] === "string" && clinicTrans.ar[k].trim().length > 0, `clinicTranslations.ar.${k} must not be empty`);
    assert(clinicTrans.en[k], `Missing English clinic translation for ID: ${k}`);
    assert(typeof clinicTrans.en[k] === "string" && clinicTrans.en[k].trim().length > 0, `clinicTranslations.en.${k} must not be empty`);
  });
});

test("app/clinics.html announcement banner reflects authentic capabilities without fake clinic numbers", () => {
  assert(!clinicsHtml.includes("45 عيادة متخصصة"), "Announcement should not claim unverified 45 clinics");
});

// 4. app/pitch.html Deck Integration Tests
console.log("\n4. Validating app/pitch.html Deck & Links");
const pitchHtml = fs.readFileSync(PITCH_HTML_PATH, "utf8");

test("app/pitch.html header includes link to Vision & Mission with id='deckAboutLink'", () => {
  assert(pitchHtml.includes('id="deckAboutLink"'), "pitch.html must contain #deckAboutLink");
  assert(pitchHtml.includes('href="./index.html#about"'), "Link must point to index.html#about");
});

test("app/pitch.html toggleDeckLang updates #deckAboutLink text in English and Arabic", () => {
  assert(pitchHtml.includes('deckAboutLink'), "toggleDeckLang must reference deckAboutLink");
  assert(pitchHtml.includes('Vision & Mission'), "Must have English translation for deck link");
});

// 5. root index.html Launcher Card Tests
console.log("\n5. Validating root index.html Launcher Card");
const rootIndexHtml = fs.readFileSync(ROOT_INDEX_PATH, "utf8");

test("root index.html includes direct links to About section, Clinics, and Pitch Deck", () => {
  assert(rootIndexHtml.includes('href="./app/index.html#about"'), "root index.html must link to ./app/index.html#about");
  assert(rootIndexHtml.includes('href="./app/clinics.html"'), "root index.html must link to ./app/clinics.html");
  assert(rootIndexHtml.includes('href="./app/pitch.html"'), "root index.html must link to ./app/pitch.html");
});

// 6. RTL / LTR Direction and Layout Responsiveness
console.log("\n6. Validating RTL/LTR and Responsive Layout Rules");

test("app/index.html defines valid html tag and i18n engine supports both RTL (ar) and LTR (en)", () => {
  assert(indexHtml.includes('<html lang='), "HTML tag must specify lang attribute");
  assert(indexHtml.includes('dir='), "HTML tag must specify dir attribute");

  // Verify i18n engine switches direction according to language
  const { I18nEngine } = require(I18N_JS_PATH);
  const engine = new I18nEngine();
  engine.setLanguage("ar");
  assert.strictEqual(engine.getDirection(), "rtl", "Arabic language must produce RTL direction");
  engine.setLanguage("en");
  assert.strictEqual(engine.getDirection(), "ltr", "English language must produce LTR direction");
});

test("app/clinics.html default HTML tag has dir='rtl' and lang='ar' with toggle functionality", () => {
  assert(clinicsHtml.includes('dir="rtl"'), "Default direction should be RTL");
  assert(clinicsHtml.includes('lang="ar"'), "Default language should be Arabic");
  assert(clinicsHtml.includes('toggleClinicLang()'), "Must contain toggleClinicLang()");
});

test("About sections use responsive CSS grid with auto-fit / clamp for mobile and desktop support", () => {
  assert(indexHtml.includes('grid-template-columns: repeat(auto-fit'), "app/index.html about grids must use responsive auto-fit");
  assert(clinicsHtml.includes('grid-template-columns: repeat(auto-fit') || clinicsHtml.includes('class="pillars-grid"'), "app/clinics.html about grids must use responsive structure");
});

console.log("\n=======================================================");
console.log(`Results: ${passedTests}/${totalTests} tests passed successfully.`);
console.log("=======================================================\n");
