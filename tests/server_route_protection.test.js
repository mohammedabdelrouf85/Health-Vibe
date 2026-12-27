/**
 * Checks that the routes which used to be open to anyone now refuse callers who cannot prove who they are,
 * and that uploads and shared reports are not trusted without evidence.
 */

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');

process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'test-verify-token';
delete process.env.WHATSAPP_APP_SECRET;
delete process.env.WEBHOOK_SECRET;

const app = require('../backend/server');
const authLockoutService = require('../backend/auth-lockout-service');
const { inspectFileContent } = require('../backend/upload-file-validation-service');

// No database here: the counters live in memory and the log writes are left out.
const recordFailedAttempt = authLockoutService.recordFailedAttempt;
authLockoutService.recordFailedAttempt = args => recordFailedAttempt({ ...args, db: null });

const server = http.createServer(app);
const as = (uid, role) => ({ 'x-test-uid': uid, 'x-test-role': role, 'x-test-email': `${uid}@example.com` });

function call(method, path, { headers = {}, body, raw } = {}) {
  const payload = raw !== undefined ? raw : (body === undefined ? undefined : JSON.stringify(body));
  return new Promise((resolve, reject) => {
    const req = http.request({
      port: server.address().port, method, path,
      headers: { ...(payload !== undefined ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}), ...headers }
    }, res => {
      let text = '';
      res.on('data', chunk => { text += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(text); } catch (e) { /* plain text answer */ }
        resolve({ status: res.statusCode, json, text });
      });
    });
    req.on('error', reject);
    req.end(payload);
  });
}

async function run() {
  // Anonymous callers are refused
  const locked = [
    ['POST', '/api/auth/admin/unlock', { target: 'someone@example.com' }],
    ['GET', '/api/auth/security-monitoring-logs'],
    ['POST', '/api/auth/record-attempt', { email: 'victim@example.com', success: true }],
    ['POST', '/api/external-gateway/email', { to: 'a@example.com', subject: 's', text: 't' }],
    ['POST', '/api/external-gateway/chat', { query: 'hello' }],
    ['POST', '/api/external-gateway/circuit-reset', { domain: 'email', providerId: 'x' }],
    ['POST', '/api/reports/html-to-pdf', { html: '<p>x</p>' }],
    ['POST', '/api/appointments/book', { doctorId: 'd', date: '2030-01-01', slotId: 's' }],
    ['POST', '/api/v1/appointments/book', { doctorId: 'd', date: '2030-01-01', slotId: 's' }]
  ];
  for (const [method, path, body] of locked) {
    assert.equal((await call(method, path, { body })).status, 401, `${path} must refuse an anonymous caller`);
  }

  // An ordinary account cannot use the owner and admin routes
  for (const [method, path, body] of [locked[0], locked[1], locked[3], locked[5]]) {
    assert.equal((await call(method, path, { body, headers: as('patient-1', 'patient') })).status, 403, `${path} must refuse a patient`);
  }

  // Reported failures cannot lock someone else's account
  authLockoutService._resetStateForTesting();
  for (let i = 0; i < 6; i += 1) {
    await call('POST', '/api/auth/record-attempt', { body: { email: 'victim@example.com', success: false } });
  }
  assert.equal(authLockoutService.checkLockout('victim@example.com', '203.0.113.9').locked, false, 'A stranger must not lock an account by its email');
  authLockoutService._resetStateForTesting();

  // Delivery webhook: refused with no configured secret, refused with a wrong one, accepted with the right one
  const delivery = { body: { messageId: 'm1' } };
  assert.equal((await call('POST', '/api/notifications/delivery-webhook', delivery)).status, 401);
  process.env.WEBHOOK_SECRET = 'delivery-secret';
  assert.equal((await call('POST', '/api/notifications/delivery-webhook', { ...delivery, headers: { 'x-webhook-secret': 'wrong' } })).status, 401);
  // No message id here, so a caller that passes the secret check gets 400 and nothing is written.
  assert.equal((await call('POST', '/api/notifications/delivery-webhook', { body: {}, headers: { 'x-webhook-secret': 'delivery-secret' } })).status, 400);

  // WhatsApp webhook: only Meta's signature over the exact body is accepted
  const event = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
  const sign = (body, secret) => ({ 'x-hub-signature-256': `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}` });
  assert.equal((await call('POST', '/api/bot/webhook', { raw: event, headers: sign(event, '') })).status, 401);
  process.env.WHATSAPP_APP_SECRET = 'app-secret';
  assert.equal((await call('POST', '/api/bot/webhook', { raw: event })).status, 401);
  assert.equal((await call('POST', '/api/bot/webhook', { raw: event, headers: sign(`${event} `, 'app-secret') })).status, 401);
  assert.equal((await call('POST', '/api/bot/webhook', { raw: event, headers: sign(event, 'app-secret') })).status, 200);
  const handshake = token => `/api/bot/webhook?hub.mode=subscribe&hub.verify_token=${token}&hub.challenge=123`;
  assert.equal((await call('GET', handshake('test-verify-token'))).text, '123');
  assert.equal((await call('GET', handshake('health_vibe_bot_verify_token'))).status, 403);

  // One booking route only
  const bookRoutes = app._router.stack.filter(layer => layer.route && [].concat(layer.route.path).includes('/api/appointments/book'));
  assert.equal(bookRoutes.length, 1, '/api/appointments/book must be registered once');

  // Uploads: ordinary files pass, scripts inside a PDF do not
  const pdf = body => inspectFileContent({ buffer: Buffer.from(`%PDF-1.4\n${body}`), fileName: 'lab.pdf', declaredMimeType: 'application/pdf' });
  assert.equal(pdf('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj').valid, true);
  assert.equal(pdf('<< /S /JavaScript /JS (app.alert(1)) >>').valid, false);
  assert.equal(pdf('<< /S /J#61vaScript >>').valid, false);
  assert.equal(pdf('<< /S /Launch /F (cmd.exe) >>').valid, false);
  assert.equal(pdf('X5O!P%@AP EICAR-STANDARD-ANTIVIRUS-TEST-FILE').valid, false);
}

server.listen(0, () => {
  run().then(() => {
    console.log('All server route protection tests passed.');
    process.exit(0);
  }).catch(err => {
    console.error(err);
    process.exit(1);
  });
});
