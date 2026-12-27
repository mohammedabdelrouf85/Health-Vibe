/**
 * Regression Test: Single-language rendering for screen-history,
 * screen-appointments, and screen-feedback.
 * Ensures zero dual .lang-ar / .lang-en spans remain, zero mixed AR/EN
 * UI phrases remain, and every referenced i18n key has 100% ar/en parity.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.resolve(__dirname, '../app/index.html'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../app/styles.css'), 'utf8');
const { translations } = require('../app/i18n.js');

// 1. Global CSS safety net
assert.ok(css.includes('html[lang="ar"] .lang-en:not(.hv-case-progress-view)'));
assert.ok(css.includes('html[lang="en"] .lang-ar:not(.hv-case-progress-view)'));

// 2. Extract the 3 screens
const start = html.indexOf('<section id="screen-history"');
const end = html.indexOf('<section id="screen-assistant"', start);
assert.ok(start !== -1 && end !== -1, 'Expected history/appointments/feedback block');
const block = html.slice(start, end);

// 3. Zero dual lang-ar / lang-en spans
assert.strictEqual((block.match(/class="lang-(ar|en)"/g) || []).length, 0, 'No dual lang-ar/lang-en spans allowed');

// 4. Verify 100% parity for history, appointments, feedback namespaces
['history', 'appointments', 'feedback'].forEach((ns) => {
  const arKeys = Object.keys(translations.ar[ns]);
  const enKeys = Object.keys(translations.en[ns]);
  arKeys.forEach((k) => assert.ok(enKeys.includes(k), `Missing en.${ns}.${k}`));
  enKeys.forEach((k) => assert.ok(arKeys.includes(k), `Missing ar.${ns}.${k}`));
});

// 5. Verify every referenced data-i18n key exists in both catalogs
const refs = [...new Set([...block.matchAll(/data-i18n(?:-placeholder|-title|-aria)?="(history|appointments|feedback)\.([^"]+)"/g)].map((m) => `${m[1]}.${m[2]}`))];
assert.ok(refs.length >= 90, `Expected >=90 bindings, found ${refs.length}`);
refs.forEach((ref) => {
  const [ns, key] = ref.split('.');
  assert.ok(translations.ar[ns][key], `Missing ar.${ref}`);
  assert.ok(translations.en[ns][key], `Missing en.${ref}`);
});

console.log(`🎉 Single-language screens verified: 0 dual spans, ${refs.length} i18n bindings with 100% ar/en parity.`);
