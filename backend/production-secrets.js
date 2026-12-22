/**
 * Server secrets. One Firebase secret (SERVER_KEYS) holds every key as JSON, and
 * SMTP_CONFIG holds the mail login. Both are created by scripts/setup_server_secrets.js.
 *
 * Several services fall back to a key written in the source code when theirs is
 * missing. The source is on GitHub, so production must refuse to run on those.
 */
const GENERATED_KEYS = Object.freeze([
  'AUDIT_SALT',
  'ENCRYPTION_MASTER_KEY',
  'HMAC_SIGNING_SECRET',
  'JWT_SECRET',
  'OTP_HASH_SECRET',
  'REPORT_LINK_SIGNING_KEY',
  'REPORT_SIGNING_KEY',
  'REPORT_SIGNING_SECRET',
  'STORAGE_SIGNING_KEY',
  'TELEHEALTH_TOKEN_SECRET',
  'WEBHOOK_SECRET',
  'WHATSAPP_WEBHOOK_VERIFY_TOKEN'
]);
const SMTP_KEYS = Object.freeze(['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']);
const SECRET_BUNDLES = Object.freeze({ SERVER_KEYS: GENERATED_KEYS, SMTP_CONFIG: SMTP_KEYS });

/** Copies known keys from the JSON secrets into env. Values already set win. */
function expandSecretBundles(env = process.env) {
  for (const [bundle, keys] of Object.entries(SECRET_BUNDLES)) {
    if (!env[bundle]) continue;
    let values;
    try {
      values = JSON.parse(env[bundle]);
    } catch (_) {
      console.error(`[SECRETS] ${bundle} is not valid JSON.`);
      continue;
    }
    for (const key of keys) {
      if (!env[key] && values && values[key]) env[key] = String(values[key]);
    }
  }
}

function missingServerKeys(env = process.env) {
  return GENERATED_KEYS.filter((key) => String(env[key] || '').length < 32);
}

module.exports = { GENERATED_KEYS, SMTP_KEYS, SECRET_BUNDLES, expandSecretBundles, missingServerKeys };
