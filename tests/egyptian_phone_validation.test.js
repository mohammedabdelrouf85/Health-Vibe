/**
 * Egyptian Phone Format & Validation Regression Test
 * Ensures placeholders default to 01XXXXXXXXX, zero Saudi 05XXXXXXXX examples remain,
 * and Validation.validatePhone() enforces Egyptian mobile format (010/011/012/015) by default.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.resolve(__dirname, '../app/index.html'), 'utf8');
const { validatePhone } = require('../app/modules/core/validation.js');

// 1. No Saudi placeholders remain
assert.ok(!/05X{4,}|5XXXXXXXX|\+966/i.test(html), 'Found Saudi phone placeholder/prefix in app/index.html');
assert.ok(html.includes('id="profilePhone" type="tel" placeholder="01XXXXXXXXX"'));
assert.ok(html.includes('id="accountRecoveryContact" placeholder="01XXXXXXXXX"'));
assert.ok(html.includes('placeholder="+201001234567"'));

// 2. Valid Egyptian numbers pass (local, Arabic-Indic, +20, 0020)
['01012345678', '01112345678', '01212345678', '01512345678', '+201012345678', '00201112345678', '٠١٠١٢٣٤٥٦٧٨', '010 1234 5678'].forEach((n) => {
  assert.strictEqual(validatePhone(n), true, `Expected valid Egyptian number: ${n}`);
});

// 3. Saudi & invalid prefixes fail by default
['0512345678', '+966512345678', '01312345678', '0101234567', '010123456789', 'abc'].forEach((n) => {
  assert.strictEqual(validatePhone(n), false, `Expected invalid under default EG rule: ${n}`);
});

// 4. International numbers accepted when explicitly opted in
assert.strictEqual(validatePhone('+966512345678', { allowInternational: true }), true);
assert.strictEqual(validatePhone('+447700900123', { country: 'GB' }), true);

console.log('🎉 Egyptian phone placeholder & validation tests passed!');
