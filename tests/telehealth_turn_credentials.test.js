/**
 * Test Suite: Ephemeral TURN Credentials & Audio/Phone Fallback
 */

'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const telehealth = require('../backend/telehealth-video-service');

// 1. Configured coturn TURN returns short-lived HMAC-SHA1 credentials
const now = 1766800000;
const secret = 'test-coturn-shared-secret';
const configured = telehealth.generateTurnCredentials({
  userId: 'patient_123',
  ttlSeconds: 1800,
  stunUrls: 'stun:stun.l.google.com:19302',
  turnUrls: 'turn:turn.healthvibes.app:3478?transport=udp,turns:turn.healthvibes.app:5349?transport=tcp',
  sharedSecret: secret,
  fallbackPhone: '+20212345678',
  nowUnixSec: now
});

assert.equal(configured.turnConfigured, true);
assert.equal(configured.warning, null);
assert.equal(configured.ttlSeconds, 1800);
assert.equal(configured.expiresAtUnix, now + 1800);
assert.equal(configured.iceServers.length, 2);

const turnEntry = configured.iceServers[1];
assert.ok(turnEntry.urls.includes('turn:turn.healthvibes.app:3478?transport=udp'));
assert.ok(turnEntry.urls.includes('turns:turn.healthvibes.app:5349?transport=tcp'));
assert.equal(turnEntry.username, `${now + 1800}:patient_123`);
const expectedCred = crypto.createHmac('sha1', secret).update(turnEntry.username).digest('base64');
assert.equal(turnEntry.credential, expectedCred);
assert.equal(configured.fallback.audioOnlySupported, true);
assert.equal(configured.fallback.phoneFallbackEnabled, true);
assert.equal(configured.fallback.fallbackPhone, '+20212345678');
assert.equal(configured.fallback.autoFallbackTimeoutMs, 10000);

// 2. Unconfigured TURN fails transparently (no hardcoded/fake credentials)
const unconfigured = telehealth.generateTurnCredentials({
  userId: 'patient_456',
  turnUrls: '',
  sharedSecret: '',
  fallbackPhone: ''
});
assert.equal(unconfigured.turnConfigured, false);
assert.ok(unconfigured.warning.includes('TURN_NOT_CONFIGURED'));
assert.equal(unconfigured.iceServers.length, 1);
assert.equal(unconfigured.fallback.phoneFallbackEnabled, false);

// 3. TTL is clamped safely to [300, 86400]
const clampedLow = telehealth.generateTurnCredentials({ userId: 'u1', ttlSeconds: 10, turnUrls: 'turn:x:3478', sharedSecret: secret });
assert.equal(clampedLow.ttlSeconds, 300);

console.log('ALL TELEHEALTH TURN CREDENTIALS TESTS PASSED');
