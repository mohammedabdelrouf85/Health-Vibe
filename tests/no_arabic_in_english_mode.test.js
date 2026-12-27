/**
 * Automated Guard Test: Zero Arabic text in English mode.
 * Verifies:
 * 1. Every string across ALL namespaces in translations.en has ZERO Arabic characters.
 * 2. 100% ar/en key parity for the `hints` namespace.
 * 3. Every `data-i18n*` reference in app/index.html for `landing`, `profile`,
 *    `history`, `appointments`, `feedback`, and `hints` resolves to pure English.
 * 4. Zero unbound Arabic badges ("نشطة"), placeholders, titles, or aria-labels
 *    remain inside the core patient screens and key modals.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.resolve(__dirname, '../app/index.html'), 'utf8');
const { I18nEngine, translations } = require('../app/i18n.js');

const ARABIC_RE = /[\u0600-\u06FF]/;
const engine = new I18nEngine({ defaultLanguage: 'en' });
engine.setLanguage('en', false);

// 1. Check ALL namespaces in translations.en for any stray Arabic character
let leakedEnKeys = [];
Object.keys(translations.en).forEach((ns) => {
  Object.keys(translations.en[ns]).forEach((k) => {
    const val = translations.en[ns][k];
    if (typeof val === 'string' && ARABIC_RE.test(val)) {
      leakedEnKeys.push(`${ns}.${k}: "${val}"`);
    }
  });
});
assert.strictEqual(
  leakedEnKeys.length,
  0,
  `Arabic characters found in translations.en:\n${leakedEnKeys.join('\n')}`
);

// 2. Verify 100% parity on hints namespace
const arHints = Object.keys(translations.ar.hints || {});
const enHints = Object.keys(translations.en.hints || {});
assert.ok(arHints.length >= 60, 'Expected >=60 keys in hints namespace');
arHints.forEach((k) => assert.ok(enHints.includes(k), `Missing en.hints.${k}`));
enHints.forEach((k) => assert.ok(arHints.includes(k), `Missing ar.hints.${k}`));

// 3. Verify every data-i18n* ref for tracked namespaces resolves cleanly in English with 0 Arabic
const trackedNs = ['landing', 'profile', 'history', 'appointments', 'feedback', 'hints'];
const attrRegex = new RegExp(`data-i18n(?:-placeholder|-title|-aria|-html|-value)?="((?:${trackedNs.join('|')})\\.[^"]+)"`, 'g');
const refs = [...new Set([...html.matchAll(attrRegex)].map((m) => m[1]))];
assert.ok(refs.length >= 250, `Expected >=250 tracked i18n bindings, found ${refs.length}`);

refs.forEach((ref) => {
  const translated = engine.t(ref);
  assert.notStrictEqual(translated, ref, `Untranslated key in HTML: ${ref}`);
  assert.ok(!ARABIC_RE.test(translated), `Arabic leaked in English translation for ${ref}: "${translated}"`);
});

// 4. Scan core patient screens & key badges/placeholders for any unbound Arabic attribute
const coreScreens = [
  'screen-patient',
  'screen-consent',
  'screen-assessment',
  'screen-pending',
  'screen-history',
  'screen-appointments',
  'screen-feedback',
  'screen-assistant'
];

let unboundAttrCount = 0;
coreScreens.forEach((screenId) => {
  const start = html.indexOf(`<section id="${screenId}"`);
  assert.ok(start !== -1, `Missing section ${screenId}`);
  const nextSec = html.indexOf('<section id="screen-', start + 10);
  const end = nextSec !== -1 ? nextSec : html.indexOf('</body>', start);
  const chunk = html.slice(start, end);

  for (const tag of chunk.matchAll(/<(?:input|textarea|button|span|label|div|aside|article|option)[^>]*>/g)) {
    const t = tag[0];
    if (/placeholder="[^"]*[\u0600-\u06FF][^"]*"/.test(t) && !t.includes('data-i18n-placeholder')) {
      unboundAttrCount++;
      console.error(`Unbound Arabic placeholder in ${screenId}: ${t}`);
    }
    if (/title="[^"]*[\u0600-\u06FF][^"]*"/.test(t) && !t.includes('data-i18n-title')) {
      unboundAttrCount++;
      console.error(`Unbound Arabic title in ${screenId}: ${t}`);
    }
    if (/aria-label="[^"]*[\u0600-\u06FF][^"]*"/.test(t) && !t.includes('data-i18n-aria')) {
      unboundAttrCount++;
      console.error(`Unbound Arabic aria-label in ${screenId}: ${t}`);
    }
  }
});

// Verify active ("نشطة") badges are bound to data-i18n
assert.ok(html.includes('id="scalingBackendCountLabel" class="pill success" style="font-size: var(--font-size-label, 12px);" data-i18n="hints.backendReplicasActive"'));
assert.ok(html.includes('id="scalingMlCountLabel" class="pill success" style="font-size: var(--font-size-label, 12px);" data-i18n="hints.mlReplicasActive"'));
assert.ok(html.includes('id="catalogKpiGovs" data-i18n="hints.govsActive27"'));
assert.ok(html.includes('value="active" data-i18n="hints.activeConsent"'));

assert.strictEqual(unboundAttrCount, 0, `Found ${unboundAttrCount} unbound Arabic attributes in core screens`);

console.log(`🎉 Zero Arabic in English mode verified! (${refs.length} bindings, 0 leaks in translations.en, 0 unbound attributes in ${coreScreens.length} core screens)`);
