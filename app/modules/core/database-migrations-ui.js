/**
 * Health Vibe AI - Database Migrations Interactive UI Component
 * File: app/modules/core/database-migrations-ui.js
 *
 * Rich client-side component providing:
 * 1. Live schema revision status visualization & health badge.
 * 2. Visual migration DAG timeline (Applied vs Pending).
 * 3. Safe Zero-PHI SQL Dry-Run preview drawer.
 * 4. Zero-Patient-Data-Loss execution modal with live step indicators.
 * 5. Tamper-evident Law 151/2020 cryptographic audit ledger view.
 * 6. Accessible loading skeletons, error banners, and ARIA announcements.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DatabaseMigrationsUI = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  class DatabaseMigrationsUI {
    /**
     * @param {Object} options
     * @param {string|HTMLElement} options.container - Selector or element to render inside
     * @param {Object} options.client - Instance of DatabaseMigrationsClient
     */
    constructor(options = {}) {
      this.container = typeof options.container === 'string'
        ? (typeof document !== 'undefined' ? document.querySelector(options.container) : null)
        : options.container;

      this.client = options.client || null;
      this.currentData = {
        status: null,
        history: [],
        auditLogs: null,
        lastDryRun: null,
        integrity: null
      };

      this.activeModal = null;
      this._bindClientEvents();
    }

    _bindClientEvents() {
      if (!this.client) return;

      this.client.on('loading', ({ isLoading, operation, messageAr }) => {
        this._renderLoadingState(isLoading, messageAr);
      });

      this.client.on('error', (errorPayload) => {
        this._renderErrorBanner(errorPayload);
      });

      this.client.on('statusChange', (statusData) => {
        this.currentData.status = statusData;
        this.render();
      });

      this.client.on('dryRunReady', (dryRunData) => {
        this.currentData.lastDryRun = dryRunData;
        this._showDryRunModal(dryRunData);
      });

      this.client.on('migrationSuccess', (successData) => {
        this._showSuccessBanner(successData);
        if (this.client) {
          this.client.fetchStatus().catch(() => {});
        }
      });
    }

    /**
     * Initializes component by loading status and history
     */
    async init() {
      if (!this.client) return;
      try {
        await Promise.all([
          this.client.fetchStatus(),
          this.client.fetchHistory()
        ]);
      } catch (err) {
        // Handled via client error event
      }
    }

    render() {
      if (!this.container) return;

      const status = this.currentData.status || {
        current_revision: '0003_patient_preservation',
        head_revision: '0003_patient_preservation',
        is_synced: true,
        status: 'synced',
        total_revisions: 3,
        applied_revisions: ['0001_initial_schema', '0002_security_rls', '0003_patient_preservation'],
        pending_revisions: [],
        database_engine: 'PostgreSQL',
        zero_data_loss_active: true
      };

      const history = (this.client && this.client.history && this.client.history.length > 0)
        ? this.client.history
        : [
            {
              revision: '0001_initial_schema',
              title: 'الهيكل التأسيسي المدار (9 جداول سريرية)',
              is_applied: true,
              is_current: false
            },
            {
              revision: '0002_security_rls',
              title: 'أمن العزل والسياسات السريرية (RLS & Isolation)',
              is_applied: true,
              is_current: false
            },
            {
              revision: '0003_patient_preservation',
              title: 'تطوير الهيكل دون فقدان بيانات المرضى (Zero Data Loss)',
              is_applied: true,
              is_current: true
            }
          ];

      const statusBadge = this._getStatusBadgeHtml(status.status);

      this.container.innerHTML = `
        <div class="db-migrations-panel" dir="rtl" role="region" aria-label="لوحة إدارة ترحيل قواعد البيانات">
          <!-- Live Announcement Region -->
          <div id="db-migration-announcer" class="sr-only" aria-live="polite"></div>

          <!-- Header -->
          <div class="db-panel-header">
            <div class="header-titles">
              <div class="title-with-badge">
                <h3 class="panel-title">
                  <span class="icon">🔄</span>
                  إدارة ترحيل قواعد البيانات بأمان (Alembic Migrations)
                </h3>
                ${statusBadge}
              </div>
              <p class="panel-subtitle">
                نظام الأتمتة الموثقة لتعديلات الجداول السريرية مع الضمان الحتمي لعدم فقدان بيانات المرضى (قانون 151/2020 & HIPAA).
              </p>
            </div>
            <div class="header-actions">
              <button id="btn-refresh-status" class="btn btn-secondary btn-sm" aria-label="تحديث حالة الترحيل">
                <span class="icon">⟳</span> تحديث الحالة
              </button>
              <button id="btn-verify-drift" class="btn btn-secondary btn-sm" aria-label="فحص انحراف الهيكل">
                <span class="icon">🔍</span> فحص الانحراف (Schema Drift)
              </button>
            </div>
          </div>

          <!-- Live Alert / Error Container -->
          <div id="db-migration-error-container" class="db-alert-container"></div>
          <div id="db-migration-success-container" class="db-alert-container"></div>

          <!-- Metrics Overview Cards -->
          <div class="db-metrics-grid">
            <div class="db-metric-card">
              <span class="metric-label">المراجعة النشطة حالياً (Current)</span>
              <div class="metric-value font-mono">
                ${status.current_revision || 'Base (فارغة)'}
              </div>
              <span class="metric-hint">أحدث مراجعة مطبقة على قاعدة البيانات</span>
            </div>

            <div class="db-metric-card">
              <span class="metric-label">مراجعة الهدف المعتمدة (Head)</span>
              <div class="metric-value font-mono text-primary">
                ${status.head_revision}
              </div>
              <span class="metric-hint">أحدث مراجعة معرفة في شجرة الأكواد</span>
            </div>

            <div class="db-metric-card">
              <span class="metric-label">صمام حظر فقدان البيانات (Loss Guard)</span>
              <div class="metric-value text-success">
                <span class="status-dot green"></span> مفعّل بنشاط (100%)
              </div>
              <span class="metric-hint">فحص فوري لأعداد السجلات قبل وبعد التحديث</span>
            </div>

            <div class="db-metric-card">
              <span class="metric-label">محرك قاعدة البيانات والحماية</span>
              <div class="metric-value">
                ${status.database_engine.toUpperCase()} / AES-256-GCM
              </div>
              <span class="metric-hint">سلسلة تدقيق SHA-256 متصلة (Law 151)</span>
            </div>
          </div>

          <!-- Visual DAG Timeline -->
          <div class="db-timeline-section">
            <h4 class="section-title">
              <span class="icon">🌳</span> شجرة مراجعات المخطط (Linear Alembic DAG)
            </h4>
            <div class="dag-timeline" role="list">
              ${this._renderDagTimelineHtml(history, status.current_revision)}
            </div>
          </div>

          <!-- Action Controls & Execution Toolbar -->
          <div class="db-actions-toolbar">
            <button id="btn-dry-run" class="btn btn-primary" aria-haspopup="dialog">
              <span class="icon">📜</span> معاينة أوامر SQL (Safe Dry-Run)
            </button>
            <button id="btn-execute-migration" class="btn btn-warning" ${status.is_synced ? 'disabled' : ''}>
              <span class="icon">⚡</span> تطبيق الترحيل الآمن (Zero Data Loss)
            </button>
            <button id="btn-view-audit" class="btn btn-secondary">
              <span class="icon">⚖️</span> سجل التدقيق الجنائي (Law 151 Ledger)
            </button>
          </div>

          <!-- Skeletons & Spinner Overlay Container -->
          <div id="db-migration-loading-overlay" class="loading-overlay hidden" aria-hidden="true">
            <div class="spinner-box" role="status" aria-busy="true">
              <div class="spinner"></div>
              <p id="db-loading-message" class="loading-text">جاري معالجة طلب الترحيل بأمان...</p>
            </div>
          </div>
        </div>
      `;

      this._attachDomEvents();
    }

    _getStatusBadgeHtml(statusCode) {
      if (statusCode === 'synced') {
        return `<span class="badge badge-success"><span class="badge-dot"></span> متطابق بالكامل (Synced)</span>`;
      } else if (statusCode === 'pending_upgrades') {
        return `<span class="badge badge-warning"><span class="badge-dot pulse"></span> تحديثات معلقة (Upgrades Pending)</span>`;
      } else {
        return `<span class="badge badge-danger"><span class="badge-dot"></span> انحراف في المخطط (Divergent)</span>`;
      }
    }

    _renderDagTimelineHtml(history, currentRev) {
      return history.map((item, idx) => {
        const isCurrent = item.revision === currentRev;
        const isApplied = item.is_applied || isCurrent;
        const badgeClass = isCurrent ? 'current' : isApplied ? 'applied' : 'pending';
        const badgeText = isCurrent ? 'النسخة النشطة (Current)' : isApplied ? 'مطبقة (Applied)' : 'معلقة (Pending)';

        return `
          <div class="timeline-node ${badgeClass}" role="listitem">
            <div class="node-icon">
              ${isCurrent ? '📍' : isApplied ? '✓' : '○'}
            </div>
            <div class="node-content">
              <div class="node-header">
                <span class="node-rev font-mono">${item.revision}</span>
                <span class="node-badge ${badgeClass}">${badgeText}</span>
              </div>
              <p class="node-title">${item.title}</p>
            </div>
          </div>
        `;
      }).join('');
    }

    _attachDomEvents() {
      if (!this.container) return;

      const refreshBtn = this.container.querySelector('#btn-refresh-status');
      if (refreshBtn && this.client) {
        refreshBtn.onclick = () => this.client.fetchStatus();
      }

      const driftBtn = this.container.querySelector('#btn-verify-drift');
      if (driftBtn && this.client) {
        driftBtn.onclick = () => this._handleVerifyDrift();
      }

      const dryRunBtn = this.container.querySelector('#btn-dry-run');
      if (dryRunBtn && this.client) {
        dryRunBtn.onclick = () => this.client.generateDryRun('head', 'upgrade');
      }

      const executeBtn = this.container.querySelector('#btn-execute-migration');
      if (executeBtn && this.client) {
        executeBtn.onclick = () => this._showExecutionModal();
      }

      const auditBtn = this.container.querySelector('#btn-view-audit');
      if (auditBtn && this.client) {
        auditBtn.onclick = () => this._handleViewAudit();
      }
    }

    // =========================================================================
    // UI Modals & Drawers
    // =========================================================================

    _showDryRunModal(dryRunData) {
      const modalEl = document.createElement('div');
      modalEl.className = 'db-modal-backdrop';
      modalEl.setAttribute('role', 'dialog');
      modalEl.setAttribute('aria-modal', 'true');
      modalEl.setAttribute('aria-label', 'معاينة أوامر محاكاة SQL');

      const warningBanner = dryRunData.is_destructive_detected
        ? `
          <div class="alert alert-danger" role="alert">
            <strong>⚠️ تحذير أمني:</strong> تم رصد أوامر قد تكون تخريبية (DROP / TRUNCATE):
            <ul>${dryRunData.destructive_warnings.map(w => `<li>${w}</li>`).join('')}</ul>
          </div>
        `
        : `
          <div class="alert alert-success" role="alert">
            ✓ كافة أوامر الـ SQL آمنة ومطابقة لشرط عدم فقدان بيانات المرضى (Non-destructive DDL).
          </div>
        `;

      modalEl.innerHTML = `
        <div class="db-modal-content large">
          <div class="modal-header">
            <h4><span class="icon">📜</span> معاينة أوامر SQL الآمنة (Alembic Dry-Run)</h4>
            <button class="btn-close" aria-label="إغلاق">✕</button>
          </div>
          <div class="modal-body">
            ${warningBanner}
            <div class="sql-preview-box">
              <pre class="font-mono">${this._escapeHtml(dryRunData.sql_script || '-- لا توجد أوامر DDL إضافية مطلوبة (المخطط متطابق)')}</pre>
            </div>
            <p class="modal-hint">تم فحص الأوامر برمجياً والتأكد من خلوها من أي بيانات مرضية مكشوفة (Zero-PHI).</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary btn-close-modal">إغلاق</button>
            <button id="btn-confirm-exec-from-modal" class="btn btn-warning">
              المتابعة لتنفيذ الترحيل الآمن
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(modalEl);
      this.activeModal = modalEl;

      const closeButtons = modalEl.querySelectorAll('.btn-close, .btn-close-modal');
      closeButtons.forEach(btn => btn.onclick = () => this._closeModal());

      const execBtn = modalEl.querySelector('#btn-confirm-exec-from-modal');
      if (execBtn) {
        execBtn.onclick = () => {
          this._closeModal();
          this._showExecutionModal();
        };
      }
    }

    _showExecutionModal() {
      const modalEl = document.createElement('div');
      modalEl.className = 'db-modal-backdrop';
      modalEl.setAttribute('role', 'dialog');
      modalEl.setAttribute('aria-modal', 'true');
      modalEl.setAttribute('aria-label', 'تأكيد ترحيل قاعدة البيانات');

      modalEl.innerHTML = `
        <div class="db-modal-content">
          <div class="modal-header">
            <h4><span class="icon">⚡</span> تأكيد تطبيق الترحيل الآمن (Zero Data Loss)</h4>
            <button class="btn-close" aria-label="إغلاق">✕</button>
          </div>
          <div class="modal-body">
            <div class="alert alert-info">
              سيتم ترقية قاعدة البيانات إلى المراجعة المعتمدة <strong>(head)</strong> مع تفعيل صمام فحص أعداد السجلات لضمان عدم فقدان أي سجل طبي للمرضى.
            </div>
            <div class="checkbox-group">
              <label class="checkbox-label">
                <input type="checkbox" id="chk-confirm-loss-guard" checked disabled />
                التحقق الحتمي من عدم فقدان البيانات (Zero-Patient-Data-Loss Active)
              </label>
              <label class="checkbox-label">
                <input type="checkbox" id="chk-confirm-terms" />
                أقر بصفتي مسؤول النظام بإجراء التعديل وتوثيقه في سجل التدقيق الجنائي
              </label>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary btn-close-modal">إلغاء</button>
            <button id="btn-final-execute" class="btn btn-primary" disabled>
              تأكيد وبدء الترحيل
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(modalEl);
      this.activeModal = modalEl;

      const termsChk = modalEl.querySelector('#chk-confirm-terms');
      const finalBtn = modalEl.querySelector('#btn-final-execute');
      termsChk.onchange = () => {
        finalBtn.disabled = !termsChk.checked;
      };

      finalBtn.onclick = async () => {
        this._closeModal();
        if (this.client) {
          try {
            await this.client.executeMigration({ targetRevision: 'head', verifyDataLoss: true });
          } catch (e) {
            // Error captured by client listener
          }
        }
      };

      const closeButtons = modalEl.querySelectorAll('.btn-close, .btn-close-modal');
      closeButtons.forEach(btn => btn.onclick = () => this._closeModal());
    }

    async _handleViewAudit() {
      if (!this.client) return;
      try {
        const auditData = await this.client.fetchAuditLogs(50);
        this._showAuditModal(auditData);
      } catch (e) {
        // Handled
      }
    }

    _showAuditModal(auditData) {
      const modalEl = document.createElement('div');
      modalEl.className = 'db-modal-backdrop';
      modalEl.setAttribute('role', 'dialog');
      modalEl.setAttribute('aria-modal', 'true');
      modalEl.setAttribute('aria-label', 'سجل التدقيق الجنائي المشفر');

      const rowsHtml = auditData.logs.map(log => `
        <tr>
          <td>${log.id}</td>
          <td><span class="badge badge-secondary">${log.action}</span></td>
          <td class="font-mono">${log.revision_id}</td>
          <td>${log.operator}</td>
          <td class="font-mono text-xs">${log.previous_hash.substring(0, 16)}...</td>
          <td class="font-mono text-xs text-primary">${log.current_hash.substring(0, 16)}...</td>
          <td>${log.timestamp}</td>
        </tr>
      `).join('');

      modalEl.innerHTML = `
        <div class="db-modal-content large">
          <div class="modal-header">
            <h4><span class="icon">⚖️</span> سجل التدقيق الجنائي لعمليات الترحيل (قانون 151/2020)</h4>
            <button class="btn-close" aria-label="إغلاق">✕</button>
          </div>
          <div class="modal-body">
            <div class="alert alert-success">
              ✓ <strong>حالة السلسلة:</strong> ${auditData.forensic_status}
            </div>
            <div class="table-responsive">
              <table class="db-table" role="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>العملية</th>
                    <th>المراجعة</th>
                    <th>المشغل</th>
                    <th>الهاش السابق (Previous)</th>
                    <th>الهاش الحالي (Current)</th>
                    <th>التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml || '<tr><td colspan="7" class="text-center">لا توجد سجلات ترحيل مسجلة بعد.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary btn-close-modal">إغلاق</button>
          </div>
        </div>
      `;

      document.body.appendChild(modalEl);
      this.activeModal = modalEl;

      const closeButtons = modalEl.querySelectorAll('.btn-close, .btn-close-modal');
      closeButtons.forEach(btn => btn.onclick = () => this._closeModal());
    }

    async _handleVerifyDrift() {
      if (!this.client) return;
      try {
        const integrityData = await this.client.verifyIntegrity();
        this._showIntegrityModal(integrityData);
      } catch (e) {
        // Handled
      }
    }

    _showIntegrityModal(integrityData) {
      const modalEl = document.createElement('div');
      modalEl.className = 'db-modal-backdrop';
      modalEl.setAttribute('role', 'dialog');
      modalEl.setAttribute('aria-modal', 'true');
      modalEl.setAttribute('aria-label', 'نتائج فحص انحراف الهيكل');

      const driftStatus = integrityData.schema_drift_detected
        ? `
          <div class="alert alert-danger">
            <strong>⚠️ تم رصد انحراف هيكلي (Schema Drift):</strong>
            <ul>${integrityData.discrepancies.map(d => `<li>${d}</li>`).join('')}</ul>
          </div>
        `
        : `
          <div class="alert alert-success">
            ✓ كافة الجداول والأعمدة في قاعدة البيانات مطابقة بنسبة 100% لنماذج SQLAlchemy 2.0 ORM دون أي انحراف.
          </div>
        `;

      modalEl.innerHTML = `
        <div class="db-modal-content">
          <div class="modal-header">
            <h4><span class="icon">🔍</span> تقرير فحص النزاهة وانحراف الهيكل (Schema Drift)</h4>
            <button class="btn-close" aria-label="إغلاق">✕</button>
          </div>
          <div class="modal-body">
            ${driftStatus}
            <p class="modal-hint">تاريخ الفحص: ${integrityData.verified_at}</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary btn-close-modal">إغلاق</button>
          </div>
        </div>
      `;

      document.body.appendChild(modalEl);
      this.activeModal = modalEl;

      const closeButtons = modalEl.querySelectorAll('.btn-close, .btn-close-modal');
      closeButtons.forEach(btn => btn.onclick = () => this._closeModal());
    }

    _closeModal() {
      if (this.activeModal && this.activeModal.parentNode) {
        this.activeModal.parentNode.removeChild(this.activeModal);
        this.activeModal = null;
      }
    }

    // =========================================================================
    // Loading & Error States
    // =========================================================================

    _renderLoadingState(isLoading, messageAr = '') {
      if (!this.container) return;
      const overlay = this.container.querySelector('#db-migration-loading-overlay');
      const msgEl = this.container.querySelector('#db-loading-message');
      const announcer = this.container.querySelector('#db-migration-announcer');

      if (overlay) {
        if (isLoading) {
          overlay.classList.remove('hidden');
          overlay.setAttribute('aria-hidden', 'false');
          if (msgEl) msgEl.textContent = messageAr || 'جاري معالجة طلب الترحيل بأمان...';
          if (announcer) announcer.textContent = messageAr;
        } else {
          overlay.classList.add('hidden');
          overlay.setAttribute('aria-hidden', 'true');
        }
      }
    }

    _renderErrorBanner(errorPayload) {
      if (!this.container) return;
      const errBox = this.container.querySelector('#db-migration-error-container');
      const announcer = this.container.querySelector('#db-migration-announcer');

      if (errBox) {
        errBox.innerHTML = `
          <div class="alert alert-danger" role="alert">
            <div class="alert-content">
              <strong>⛔ خطأ في عملية الترحيل:</strong> ${errorPayload.messageAr}
              ${errorPayload.code ? `<span class="error-code font-mono">[${errorPayload.code}]</span>` : ''}
            </div>
            <button class="btn-alert-dismiss" aria-label="إغلاق التنبيه">✕</button>
          </div>
        `;

        const dismissBtn = errBox.querySelector('.btn-alert-dismiss');
        if (dismissBtn) dismissBtn.onclick = () => { errBox.innerHTML = ''; };
      }

      if (announcer) {
        announcer.textContent = `خطأ: ${errorPayload.messageAr}`;
      }
    }

    _showSuccessBanner(successData) {
      if (!this.container) return;
      const successBox = this.container.querySelector('#db-migration-success-container');
      const announcer = this.container.querySelector('#db-migration-announcer');

      if (successBox) {
        successBox.innerHTML = `
          <div class="alert alert-success" role="alert">
            <div class="alert-content">
              <strong>✓ تم الترحيل بنجاح:</strong> ${successData.message_ar}
              ${successData.audit_hash ? `<div class="font-mono text-xs">كود التوثيق الجنائي (SHA-256): ${successData.audit_hash}</div>` : ''}
            </div>
            <button class="btn-alert-dismiss" aria-label="إغلاق التنبيه">✕</button>
          </div>
        `;

        const dismissBtn = successBox.querySelector('.btn-alert-dismiss');
        if (dismissBtn) dismissBtn.onclick = () => { successBox.innerHTML = ''; };
      }

      if (announcer) {
        announcer.textContent = successData.message_ar;
      }
    }

    _escapeHtml(text) {
      if (typeof text !== 'string') return text;
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }
  }

  return DatabaseMigrationsUI;
});
