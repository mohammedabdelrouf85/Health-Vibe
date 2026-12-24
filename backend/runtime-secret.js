/**
 * Health Vibe AI - Runtime signing secrets
 *
 * Reads a signing secret from the environment. When none is configured it
 * returns a random value created for this process, never a constant from the
 * source code: anyone who can read the repository could otherwise sign tokens.
 * Tokens signed with the random value stop working after a restart, so
 * production should set one of the named variables.
 */

'use strict';

const crypto = require('crypto');

function runtimeSecret(...envNames) {
  for (const name of envNames) {
    const value = process.env[name];
    if (value && value.trim()) return value;
  }
  if (process.env.NODE_ENV === 'production') {
    console.warn(`[SECRETS] ${envNames[0]} is not set; using a random value for this process.`);
  }
  return crypto.randomBytes(32).toString('hex');
}

module.exports = { runtimeSecret };
