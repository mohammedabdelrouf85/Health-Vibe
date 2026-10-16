/**
 * Health Vibe AI - Universal SDK & Client Bridge
 * Standardized Exports for React, Next.js, Flutter Web, and Headless APIs
 */

const HealthVibeClient = require('./healthvibe-client');
const SecurityVault = require('./security-vault');
const CloudTelemetryBeacon = require('./cloud-telemetry');
const FastApiUiConnector = require('../app/modules/core/fastapi-ui-connector');
const ReactComponents = require('./react-components');
const ReactHooks = require('./react-hooks');

module.exports = {
  HealthVibeClient,
  FastApiUiConnector,
  SecurityVault,
  CloudTelemetryBeacon,
  ...ReactComponents,
  ...ReactHooks
};
