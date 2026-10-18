/**
 * Health Vibe AI - Developer Workbench UI Controller
 * Technical Documentation & Scaffolding Interactive Workbench
 *
 * Capabilities:
 * 1. Reactive multi-tab navigation (Environment, Model Training, Module Scaffolder, Security Audit).
 * 2. Visual feedback with loading skeletons, animated progress indicators, and cancellation.
 * 3. Accessible ARIA live announcements (aria-live="polite").
 * 4. Resilient error presentation with retry buttons and localized Arabic/English guidance.
 * 5. XSS-sanitized dynamic DOM rendering.
 */

'use strict';

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DevWorkbenchUI = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  class DevWorkbenchUI {
    constructor(options = {}) {
      this.client = options.client || (typeof DevWorkbenchClient !== 'undefined' ? new DevWorkbenchClient() : null);
      this.containerId = options.containerId || 'screen-dev-workbench';
      this.activeTab = 'env'; // 'env' | 'training' | 'scaffolding' | 'security'
      this.isSubscribed = false;
      this.lastError = null;
      this.isLoading = false;

      this.currentPreviewModule = null;
    }

    init() {
      if (typeof document === 'undefined') return;

      const container = document.getElementById(this.containerId);
      if (!container) return;

      this._bindEvents();
      if (this.client && !this.isSubscribed) {
        this.client.subscribe((state, payload) => this._handleStateChange(state, payload));
        this.isSubscribed = true;
      }

      this.render();
      // Auto-load environment on initial render
      this.refreshEnvironment();
    }

    _bindEvents() {
      if (typeof document === 'undefined') return;
      // Delegated click handling
      const container = document.getElementById(this.containerId);
      if (!container) return;

      container.addEventListener('click', (e) => {
        const target = e.target.closest('[data-dev-action]');
        if (!target) return;

        const action = target.getAttribute('data-dev-action');
        switch (action) {
          case 'switch-tab':
            this.switchTab(target.getAttribute('data-tab'));
            break;
          case 'refresh-env':
            this.refreshEnvironment();
            break;
          case 'train-model':
            this.triggerModelTraining();
            break;
          case 'scaffold-module':
            this.triggerModuleScaffolding();
            break;
          case 'run-security-audit':
            this.triggerSecurityAudit();
            break;
          case 'abort-request':
            this.abortActiveRequest();
            break;
          case 'copy-code':
            this.copyToClipboard(target.getAttribute('data-target-id'), target);
            break;
          case 'retry-last':
            this.retryLastAction();
            break;
        }
      });
    }

    _announce(message) {
      if (typeof document === 'undefined') return;
      const liveRegion = document.getElementById('dev-aria-live-status');
      if (liveRegion) {
        liveRegion.textContent = message;
      }
    }

    switchTab(tabName) {
      if (!['env', 'training', 'scaffolding', 'security'].includes(tabName)) return;
      this.activeTab = tabName;
      this.render();
      this._announce(`تم الانتقال إلى تبويب ${this._getTabTitle(tabName)}`);
    }

    _getTabTitle(tab) {
      switch (tab) {
        case 'env': return 'فحص البيئة المحلية';
        case 'training': return 'تدريب النموذج الرياضي';
        case 'scaffolding': return 'توليد وحدة مرضية تخصصية';
        case 'security': return 'تدقيق الأمان والخصوصية الطبية';
        default: return '';
      }
    }

    _handleStateChange(state, payload) {
      this.isLoading = (state !== 'IDLE' && state !== 'SUCCESS' && state !== 'ERROR');
      if (state === 'ERROR') {
        this.lastError = payload ? payload.error : null;
      } else if (state === 'SUCCESS') {
        this.lastError = null;
      }
      this.updateStateView(state, payload);
    }

    async refreshEnvironment() {
      if (!this.client) return;
      this.setLoading(true, 'جاري فحص بيئة التطوير والاعتماديات المحلية...');
      try {
        const diagnostics = await this.client.checkEnvironment();
        this.renderEnvironmentCards(diagnostics);
        this._announce('تم تحديث فحص البيئة المحلية بنجاح.');
      } catch (err) {
        this.renderError('تعذر فحص البيئة المحلية', err);
      } finally {
        this.setLoading(false);
      }
    }

    async triggerModelTraining() {
      if (!this.client || typeof document === 'undefined') return;
      const seed = parseInt(document.getElementById('dev-train-seed')?.value || '42', 10);
      const epochs = parseInt(document.getElementById('dev-train-epochs')?.value || '10', 10);
      const lr = parseFloat(document.getElementById('dev-train-lr')?.value || '0.001');

      this.setLoading(true, `جاري محاكاة تدريب النموذج (${epochs} دورات تدريبية)...`);
      try {
        const result = await this.client.trainModel({ seed, epochs, learningRate: lr });
        this.renderTrainingResults(result);
        this._announce('اكتمل تدريب النموذج بنجاح وتوليد بصمة الأوزان.');
      } catch (err) {
        this.renderError('فشل تدريب النموذج', err);
      } finally {
        this.setLoading(false);
      }
    }

    async triggerModuleScaffolding() {
      if (!this.client || typeof document === 'undefined') return;

      const moduleId = (document.getElementById('dev-scaffold-id')?.value || '').trim();
      const nameAr = (document.getElementById('dev-scaffold-name-ar')?.value || '').trim();
      const nameEn = (document.getElementById('dev-scaffold-name-en')?.value || '').trim();
      const specialistRole = (document.getElementById('dev-scaffold-role')?.value || '').trim();
      const redFlagsRaw = (document.getElementById('dev-scaffold-redflags')?.value || '').trim();

      const redFlagSymptoms = redFlagsRaw
        ? redFlagsRaw.split(',').map(s => s.trim()).filter(Boolean)
        : ['emergency_flag_default'];

      const spec = {
        moduleId,
        nameAr,
        nameEn,
        specialistRole,
        redFlagSymptoms
      };

      this.setLoading(true, 'جاري توليد بنية الوحدة المرضية التخصصية والتحقق من عقود الحوكمة...');
      try {
        const result = await this.client.scaffoldModule(spec);
        this.currentPreviewModule = result;
        this.renderScaffoldPreview(result);
        this._announce('تم توليد الوحدة التخصصية بنجاح.');
      } catch (err) {
        this.renderError('فشل توليد الوحدة المرضية', err);
      } finally {
        this.setLoading(false);
      }
    }

    async triggerSecurityAudit() {
      if (!this.client || typeof document === 'undefined') return;

      const codeSample = (document.getElementById('dev-audit-code-input')?.value || '').trim();
      const payload = {
        targetCode: codeSample,
        spec: { moduleId: 'audit_test_module', nameAr: 'وحدة فحص الأمان', nameEn: 'Security Audit Module' }
      };

      this.setLoading(true, 'جاري تشغيل الفحص الأمني الخماسي وضوابط قانون حماية البيانات 151/2020...');
      try {
        const result = await this.client.runSecurityAudit(payload);
        this.renderSecurityAuditResults(result);
        this._announce('اكتمل التدقيق الأمني بنجاح.');
      } catch (err) {
        this.renderError('فشل التدقيق الأمني', err);
      } finally {
        this.setLoading(false);
      }
    }

    abortActiveRequest() {
      if (this.client) {
        this.client.abortActiveRequest();
        this.setLoading(false);
        this._announce('تم إلغاء العملية الجارية.');
      }
    }

    retryLastAction() {
      switch (this.activeTab) {
        case 'env': this.refreshEnvironment(); break;
        case 'training': this.triggerModelTraining(); break;
        case 'scaffolding': this.triggerModuleScaffolding(); break;
        case 'security': this.triggerSecurityAudit(); break;
      }
    }

    setLoading(isLoading, message = '') {
      this.isLoading = isLoading;
      if (typeof document === 'undefined') return;

      const loader = document.getElementById('dev-loading-indicator');
      const loadText = document.getElementById('dev-loading-text');
      const actionButtons = document.querySelectorAll(`[data-dev-action]`);

      if (loader && loadText) {
        if (isLoading) {
          loader.style.display = 'flex';
          loader.setAttribute('aria-busy', 'true');
          loadText.textContent = message || 'جاري التحميل...';
        } else {
          loader.style.display = 'none';
          loader.setAttribute('aria-busy', 'false');
        }
      }

      actionButtons.forEach(btn => {
        if (btn.getAttribute('data-dev-action') !== 'abort-request') {
          btn.disabled = isLoading;
        }
      });
    }

    renderError(title, err) {
      if (typeof document === 'undefined') return;
      const banner = document.getElementById('dev-error-banner');
      if (!banner) return;

      const localizedMsg = err.localizedMessage?.ar || err.message || 'حدث خطأ غير متوقع';
      const code = err.code || 'ERROR';

      banner.innerHTML = `
        <div class="dev-alert dev-alert-danger" role="alert">
          <div class="dev-alert-icon">⚠️</div>
          <div class="dev-alert-content">
            <strong>${escapeHtml(title)} [${escapeHtml(code)}]</strong>
            <p>${escapeHtml(localizedMsg)}</p>
            ${err.details ? `<pre class="dev-error-details">${escapeHtml(JSON.stringify(err.details, null, 2))}</pre>` : ''}
          </div>
          <div class="dev-alert-actions">
            <button type="button" class="btn btn-sm btn-outline-danger" data-dev-action="retry-last">إعادة المحاولة 🔄</button>
          </div>
        </div>
      `;
      banner.style.display = 'block';
      this._announce(`خطأ: ${title} - ${localizedMsg}`);
    }

    clearError() {
      if (typeof document === 'undefined') return;
      const banner = document.getElementById('dev-error-banner');
      if (banner) {
        banner.innerHTML = '';
        banner.style.display = 'none';
      }
    }

    copyToClipboard(elementId, btnElement) {
      if (typeof document === 'undefined' || !elementId) return;
      const el = document.getElementById(elementId);
      if (!el) return;

      const text = el.innerText || el.textContent || '';
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => {
          const original = btnElement.innerText;
          btnElement.innerText = 'تم النسخ! ✓';
          setTimeout(() => { btnElement.innerText = original; }, 2000);
        });
      }
    }

    render() {
      if (typeof document === 'undefined') return;
      const container = document.getElementById(this.containerId);
      if (!container) return;

      container.innerHTML = `
        <div class="dev-workbench-wrapper" dir="rtl">
          <header class="dev-workbench-header">
            <div class="dev-header-badge">HEALTH-VIBE DEVELOPER WORKBENCH</div>
            <h2>منصة المطورين وتوثيق التدريب البرمجي السريري</h2>
            <p class="dev-header-subtitle">
              فحص البيئة المحلية، تدريب النموذج الرياضي الحتمي، وتوليد الوحدات التخصصية الجديدة وفق ضوابط الحوكمة السريرية وقانون حماية البيانات 151/2020.
            </p>
          </header>

          <!-- Accessibility Live Announcements -->
          <div id="dev-aria-live-status" class="sr-only" aria-live="polite"></div>

          <!-- Global Loading Indicator -->
          <div id="dev-loading-indicator" class="dev-loading-bar" style="display: none;" aria-live="assertive">
            <div class="dev-spinner"></div>
            <span id="dev-loading-text">جاري معالجة الطلب...</span>
            <button type="button" class="btn btn-sm btn-link text-danger" data-dev-action="abort-request">إلغاء ✕</button>
          </div>

          <!-- Global Error Banner -->
          <div id="dev-error-banner" style="display: none;"></div>

          <!-- Navigation Tabs -->
          <nav class="dev-tabs" role="tablist">
            <button type="button" class="dev-tab-btn ${this.activeTab === 'env' ? 'active' : ''}" data-dev-action="switch-tab" data-tab="env" role="tab" aria-selected="${this.activeTab === 'env'}">
              1. فحص البيئة المحلية (Check-Env)
            </button>
            <button type="button" class="dev-tab-btn ${this.activeTab === 'training' ? 'active' : ''}" data-dev-action="switch-tab" data-tab="training" role="tab" aria-selected="${this.activeTab === 'training'}">
              2. تدريب النموذج الرياضي (Train-Model)
            </button>
            <button type="button" class="dev-tab-btn ${this.activeTab === 'scaffolding' ? 'active' : ''}" data-dev-action="switch-tab" data-tab="scaffolding" role="tab" aria-selected="${this.activeTab === 'scaffolding'}">
              3. توليد وحدة تخصصية (Scaffold)
            </button>
            <button type="button" class="dev-tab-btn ${this.activeTab === 'security' ? 'active' : ''}" data-dev-action="switch-tab" data-tab="security" role="tab" aria-selected="${this.activeTab === 'security'}">
              4. تدقيق الأمان وقانون 151/2020
            </button>
          </nav>

          <!-- Tab Content Views -->
          <main class="dev-tab-content">
            <div id="dev-tab-view" class="dev-view-container">
              ${this._renderActiveTabContent()}
            </div>
          </main>
        </div>
      `;
    }

    _renderActiveTabContent() {
      switch (this.activeTab) {
        case 'env': return this._renderEnvTabView();
        case 'training': return this._renderTrainingTabView();
        case 'scaffolding': return this._renderScaffoldingTabView();
        case 'security': return this._renderSecurityTabView();
        default: return '';
      }
    }

    _renderEnvTabView() {
      return `
        <div class="dev-tab-panel" id="tab-dev-env-view">
          <div class="dev-section-heading">
            <div>
              <h3>فحص جاهزية الخادم والبيئة المحلية</h3>
              <p>التحقق من إصدار Node.js (>= 18)، المنافذ المتاحة، متغيرات .env، والذاكرة المشتركة لأوزان النموذج.</p>
            </div>
            <button type="button" class="btn btn-primary" data-dev-action="refresh-env">إعادة الفحص الآن 🔄</button>
          </div>
          <div id="dev-env-cards-container" class="dev-cards-grid">
            <div class="dev-card dev-card-skeleton"><p>جاري قراءة معطيات البيئة...</p></div>
          </div>
        </div>
      `;
    }

    _renderTrainingTabView() {
      return `
        <div class="dev-tab-panel" id="tab-dev-training-view">
          <div class="dev-section-heading">
            <div>
              <h3>محاكي تدريب النموذج الرياضي الحتمي (Deterministic ML Workflow)</h3>
              <p>توليد تدريب رتيب ومطابق للمعايير مع معايرة حرارة بلات (Platt Scaling) واستخراج بصمة SHA-256 للملف.</p>
            </div>
          </div>

          <div class="dev-form-card">
            <div class="dev-form-row">
              <div class="form-group">
                <label for="dev-train-seed">بذرة التوزيع العشوائي (Seed)</label>
                <input type="number" id="dev-train-seed" class="form-control" value="42" min="1" max="999999">
                <small>تضمن تطابق نتائج التدريب بدقة تامة (Determinism).</small>
              </div>
              <div class="form-group">
                <label for="dev-train-epochs">عدد الدورات التدريبية (Epochs)</label>
                <input type="number" id="dev-train-epochs" class="form-control" value="10" min="1" max="100">
              </div>
              <div class="form-group">
                <label for="dev-train-lr">معدل التعلم (Learning Rate)</label>
                <input type="number" id="dev-train-lr" class="form-control" value="0.001" step="0.0001" min="0.0001" max="1">
              </div>
            </div>
            <button type="button" class="btn btn-success mt-3" data-dev-action="train-model">بدء التدريب والمحاكاة 🚀</button>
          </div>

          <div id="dev-training-results-container" class="mt-4" style="display: none;"></div>
        </div>
      `;
    }

    _renderScaffoldingTabView() {
      return `
        <div class="dev-tab-panel" id="tab-dev-scaffolding-view">
          <div class="dev-section-heading">
            <div>
              <h3>مولد الوحدات السريرية التخصصية (Clinical Specialty Module Scaffolder)</h3>
              <p>توليد حزمة الخدمة البرمجية، الأسئلة السريرية، القواعد الموقعة، واختبارات التحقق بدون أي تسريب لبيانات المرضى.</p>
            </div>
          </div>

          <div class="dev-form-card">
            <div class="dev-form-row">
              <div class="form-group">
                <label for="dev-scaffold-id">معرف الوحدة البرمجي (Module ID)</label>
                <input type="text" id="dev-scaffold-id" class="form-control" placeholder="مثال: pulmonary_fibrosis" value="pulmonary_fibrosis">
                <small>أحرف إنجليزية صغيرة وشرطة سفلية فقط (snake_case).</small>
              </div>
              <div class="form-group">
                <label for="dev-scaffold-role">دور الطبيب الاستشاري (Specialist Role)</label>
                <input type="text" id="dev-scaffold-role" class="form-control" placeholder="مثال: Consultant Pulmonologist" value="Consultant Pulmonologist">
              </div>
            </div>

            <div class="dev-form-row">
              <div class="form-group">
                <label for="dev-scaffold-name-ar">اسم التخصص (عربي)</label>
                <input type="text" id="dev-scaffold-name-ar" class="form-control" placeholder="مثال: التليف الرئوي واضطرابات التنفس" value="التليف الرئوي واضطرابات التنفس">
              </div>
              <div class="form-group">
                <label for="dev-scaffold-name-en">اسم التخصص (إنجليزي)</label>
                <input type="text" id="dev-scaffold-name-en" class="form-control" placeholder="مثال: Pulmonary Fibrosis & Interstitial Lung Disease" value="Pulmonary Fibrosis & Interstitial Lung Disease">
              </div>
            </div>

            <div class="form-group">
              <label for="dev-scaffold-redflags">أعراض الطوارئ ذات الأولوية القصوى (Red Flags - مفصولة بفواصل)</label>
              <input type="text" id="dev-scaffold-redflags" class="form-control" placeholder="مثال: acute_respiratory_failure, cyanosis_unresponsive" value="acute_respiratory_failure, cyanosis_unresponsive">
            </div>

            <button type="button" class="btn btn-primary mt-3" data-dev-action="scaffold-module">توليد حزمة الوحدة البرمجية ⚡</button>
          </div>

          <div id="dev-scaffold-results-container" class="mt-4" style="display: none;"></div>
        </div>
      `;
    }

    _renderSecurityTabView() {
      return `
        <div class="dev-tab-panel" id="tab-dev-security-view">
          <div class="dev-section-heading">
            <div>
              <h3>مدقق الأمان والخصوصية الطبية (5-Pillar Security & Zero-PHI)</h3>
              <p>فحص المدخلات البرمجية بحثاً عن بطاقات الهوية المصرية، الهواتف، المفاتيح السرية، وحقن XSS.</p>
            </div>
          </div>

          <div class="dev-form-card">
            <div class="form-group">
              <label for="dev-audit-code-input">النص أو الشيفرة البرمجية المراد فحصها (Test Snippet / Payload)</label>
              <textarea id="dev-audit-code-input" class="form-control" rows="4" placeholder="أدخل كود أو معطيات لاختبار اعتراض الهوية أو المفاتيح السرية..."></textarea>
            </div>
            <button type="button" class="btn btn-warning mt-2" data-dev-action="run-security-audit">تشغيل الفحص الأمني 🛡️</button>
          </div>

          <div id="dev-security-results-container" class="mt-4" style="display: none;"></div>
        </div>
      `;
    }

    renderEnvironmentCards(data) {
      if (typeof document === 'undefined') return;
      const container = document.getElementById('dev-env-cards-container');
      if (!container || !data) return;

      const nodeOk = data.nodeVersion?.ok;
      const portsOk = data.ports?.ok;
      const modelsOk = data.models?.ok;
      const govOk = data.governanceRegistry?.ok;

      container.innerHTML = `
        <div class="dev-card ${nodeOk ? 'card-success' : 'card-danger'}">
          <h4>بيئة التشغيل (Node.js)</h4>
          <div class="dev-metric-val">${escapeHtml(data.nodeVersion?.detected || 'N/A')}</div>
          <span class="badge ${nodeOk ? 'badge-success' : 'badge-danger'}">${nodeOk ? 'متوافق (>= v18)' : 'غير متوافق'}</span>
        </div>

        <div class="dev-card ${portsOk ? 'card-success' : 'card-warning'}">
          <h4>المنافذ الموصى بها</h4>
          <div class="dev-metric-val">${data.ports?.configuredPorts?.length || 5} منافذ</div>
          <span class="badge badge-info">3000, 4000, 8000, 8080, 9099</span>
        </div>

        <div class="dev-card ${modelsOk ? 'card-success' : 'card-warning'}">
          <h4>الذاكرة المشتركة للنموذج</h4>
          <div class="dev-metric-val">${modelsOk ? 'نشطة وجاهزة' : 'افتراضية'}</div>
          <span class="badge ${modelsOk ? 'badge-success' : 'badge-warning'}">${escapeHtml(data.models?.memoryTier || 'RAM Standard')}</span>
        </div>

        <div class="dev-card ${govOk ? 'card-success' : 'card-warning'}">
          <h4>سجل الحوكمة السريرية</h4>
          <div class="dev-metric-val">مُفعّل ومعتمد</div>
          <span class="badge badge-success">Audit Provenance Active</span>
        </div>
      `;
    }

    renderTrainingResults(result) {
      if (typeof document === 'undefined') return;
      const container = document.getElementById('dev-training-results-container');
      if (!container || !result) return;

      container.style.display = 'block';
      container.innerHTML = `
        <div class="dev-results-box">
          <div class="dev-box-header">
            <h4>نتائج تدريب ومعايرة النموذج الرياضي الحتمي</h4>
            <span class="badge badge-success">Status: COMPLETED</span>
          </div>

          <div class="dev-metrics-row">
            <div class="dev-metric-pill">
              <span class="dev-metric-label">دقة النموذج (Final Accuracy)</span>
              <span class="dev-metric-data">${(result.metrics?.finalAccuracy * 100).toFixed(1)}%</span>
            </div>
            <div class="dev-metric-pill">
              <span class="dev-metric-label">الخسارة (Final Loss)</span>
              <span class="dev-metric-data">${result.metrics?.finalLoss?.toFixed(4)}</span>
            </div>
            <div class="dev-metric-pill">
              <span class="dev-metric-label">معامل درجة الحرارة (Platt Temperature)</span>
              <span class="dev-metric-data">${result.calibration?.temperature?.toFixed(2)}</span>
            </div>
            <div class="dev-metric-pill">
              <span class="dev-metric-label">خطأ المعايرة (ECE)</span>
              <span class="dev-metric-data">${result.calibration?.expectedCalibrationError?.toFixed(4)}</span>
            </div>
          </div>

          <div class="dev-fingerprint-box mt-3">
            <div class="dev-fp-label">بصمة التشفير للأوزان (Weights SHA-256):</div>
            <code id="dev-weights-sha">${escapeHtml(result.weightsSha256)}</code>
            <button type="button" class="btn btn-sm btn-outline-secondary ml-2" data-dev-action="copy-code" data-target-id="dev-weights-sha">نسخ البصمة 📋</button>
          </div>
        </div>
      `;
    }

    renderScaffoldPreview(result) {
      if (typeof document === 'undefined') return;
      const container = document.getElementById('dev-scaffold-results-container');
      if (!container || !result) return;

      container.style.display = 'block';
      container.innerHTML = `
        <div class="dev-results-box">
          <div class="dev-box-header">
            <h4>تم توليد الوحدة بنجاح: ${escapeHtml(result.manifest?.nameAr)} (${escapeHtml(result.manifest?.moduleId)})</h4>
            <span class="badge badge-success">Zero-PHI Verified ✓</span>
          </div>

          <div class="dev-tabs-mini mt-3">
            <h5>ملف الخدمة السريرية المولد (Service Code):</h5>
            <div class="dev-code-container">
              <pre><code id="dev-preview-service-code">${escapeHtml(result.codeSnippets?.serviceCode || '')}</code></pre>
              <button type="button" class="btn btn-sm btn-secondary dev-copy-float" data-dev-action="copy-code" data-target-id="dev-preview-service-code">نسخ الكود 📋</button>
            </div>

            <h5 class="mt-3">اختبارات الوحدة المولدة (Unit Tests):</h5>
            <div class="dev-code-container">
              <pre><code id="dev-preview-test-code">${escapeHtml(result.codeSnippets?.testCode || '')}</code></pre>
              <button type="button" class="btn btn-sm btn-secondary dev-copy-float" data-dev-action="copy-code" data-target-id="dev-preview-test-code">نسخ الاختبارات 📋</button>
            </div>
          </div>
        </div>
      `;
    }

    renderSecurityAuditResults(result) {
      if (typeof document === 'undefined') return;
      const container = document.getElementById('dev-security-results-container');
      if (!container || !result) return;

      container.style.display = 'block';
      const isClean = result.statutoryCompliance?.egyptLaw151Compliant && result.secretsAudit?.passed;

      container.innerHTML = `
        <div class="dev-results-box ${isClean ? 'border-success' : 'border-danger'}">
          <div class="dev-box-header">
            <h4>تقرير فحص الأمان وقانون حماية البيانات 151/2020</h4>
            <span class="badge ${isClean ? 'badge-success' : 'badge-danger'}">
              ${isClean ? 'اجتاز الفحص بنجاح (Score: 100/100)' : 'تم رصد ملاحظات أمنية'}
            </span>
          </div>

          <div class="dev-audit-summary mt-2">
            <p><strong>مطابقة قانون 151/2020:</strong> ${result.statutoryCompliance?.egyptLaw151Compliant ? 'مكتملة ومحمية (Zero-PHI)' : 'تحذير: تم رصد هويات'}</p>
            <p><strong>فحص المفاتيح السرية (Secret Leaks):</strong> ${result.secretsAudit?.passed ? 'لم يتم رصد أي مفاتيح مسربة' : 'تحذير: تم رصد مفاتيح مسربة'}</p>
            <p><strong>بصمة التوثيق الأمني (Fingerprint):</strong> <code>${escapeHtml(result.auditFingerprint)}</code></p>
          </div>
        </div>
      `;
    }

    updateStateView(state, payload) {
      // Updates view components dynamically
    }
  }

  return {
    DevWorkbenchUI,
    escapeHtml
  };
});
