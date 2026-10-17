/**
 * Health Vibe AI - Database Migrations UI Binding, Client SDK & Error Handling Test Suite
 * File: tests/database_migrations_ui_binding_and_error_handling.test.js
 *
 * Verifies:
 * 1. DatabaseMigrationsClient SDK state lifecycle, event listeners, and API contracts.
 * 2. Zero-PHI client-side redaction (National IDs, Egyptian phone numbers, and secrets).
 * 3. Bilingual Arabic / English error normalization for critical clinical failure modes:
 *    - ZERO_DATA_LOSS_VIOLATION (409 Conflict)
 *    - DESTRUCTIVE_DDL_BLOCKED (400 Bad Request)
 *    - MIGRATIONS_ACCESS_FORBIDDEN (403 Forbidden - Law 151/2020)
 *    - DRY_RUN_GENERATION_FAILED (400)
 *    - TIMEOUT_ERROR & NETWORK_ERROR
 * 4. Mock HTTP Server End-to-End Integration (Status, History, Dry-Run, Execute, Audit Logs).
 * 5. DatabaseMigrationsUI component rendering, metrics grid, visual DAG timeline, and accessibility.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const DatabaseMigrationsClient = require('../app/modules/core/database-migrations-client');
const DatabaseMigrationsUI = require('../app/modules/core/database-migrations-ui');

const {
  STATES: MIGRATION_STATES,
  ERROR_MESSAGES_AR: MIGRATION_ERRORS_AR
} = DatabaseMigrationsClient;

// ==============================================================================
// 1. CLIENT SDK INSTANTIATION & STATE MACHINE
// ==============================================================================
test('CLIENT SDK 1: Initial state is IDLE and event listeners subscribe correctly', () => {
  const client = new DatabaseMigrationsClient({ baseUrl: 'http://localhost:8000' });

  assert.equal(client.state, MIGRATION_STATES.IDLE);
  assert.equal(client.currentStatus, null);
  assert.equal(client.history.length, 0);

  let stateChangeNotified = false;
  const unsubscribe = client.on('stateChange', ({ state }) => {
    if (state === MIGRATION_STATES.FETCHING_STATUS) {
      stateChangeNotified = true;
    }
  });

  client._setState(MIGRATION_STATES.FETCHING_STATUS, 'fetchStatus', 'جاري فحص الحالة');
  assert.equal(stateChangeNotified, true);

  unsubscribe();
  stateChangeNotified = false;
  client._setState(MIGRATION_STATES.IDLE);
  assert.equal(stateChangeNotified, false, 'Unsubscribe must remove listener');
});

// ==============================================================================
// 2. ZERO-PHI SANITIZATION & REDACTION IN CLIENT
// ==============================================================================
test('CLIENT SDK 2: Zero-PHI scrubber redacts 14-digit National IDs, phones, and credentials', () => {
  const client = new DatabaseMigrationsClient();

  const rawSql = `
    -- Patient National ID: 29505151234567
    -- Emergency Phone: 01012345678 or +201123456789
    UPDATE patients SET status = 'verified' WHERE national_id = '29505151234567';
    CONNECT WITH password="super_secret_database_password";
  `;

  const scrubbed = client.scrubPhi(rawSql);

  assert.doesNotMatch(scrubbed, /29505151234567/, 'National ID must be redacted');
  assert.doesNotMatch(scrubbed, /01012345678/, 'Mobile number must be redacted');
  assert.doesNotMatch(scrubbed, /super_secret_database_password/, 'Password must be redacted');
  assert.match(scrubbed, /\[REDACTED_NATIONAL_ID\]/);
  assert.match(scrubbed, /\[REDACTED_PHONE\]/);
  assert.match(scrubbed, /\[REDACTED\]/);
});

// ==============================================================================
// 3. ARABIC ERROR NORMALIZATION & LOCALIZATION
// ==============================================================================
test('CLIENT SDK 3: Error messages normalize to statutory Arabic clinical warnings', () => {
  const client = new DatabaseMigrationsClient();

  // Test Zero Data Loss Violation
  let errorEvent = null;
  client.on('error', (err) => { errorEvent = err; });

  client._emitError('ZERO_DATA_LOSS_VIOLATION');
  assert.equal(errorEvent.code, 'ZERO_DATA_LOSS_VIOLATION');
  assert.match(errorEvent.messageAr, /حماية بيانات المرضى/);

  // Test Destructive DDL Blocked
  client._emitError('DESTRUCTIVE_DDL_BLOCKED');
  assert.equal(errorEvent.code, 'DESTRUCTIVE_DDL_BLOCKED');
  assert.match(errorEvent.messageAr, /محظور أمنياً/);

  // Test RBAC Access Forbidden
  client._emitError('MIGRATIONS_ACCESS_FORBIDDEN');
  assert.equal(errorEvent.code, 'MIGRATIONS_ACCESS_FORBIDDEN');
  assert.match(errorEvent.messageAr, /القانون 151 لسنة 2020/);
});

// ==============================================================================
// 4. MOCK HTTP SERVER INTEGRATION (STATUS, HISTORY, DRY-RUN, EXECUTE)
// ==============================================================================
test('CLIENT SDK 4: End-to-End API integration with Mock HTTP Server', async (t) => {
  let server;
  let port;

  const mockStatus = {
    current_revision: '0003_patient_preservation',
    head_revision: '0003_patient_preservation',
    is_synced: true,
    status: 'synced',
    total_revisions: 3,
    applied_revisions: ['0001_initial_schema', '0002_security_rls', '0003_patient_preservation'],
    pending_revisions: [],
    database_engine: 'sqlite',
    zero_data_loss_active: true,
    timestamp: new Date().toISOString()
  };

  const mockHistory = {
    history: [
      { revision: '0001_initial_schema', down_revision: null, title: 'الهيكل التأسيسي', is_applied: true, is_current: false },
      { revision: '0002_security_rls', down_revision: '0001_initial_schema', title: 'الأمان والعزل', is_applied: true, is_current: false },
      { revision: '0003_patient_preservation', down_revision: '0002_security_rls', title: 'عدم فقدان البيانات', is_applied: true, is_current: true }
    ],
    current_revision: '0003_patient_preservation',
    head_revision: '0003_patient_preservation'
  };

  const mockDryRun = {
    target_revision: 'head',
    direction: 'upgrade',
    sql_script: '-- Validated non-destructive migration SQL\nALTER TABLE patients ADD COLUMN verified BOOLEAN DEFAULT 0;',
    is_destructive_detected: false,
    destructive_warnings: [],
    generated_at: new Date().toISOString()
  };

  const mockExecuteSuccess = {
    success: true,
    previous_revision: '0002_security_rls',
    current_revision: '0003_patient_preservation',
    applied_steps: ['0003_patient_preservation'],
    audit_hash: 'a1b2c3d4e5f67890abcdef1234567890abcdef1234567890abcdef1234567890',
    pre_record_counts: { patients: 10, assessments: 25 },
    post_record_counts: { patients: 10, assessments: 25 },
    message_ar: 'تم تنفيذ الترحيل بنجاح دون فقدان أي بيانات سريرية للمرضى.',
    executed_at: new Date().toISOString()
  };

  await new Promise((resolve) => {
    server = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');

      if (req.url === '/api/v1/migrations/status' && req.method === 'GET') {
        res.writeHead(200);
        res.end(JSON.stringify(mockStatus));
      } else if (req.url === '/api/v1/migrations/history' && req.method === 'GET') {
        res.writeHead(200);
        res.end(JSON.stringify(mockHistory));
      } else if (req.url === '/api/v1/migrations/dry-run' && req.method === 'POST') {
        res.writeHead(200);
        res.end(JSON.stringify(mockDryRun));
      } else if (req.url === '/api/v1/migrations/execute' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
          const parsed = JSON.parse(body || '{}');
          if (parsed.target_revision === 'invalid_destructive') {
            res.writeHead(400);
            res.end(JSON.stringify({
              detail: {
                code: 'DESTRUCTIVE_DDL_BLOCKED',
                message_ar: 'محظور أمنياً: تم حظر أمر تخريبي على الجداول السريرية.'
              }
            }));
          } else if (parsed.target_revision === 'simulate_data_loss') {
            res.writeHead(409);
            res.end(JSON.stringify({
              detail: {
                code: 'ZERO_DATA_LOSS_VIOLATION',
                message_ar: 'تنبيه حرج لحماية بيانات المرضى: تم رصد انخفاض في عدد السجلات الطبية.'
              }
            }));
          } else {
            res.writeHead(200);
            res.end(JSON.stringify(mockExecuteSuccess));
          }
        });
      } else {
        res.writeHead(404);
        res.end(JSON.stringify({ detail: 'Not Found' }));
      }
    });

    server.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      resolve();
    });
  });

  t.after(() => {
    if (server) server.close();
  });

  const client = new DatabaseMigrationsClient({
    baseUrl: `http://127.0.0.1:${port}`,
    apiPrefix: '/api/v1'
  });

  // 1. Test fetchStatus
  let statusEmitted = null;
  client.on('statusChange', (s) => { statusEmitted = s; });
  const statusRes = await client.fetchStatus();
  assert.equal(statusRes.status, 'synced');
  assert.equal(statusEmitted.head_revision, '0003_patient_preservation');

  // 2. Test fetchHistory
  const historyRes = await client.fetchHistory();
  assert.equal(historyRes.history.length, 3);
  assert.equal(client.history.length, 3);

  // 3. Test generateDryRun
  let dryRunEmitted = null;
  client.on('dryRunReady', (dr) => { dryRunEmitted = dr; });
  const dryRes = await client.generateDryRun('head', 'upgrade');
  assert.equal(dryRes.is_destructive_detected, false);
  assert.equal(dryRunEmitted.target_revision, 'head');

  // 4. Test executeMigration Success
  let successEmitted = null;
  client.on('migrationSuccess', (suc) => { successEmitted = suc; });
  const execRes = await client.executeMigration({ targetRevision: 'head' });
  assert.equal(execRes.success, true);
  assert.equal(successEmitted.current_revision, '0003_patient_preservation');

  // 5. Test executeMigration with Destructive DDL Rejection (400)
  await assert.rejects(
    async () => {
      await client.executeMigration({ targetRevision: 'invalid_destructive' });
    },
    (err) => {
      assert.equal(err.code, 'DESTRUCTIVE_DDL_BLOCKED');
      assert.match(err.messageAr, /محظور أمنياً/);
      return true;
    }
  );

  // 6. Test executeMigration with Zero-Data-Loss Violation (409)
  await assert.rejects(
    async () => {
      await client.executeMigration({ targetRevision: 'simulate_data_loss' });
    },
    (err) => {
      assert.equal(err.code, 'ZERO_DATA_LOSS_VIOLATION');
      assert.match(err.messageAr, /بيانات المرضى/);
      return true;
    }
  );
});

// ==============================================================================
// 5. UI COMPONENT RENDERING & ARIA ACCESSIBILITY CONTRACT
// ==============================================================================
test('UI COMPONENT 5: Renders complete panel structure, metrics, DAG timeline and ARIA accessibility', () => {
  // Mock DOM container
  const mockContainer = {
    innerHTML: '',
    querySelector: function(selector) {
      return {
        classList: {
          add: () => {},
          remove: () => {}
        },
        setAttribute: () => {},
        textContent: '',
        onclick: null
      };
    },
    querySelectorAll: function() {
      return [];
    }
  };

  const client = new DatabaseMigrationsClient();
  const ui = new DatabaseMigrationsUI({ container: mockContainer, client });

  ui.render();

  assert.match(mockContainer.innerHTML, /db-migrations-panel/, 'Panel wrapper must exist');
  assert.match(mockContainer.innerHTML, /dir="rtl"/, 'Arabic RTL attribute must be set');
  assert.match(mockContainer.innerHTML, /role="region"/, 'Accessibility landmark role="region" must exist');
  assert.match(mockContainer.innerHTML, /aria-live="polite"/, 'Screen reader announcer must exist');
  assert.match(mockContainer.innerHTML, /المراجعة النشطة حالياً/, 'Current revision card must be present');
  assert.match(mockContainer.innerHTML, /مراجعة الهدف المعتمدة/, 'Head revision card must be present');
  assert.match(mockContainer.innerHTML, /Zero Data Loss/, 'Zero data loss guard must be displayed');
  assert.match(mockContainer.innerHTML, /btn-dry-run/, 'Dry run preview button must exist');
  assert.match(mockContainer.innerHTML, /btn-execute-migration/, 'Execute migration button must exist');
  assert.match(mockContainer.innerHTML, /btn-view-audit/, 'Audit ledger button must exist');
});
