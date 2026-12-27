/**
 * Medical Profile Completion Screen Bilingual (AR / EN) i18n Parity Test
 * Verifies every data-i18n / data-i18n-placeholder profile.* key in app/index.html
 * exists in both ar.profile and en.profile in app/i18n.js, and en.profile contains
 * zero Arabic characters.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.resolve(__dirname, '../app/index.html'), 'utf8');
const { translations } = require('../app/i18n.js');

assert.ok(translations.ar.profile, 'Missing ar.profile namespace');
assert.ok(translations.en.profile, 'Missing en.profile namespace');

const arKeys = Object.keys(translations.ar.profile);
const enKeys = Object.keys(translations.en.profile);

arKeys.forEach((k) => {
  assert.ok(enKeys.includes(k), `Key profile.${k} missing in en catalog`);
  assert.ok(String(translations.ar.profile[k]).trim().length > 0, `Empty ar.profile.${k}`);
});
enKeys.forEach((k) => {
  assert.ok(arKeys.includes(k), `Key profile.${k} missing in ar catalog`);
  const enVal = String(translations.en.profile[k]).trim();
  assert.ok(enVal.length > 0, `Empty en.profile.${k}`);
  assert.ok(!/[\u0600-\u06FF]/.test(enVal), `Arabic character found in en.profile.${k}: "${enVal}"`);
});

const refs = [
  ...new Set(
    [...html.matchAll(/data-i18n(?:-placeholder|-title|-aria)?="profile\.([^"]+)"/g)].map((m) => m[1])
  )
];
assert.ok(refs.length >= 100, `Expected >=100 profile.* bindings, found ${refs.length}`);

refs.forEach((key) => {
  assert.ok(translations.ar.profile[key], `Referenced key ar.profile.${key} missing`);
  assert.ok(translations.en.profile[key], `Referenced key en.profile.${key} missing`);
});

console.log(`🎉 Profile i18n parity verified: ${arKeys.length} keys (ar/en 100%, zero Arabic in en.profile), ${refs.length} HTML bindings.`);
