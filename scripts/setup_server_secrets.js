/**
 * Creates the server secrets in Firebase. Run it yourself, in a terminal:
 *   node scripts/setup_server_secrets.js
 * Keys are generated here and go straight to Firebase: never printed or saved to disk.
 */
const crypto = require('crypto');
const path = require('path');
const readline = require('readline');
const { spawnSync } = require('child_process');
const { GENERATED_KEYS } = require('../backend/production-secrets');

const ENV_PROJECTS = {
  production: 'health-vibes-a4b3b',
  staging: 'health-vibes-staging'
};

function resolveProject(args = process.argv.slice(2)) {
  for (const arg of args) {
    if (arg.startsWith('--project=')) return arg.split('=')[1].trim();
    if (arg.startsWith('--env=')) {
      const env = arg.split('=')[1].toLowerCase().trim();
      if (!ENV_PROJECTS[env]) throw new Error(`Unknown env "${env}". Use staging or production.`);
      return ENV_PROJECTS[env];
    }
  }
  return ENV_PROJECTS.production;
}

const PROJECT = resolveProject();
const FIREBASE = path.join(__dirname, '..', 'node_modules', 'firebase-tools', 'lib', 'bin', 'firebase.js');

function firebase(args, input) {
  return spawnSync(process.execPath, [FIREBASE, ...args, '--project', PROJECT], { input, encoding: 'utf8' });
}

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
    if (hidden) rl._writeToOutput = () => {};
  });
}

/** 'yes' | 'no'. Throws when Firebase cannot say, so existing keys are never replaced by mistake. */
function secretExists(name) {
  const result = firebase(['functions:secrets:get', name]);
  const output = `${result.stdout}${result.stderr}`;
  if (result.status === 0) return true;
  if (/404|not found/i.test(output)) return false;
  throw new Error(`Could not check ${name}:\n${output.trim()}`);
}

function save(name, value) {
  const result = firebase(['functions:secrets:set', name, '--data-file', '-', '--force'], JSON.stringify(value));
  if (result.status !== 0) throw new Error(`Could not save ${name}:\n${result.stderr || result.stdout}`);
  console.log(`Saved ${name}.`);
}

async function main() {
  if (secretExists('SERVER_KEYS')) {
    console.log('SERVER_KEYS already exists. Keeping it: new keys would break signed reports and encrypted data.');
  } else {
    save('SERVER_KEYS', Object.fromEntries(GENERATED_KEYS.map((key) => [key, crypto.randomBytes(32).toString('hex')])));
  }
  if (secretExists('SMTP_CONFIG') && (await ask('SMTP_CONFIG already exists. Replace it? (y/N) ')).toLowerCase() !== 'y') return;
  const smtp = {
    SMTP_HOST: await ask('SMTP host (for example smtp.gmail.com): '),
    SMTP_PORT: await ask('SMTP port (587 or 465): '),
    SMTP_USER: await ask('SMTP user: '),
    SMTP_PASS: await ask('SMTP password (hidden; for Gmail use an app password): ', true),
    SMTP_FROM: await ask('Sender address: ')
  };
  const empty = Object.keys(smtp).filter((key) => !smtp[key]);
  if (empty.length) throw new Error(`Nothing saved. Empty: ${empty.join(', ')}`);
  save('SMTP_CONFIG', smtp);
}

if (require.main === module) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
