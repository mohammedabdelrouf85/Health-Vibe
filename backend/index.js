/**
 * Health Vibe AI - Firebase Cloud Functions entry point
 *
 * - `api`: the Express API behind the hosting rewrite /api/**
 * - `processNotifications`: sends queued emails and reminders
 * - Auth, Firestore and Storage triggers from ./functions
 */

const FIREBASE_ENVIRONMENTS = { 'health-vibes-a4b3b': 'production', 'health-vibes-staging': 'staging' };

// Cloud Functions does not promise NODE_ENV. Without this, the server would start
// in development mode and look for local emulators.
const projectId = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;
if (process.env.FUNCTIONS_EMULATOR !== 'true' && FIREBASE_ENVIRONMENTS[projectId]) {
  process.env.NODE_ENV = FIREBASE_ENVIRONMENTS[projectId];
}

const { SECRET_BUNDLES, expandSecretBundles, missingServerKeys } = require('./production-secrets');
expandSecretBundles(); // before ./server: its services read their keys while loading

const { onRequest } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const app = require('./server');
const cloudTriggers = require('./functions/index');

const isLocal = !['production', 'staging'].includes(process.env.NODE_ENV);
const secrets = isLocal ? [] : Object.keys(SECRET_BUNDLES);

function serverKeysReady() {
  const missing = isLocal ? [] : missingServerKeys();
  if (missing.length) console.error('[SECRETS] Refusing to run. Missing or short keys:', missing.join(', '));
  return missing.length === 0;
}

// One instance: one-time codes, rate limits and sessions are kept in memory.
exports.api = onRequest({
  region: 'us-central1',
  memory: '1GiB',
  timeoutSeconds: 60,
  concurrency: 80,
  maxInstances: 1,
  secrets
}, (req, res) => {
  if (!serverKeysReady()) {
    return res.status(503).json({ error: 'SERVER_NOT_CONFIGURED', message: 'The service is not available yet.' });
  }
  return app(req, res);
});

exports.processNotifications = onSchedule({
  schedule: 'every 5 minutes',
  region: 'us-central1',
  memory: '1GiB',
  maxInstances: 1,
  secrets
}, async () => {
  if (!serverKeysReady()) return;
  const admin = require('firebase-admin');
  await app.notificationService.processNotificationQueue(admin.firestore(), { strictSmtp: true });
});

exports.onUserCreated = cloudTriggers.onUserCreated;
exports.onDoctorApplicationUpdated = cloudTriggers.onDoctorApplicationUpdated;
exports.onDoctorApplicationCreated = cloudTriggers.onDoctorApplicationCreated;
exports.onStorageFileFinalized = cloudTriggers.onStorageFileFinalized;
