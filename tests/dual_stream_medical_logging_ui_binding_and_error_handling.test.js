/**
 * Test Suite: Dual-Stream Medical Logging UI Binding, Progress State & Error Handling
 * Benchmarked to Docus AI Medical Platform UX Guidelines & Egyptian Law 151/2020
 *
 * Verifies:
 * 1. DOM layout and element completeness in app/index.html (Console card, badges, banners, benchmarks, emergency notice).
 * 2. Script inclusion of modules/core/clinical-logging-client.js in app/index.html.
 * 3. ClinicalLoggingClient stage transitions and stage listener notification.
 * 4. Error normalization and Arabic error mapping (LOGGING_ERROR_MESSAGES_AR).
 * 5. Sanitized error simulation returning secure incident reference code [err_sec_...] without leaking PHI.
 * 6. Live Mock HTTP Server integration verifying fetchComplianceStatus and Merkle chain verification.
 * 7. Verification of app/app.js controller operations exposed on window.
 */

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');

const {
  ClinicalLoggingClient,
  CLINICAL_LOGGING_STAGES,
  LOGGING_ERROR_MESSAGES_AR
} = require('../app/modules/core/clinical-logging-client');

test('UI Binding: HTML structure contains all required dual-stream logging console elements', () => {
  const indexHtml = fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8');

  const requiredElementIds = [
    'dualStreamLoggingConsoleCard',
    'dualStreamStatusBadge',
    'clinicalVaultChainBadge',
    'scrubbedFieldsCountBadge',
    'btnCheckComplianceLogging',
    'btnSimulateSanitizedError',
    'btnInspectAuditVault',
    'loggingProgressBanner',
    'loggingProgressStage',
    'loggingProgressDetail',
    'loggingErrorBanner',
    'loggingErrorMessage',
    'loggingErrorIncidentRef',
    'loggingEmergencyNotice',
    'loggingResultsCard',
    'opsStreamStatusVal',
    'vaultRecordCountVal',
    'scrubbedFieldsVal',
    'vaultAlgorithmVal',
    'loggingBenchmarkList'
  ];

  for (const elId of requiredElementIds) {
    assert.ok(
      indexHtml.includes(`id="${elId}"`),
      `app/index.html must contain element with id="${elId}"`
    );
  }

  // Verify script tag inclusion
  assert.ok(
    indexHtml.includes('modules/core/clinical-logging-client.js'),
    'app/index.html must include script tag for modules/core/clinical-logging-client.js'
  );
});

test('Client SDK: Stage transitions and stage listener notifications', () => {
  const client = new ClinicalLoggingClient();
  const recordedStages = [];

  const unsubscribe = client.onStageChange((stage, detail) => {
    recordedStages.push({ stage, detail });
  });

  assert.equal(client.stage, CLINICAL_LOGGING_STAGES.IDLE);

  client.setStage(CLINICAL_LOGGING_STAGES.FETCHING_STATUS, 'Checking compliance...');
  client.setStage(CLINICAL_LOGGING_STAGES.VERIFYING_CHAIN, 'Checking Merkle chain...');
  client.setStage(CLINICAL_LOGGING_STAGES.IDLE, 'Complete');

  assert.equal(recordedStages.length, 3);
  assert.equal(recordedStages[0].stage, CLINICAL_LOGGING_STAGES.FETCHING_STATUS);
  assert.equal(recordedStages[1].stage, CLINICAL_LOGGING_STAGES.VERIFYING_CHAIN);
  assert.equal(recordedStages[2].stage, CLINICAL_LOGGING_STAGES.IDLE);

  unsubscribe();
  client.setStage(CLINICAL_LOGGING_STAGES.ERROR, 'Should not record');
  assert.equal(recordedStages.length, 3, 'Unsubscribe must stop further callbacks');
});

test('Client SDK: Error normalization and Arabic localized error mapping', () => {
  assert.ok(LOGGING_ERROR_MESSAGES_AR.ZERO_PHI_VIOLATION.includes('تنبيه أمني'));
  assert.ok(LOGGING_ERROR_MESSAGES_AR.CHAIN_TAMPERED.includes('Merkle Hash Discrepancy'));
  assert.ok(LOGGING_ERROR_MESSAGES_AR.DPO_AUTH_REQUIRED.includes('القانون 151'));
  assert.ok(LOGGING_ERROR_MESSAGES_AR.INCIDENT_SANITIZED.includes('برمز مرجعي مشفر'));
});

test('Client SDK: Error simulation produces secure incident ref and strips clinical PHI', () => {
  const client = new ClinicalLoggingClient();

  const result = client.simulateClinicalErrorSanitizationTest({
    symptom: 'أزمة قلبية حادة مع ضيق تنفس شديد',
    nationalId: '29801011234567'
  });

  assert.equal(result.success, false);
  assert.ok(result.errorRef.startsWith('err_sec_'), 'Must produce err_sec_ prefix');
  assert.ok(!result.sanitizedOpsMessage.includes('29801011234567'), 'Must not contain national ID');
  assert.ok(!result.sanitizedOpsMessage.includes('أزمة قلبية'), 'Must not contain acute diagnosis');
  assert.ok(result.sanitizedOpsMessage.includes('[REDACTED_NATIONAL_ID]'));
  assert.ok(result.sanitizedOpsMessage.includes('[REDACTED_DIAGNOSIS]'));
  assert.equal(result.emergencyHotline, '123', 'Must provide direct Egyptian 123 emergency hotline');
  assert.equal(client.stage, CLINICAL_LOGGING_STAGES.ERROR_SIMULATED);
});

test('Client SDK: formatAuditEntryArabic localizes action types properly', () => {
  const client = new ClinicalLoggingClient();

  const triageEntry = {
    sequence: 4,
    actionType: 'AI_CLINICAL_TRIAGE_RUN',
    timestamp: '2026-10-18T16:30:00.000Z'
  };
  const formattedTriage = client.formatAuditEntryArabic(triageEntry);
  assert.ok(formattedTriage.includes('سجل #4'));
  assert.ok(formattedTriage.includes('إجراء فرز ذكي سريري لمريض'));
  assert.ok(formattedTriage.includes('AES-256-GCM + Merkle'));

  const rxEntry = {
    sequence: 5,
    actionType: 'PRESCRIPTION_DISPATCHED',
    timestamp: '2026-10-18T16:35:00.000Z'
  };
  const formattedRx = client.formatAuditEntryArabic(rxEntry);
  assert.ok(formattedRx.includes('سجل #5'));
  assert.ok(formattedRx.includes('إصدار وتوثيق وصفة علاجية مشفرة'));
});

test('UI Integration: Mock HTTP Server verifies fetchComplianceStatus and live verification', async () => {
  const server = http.createServer((req, res) => {
    if (req.url === '/api/compliance/logging/status' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        timestamp: new Date().toISOString(),
        dualStreamActive: true,
        technicalOpsStream: {
          status: 'ACTIVE_ZERO_PHI',
          logsEmitted: 105,
          scrubbedFieldsCount: 12
        },
        clinicalAuditVault: {
          status: 'CHAIN_INTACT',
          isValid: true,
          recordCount: 48,
          headHash: 'aabbcc112233',
          encryptionAlgorithm: 'AES-256-GCM'
        },
        statutoryFramework: [
          'Egyptian Personal Data Protection Law No. 151 of 2020',
          'HIPAA § 164.312(b)'
        ]
      }));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise(resolve => server.listen(0, resolve));
  const port = server.address().port;

  const client = new ClinicalLoggingClient({
    apiBaseUrl: `http://localhost:${port}`
  });

  const status = await client.fetchComplianceStatus();
  assert.equal(status.success, true);
  assert.equal(status.technicalOpsStream.status, 'ACTIVE_ZERO_PHI');
  assert.equal(status.clinicalAuditVault.status, 'CHAIN_INTACT');

  const verification = await client.verifyChainIntegrityLive();
  assert.equal(verification.isValid, true);
  assert.equal(verification.status, 'CHAIN_INTACT');
  assert.equal(verification.recordCount, 48);

  await new Promise(resolve => server.close(resolve));
});

test('UI Controller: app/app.js exposes required clinical logging operations on window', () => {
  const appJsPath = path.resolve(__dirname, '../app/app.js');
  assert.ok(fs.existsSync(appJsPath));

  const content = fs.readFileSync(appJsPath, 'utf8');

  const requiredWindowBindings = [
    'window.getClinicalLoggingClient',
    'window.refreshClinicalLoggingStatus',
    'window.simulateClinicalErrorSanitizationTest',
    'window.inspectClinicalAuditVault',
    'window.dismissClinicalLoggingError'
  ];

  for (const binding of requiredWindowBindings) {
    assert.ok(
      content.includes(binding),
      `app/app.js must define and expose ${binding}`
    );
  }
});
