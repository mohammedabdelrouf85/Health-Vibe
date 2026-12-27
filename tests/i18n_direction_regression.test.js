/**
 * Regression Test: Single source of truth for html[lang] and html[dir].
 * Only I18nEngine.setLanguage() in app/i18n.js may mutate documentElement.lang / dir.
 * Navigating across all screens in English must always keep lang="en" and dir="ltr".
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const appJs = fs.readFileSync(path.resolve(__dirname, '../app/app.js'), 'utf8');
const reportsUiJs = fs.readFileSync(path.resolve(__dirname, '../app/modules/reports/reports-ui.js'), 'utf8');
const i18nJs = fs.readFileSync(path.resolve(__dirname, '../app/i18n.js'), 'utf8');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

console.log('=== Single-Source-of-Truth lang/dir Regression Tests ===\n');

test('app/i18n.js setLanguage() is the ONLY writer of documentElement.lang and dir in main app', () => {
  const langWriteRegex = /document\.documentElement\.lang\s*=/g;
  const dirWriteRegex = /document\.documentElement\.dir\s*=/g;

  assert.strictEqual((i18nJs.match(langWriteRegex) || []).length, 1, 'i18n.js must write lang once inside setLanguage');
  assert.strictEqual((i18nJs.match(dirWriteRegex) || []).length, 1, 'i18n.js must write dir once inside setLanguage');
  assert.strictEqual((appJs.match(langWriteRegex) || []).length, 0, 'app.js must not write documentElement.lang directly');
  assert.strictEqual((appJs.match(dirWriteRegex) || []).length, 0, 'app.js must not write documentElement.dir directly');
  assert.strictEqual((reportsUiJs.match(langWriteRegex) || []).length, 0, 'reports-ui.js must not write documentElement.lang directly');
  assert.strictEqual((reportsUiJs.match(dirWriteRegex) || []).length, 0, 'reports-ui.js must not write documentElement.dir directly');
});

test('app.js delegates lang/dir sync in applyLanguage() and showScreen() exclusively to window.i18n.setLanguage()', () => {
  assert.ok(appJs.includes('window.currentLanguage = currentLanguage;'));
  assert.ok(appJs.includes('window.i18n.setLanguage(language, true);'));
  assert.ok(appJs.includes('window.i18n.setLanguage(activeLang, false, { persist: false });'));

  const showScreenStart = appJs.indexOf('function showScreen(name)');
  assert.ok(showScreenStart !== -1, 'showScreen must exist');
  const showScreenSlice = appJs.slice(showScreenStart, showScreenStart + 3500);
  assert.ok(showScreenSlice.includes('syncDocumentLanguageDirection(currentLanguage);'));
});

test('i18n.setLanguage() supports { persist: false } without overwriting localStorage', () => {
  const { I18nEngine } = require('../app/i18n.js');
  const prevDoc = global.document;
  const prevStorage = global.localStorage;
  const stored = { hv_lang: 'en' };
  const fakeDoc = { documentElement: { lang: 'en', dir: 'ltr' }, dispatchEvent: () => {} };

  try {
    global.document = fakeDoc;
    global.localStorage = {
      getItem: (k) => stored[k] ?? null,
      setItem: (k, v) => { stored[k] = String(v); }
    };
    const engine = new I18nEngine({ defaultLanguage: 'en' });
    engine.setLanguage('ar', false, { persist: false });
    assert.strictEqual(fakeDoc.documentElement.lang, 'ar');
    assert.strictEqual(fakeDoc.documentElement.dir, 'rtl');
    assert.strictEqual(stored.hv_lang, 'en', 'localStorage must remain en when persist=false');

    engine.setLanguage('en', false, { persist: false });
    assert.strictEqual(fakeDoc.documentElement.lang, 'en');
    assert.strictEqual(fakeDoc.documentElement.dir, 'ltr');
    assert.strictEqual(stored.hv_lang, 'en');
  } finally {
    global.document = prevDoc;
    global.localStorage = prevStorage;
  }
});

test('reports-ui.js exportReportToPdf("ar") delegates to i18n.setLanguage() and restores en/ltr', () => {
  const calls = [];
  const fakeClasses = new Set();
  const fakeDocument = {
    title: 'Health Vibe AI',
    documentElement: { lang: 'en', dir: 'ltr' },
    body: {
      classList: {
        add: (...cls) => cls.forEach((c) => fakeClasses.add(c)),
        remove: (...cls) => cls.forEach((c) => fakeClasses.delete(c))
      },
      appendChild: () => {}
    },
    getElementById: () => ({ innerHTML: '', appendChild: () => {} }),
    createElement: () => ({ id: '', className: '', innerHTML: '' })
  };

  const prevWindow = global.window;
  const prevDocument = global.document;
  const prevLang = global.currentLanguage;
  const prevI18n = global.i18n;
  const prevRender = global.renderReportScreen;

  try {
    global.document = fakeDocument;
    global.window = { print: () => {} };
    delete global.currentLanguage;
    global.i18n = {
      getLanguage: () => 'en',
      setLanguage: (lang, updateDOM, opts) => {
        calls.push({ lang, updateDOM, opts });
        fakeDocument.documentElement.lang = lang;
        fakeDocument.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      }
    };
    delete global.renderReportScreen;

    delete require.cache[require.resolve('../app/modules/reports/reports-ui.js')];
    const reportsUi = require('../app/modules/reports/reports-ui.js');
    reportsUi.exportReportToPdf({ id: 'case-12345678' }, 'ar');

    assert.deepStrictEqual(calls, [
      { lang: 'ar', updateDOM: false, opts: { persist: false } },
      { lang: 'en', updateDOM: false, opts: { persist: false } }
    ]);
    assert.strictEqual(fakeDocument.documentElement.lang, 'en');
    assert.strictEqual(fakeDocument.documentElement.dir, 'ltr');
    assert.strictEqual(global.currentLanguage, 'en');
  } finally {
    global.window = prevWindow;
    global.document = prevDocument;
    if (prevLang === undefined) delete global.currentLanguage;
    else global.currentLanguage = prevLang;
    global.i18n = prevI18n;
    global.renderReportScreen = prevRender;
  }
});

console.log(`\n🎉 ALL ${passed} SINGLE-SOURCE-OF-TRUTH lang/dir TESTS PASSED!`);
