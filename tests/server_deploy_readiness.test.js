/** The Cloud Functions entry point loads in production mode and refuses to run without its keys. */
const assert = require('assert');
const http = require('http');
const path = require('path');
const { spawn } = require('child_process');
const { GENERATED_KEYS, expandSecretBundles, missingServerKeys } = require('../backend/production-secrets');

const BACKEND = path.join(__dirname, '..', 'backend');
const keys = Object.fromEntries(GENERATED_KEYS.map((key) => [key, 'k'.repeat(64)]));

const env = { SERVER_KEYS: JSON.stringify({ ...keys, NODE_ENV: 'development' }), AUDIT_SALT: 's'.repeat(40) };
assert.equal(missingServerKeys({}).length, GENERATED_KEYS.length);
expandSecretBundles(env);
assert.deepEqual(missingServerKeys(env), []);
assert.equal(env.AUDIT_SALT, 's'.repeat(40), 'a value already set wins');
assert.equal(env.NODE_ENV, undefined, 'unknown keys are ignored');

// Clean environment: only what Cloud Functions would give.
function run(extra, code) {
  const childEnv = { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP,
    GCLOUD_PROJECT: 'health-vibes-a4b3b', ...extra };
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', code], { cwd: BACKEND, env: childEnv });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('error', reject);
    child.on('exit', (status) => {
      const line = out.split('\n').find((l) => l.startsWith('RESULT '));
      if (status !== 0 || !line) return reject(new Error(`exit ${status}\n${out.slice(-3000)}`));
      resolve(JSON.parse(line.slice(7)));
    });
  });
}

const probe = `
const fns = require('./index.js');
const http = require('http');
const server = http.createServer(require('express')().use((q, s) => fns.api(q, s))).listen(0, '127.0.0.1', async () => {
  const get = (p, headers = {}) => new Promise((done, fail) => http.get({ port: server.address().port, path: p,
    headers: { host: 'healthvibes.app', 'x-forwarded-proto': 'https', ...headers } }, (r) => {
    let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => done({ status: r.statusCode, origin: r.headers['access-control-allow-origin'], body: b.slice(0, 300) }));
  }).on('error', fail));
  const out = {
    names: Object.keys(fns).sort(),
    env: process.env.NODE_ENV,
    health: await get('/api/health', { origin: 'https://healthvibes.app' }),
    foreign: await get('/api/health', { origin: 'https://evil.example' }),
    noAttestation: await get('/api/doctor/verified-profile'),
    respiratory: await get('/api/respiratory/demo')
  };
  process.stdout.write('\\nRESULT ' + JSON.stringify(out) + '\\n', () => process.exit(0));
});`;

(async () => {
  const [ready, unconfigured] = await Promise.all([run({ SERVER_KEYS: JSON.stringify(keys) }, probe), run({}, probe)]);
  assert.deepEqual(ready.names, ['api', 'onDoctorApplicationCreated', 'onDoctorApplicationUpdated', 'onStorageFileFinalized', 'onUserCreated', 'processNotifications']);
  assert.equal(ready.env, 'production');
  assert.equal(ready.health.status, 200, ready.health.body);
  assert.equal(ready.health.origin, 'https://healthvibes.app');
  assert.notEqual(ready.foreign.origin, 'https://evil.example');
  assert.equal(ready.noAttestation.status, 401);
  assert.equal(ready.respiratory.status, 401, 'the respiratory API exists and is protected');
  assert.equal(unconfigured.health.status, 503, 'without its keys the API must not run');
  console.log('PASS: Cloud Functions entry point loads in production mode, allows healthvibes.app, and refuses to run without its keys.');
})().catch((error) => { console.error(error); process.exit(1); });
