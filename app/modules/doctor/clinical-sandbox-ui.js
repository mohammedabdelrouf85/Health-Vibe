/**
 * Health Vibe AI - Clinical Staging Sandbox Interactive UI Engine
 * Differential Clinical Review & Candidate Simulator Workspace
 *
 * Responsibilities:
 * 1. Deep link initialization via `/staging/clinical-sandbox?sid=...&token=...` or query parameters.
 * 2. Visual Candidate Rules & Questionnaire Editor with live weight adjustments.
 * 3. Comparative Simulation Dashboard with Concordance Rate, Priority Shifts & Score Deltas.
 * 4. Strict Clinical Safety Lockout Banner preventing hypoxemia degradation.
 * 5. Statutory Zero-PHI Form Validator (Egyptian Data Protection Law 151/2020).
 * 6. Responsive dark/light theme support with glassmorphic cards and micro-animations.
 */

'use strict';

(function (global) {
  let activeClient = null;
  let currentSessionData = null;
  let currentSimulationResults = null;
  let countdownTimerId = null;
  let activeTab = 'editor'; // 'editor' | 'simulation'

  const CANONICAL_CASE_TITLES_AR = {
    canonical_healthy_01: 'حالة 1: مريض سليم (علامات حيوية طبيعية)',
    canonical_mild_dyspnea_02: 'حالة 2: ضيق تنفس خفيف مع سعال بسيط',
    canonical_moderate_asthma_03: 'حالة 3: نوبة ربو شعبي متوسطة الحدة',
    canonical_severe_copd_04: 'حالة 4: تفاقم حاد لمرض السد الرئوي المزمن',
    canonical_acute_hypoxemia_05: 'حالة 5: طوارئ نقص أكسجين حاد (SpO2 86%)',
    canonical_elderly_comorbid_06: 'حالة 6: مسن يعاني من سكري وارتفاع ضغط',
    canonical_postop_atelectasis_07: 'حالة 7: مريض ما بعد جراحة مع تسارع تنفس',
    canonical_pediatric_bronchiolitis_08: 'حالة 8: طفل يعاني من نزلة شعبية حادة'
  };

  const PRIORITY_LABELS_AR = {
    low: 'منخفضة (Low)',
    moderate: 'متوسطة (Moderate)',
    urgent: 'مستعجلة (Urgent)',
    emergency: 'حرجة / طوارئ (Emergency)'
  };

  const PRIORITY_COLORS = {
    low: '#2cc570',
    moderate: '#f0b429',
    urgent: '#f97316',
    emergency: '#f06060'
  };

  function getClient() {
    if (!activeClient) {
      if (global.HealthVibes && global.HealthVibes.clinicalSandboxClient) {
        activeClient = global.HealthVibes.clinicalSandboxClient;
      } else if (global.clinicalSandboxClient) {
        activeClient = global.clinicalSandboxClient;
      } else {
        const ClientClass = (global.HealthVibes && global.HealthVibes.ClinicalSandboxClient) || global.ClinicalSandboxClient;
        activeClient = new ClientClass();
      }
    }
    return activeClient;
  }

  function startCountdownTimer(expiresAtISO) {
    if (countdownTimerId) clearInterval(countdownTimerId);
    const timerElem = document.getElementById('csbTimerValue');
    if (!timerElem || !expiresAtISO) return;

    function update() {
      const now = Date.now();
      const expiry = new Date(expiresAtISO).getTime();
      const diffSec = Math.max(0, Math.floor((expiry - now) / 1000));
      if (diffSec <= 0) {
        timerElem.innerHTML = '<span style="color: var(--red);">منتهية الصلاحية (Expired)</span>';
        clearInterval(countdownTimerId);
        return;
      }
      const mins = Math.floor(diffSec / 60);
      const secs = diffSec % 60;
      const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      timerElem.textContent = formatted;
      if (diffSec < 300) {
        timerElem.style.color = 'var(--red)';
      } else if (diffSec < 900) {
        timerElem.style.color = 'var(--amber)';
      } else {
        timerElem.style.color = 'var(--teal-2)';
      }
    }

    update();
    countdownTimerId = setInterval(update, 1000);
  }

  function renderLoading(container, message = 'جاري التحميل...') {
    container.innerHTML = `
      <div class="csb-loading-container" style="padding: 60px 20px; text-align: center;">
        <div class="breath-orb app-orb" style="margin: 0 auto 24px; animation: pulse 1.8s infinite ease-in-out;"><span></span></div>
        <h3 style="margin-bottom: 8px; color: var(--ink); font-size: 18px;">بيئة الاختبار السريري المعزولة (Clinical Staging Sandbox)</h3>
        <p style="color: var(--muted); font-size: 14px;">${escapeHtml(message)}</p>
      </div>
    `;
  }

  function renderError(container, err) {
    const errorMsg = err.message || 'حدث خطأ أثناء تحميل الجلسة السريرية.';
    const errorCode = err.code || 'ERR_SANDBOX_UNKNOWN';
    container.innerHTML = `
      <div class="csb-error-card" style="background: rgba(240, 96, 96, 0.08); border: 1px solid var(--red); border-radius: 12px; padding: 32px 24px; margin: 24px 0; text-align: right; direction: rtl;">
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
          <span style="font-size: 28px;">🛑</span>
          <div>
            <h3 style="margin: 0; color: var(--red); font-size: 18px;">تعذر الوصول إلى بيئة الاختبار المعزولة</h3>
            <span style="font-size: 12px; font-family: monospace; color: var(--muted);">رمز الخطأ: ${escapeHtml(errorCode)}</span>
          </div>
        </div>
        <p style="color: var(--ink); font-size: 14px; line-height: 1.6; margin: 12px 0 20px;">
          ${escapeHtml(errorMsg)}
        </p>
        <div style="display: flex; gap: 12px; flex-wrap: wrap;">
          <button type="button" class="solid-button" onclick="window.HealthVibes.ClinicalSandboxUI.initSandboxFromUrl()" style="padding: 8px 18px;">
            🔄 إعادة المحاولة
          </button>
          <button type="button" class="outline-button" onclick="if(window.showScreen) showScreen('doctor'); else window.history.back();" style="padding: 8px 18px;">
            ← العودة لعيادة الطبيب
          </button>
        </div>
      </div>
    `;
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  /**
   * Main Sandbox Workspace View
   */
  function renderWorkspace(container) {
    const session = currentSessionData;
    const sim = currentSimulationResults;
    const candidate = session.candidateDraft || {};
    const rules = candidate.rules || {};
    const thresholds = rules.thresholds || { normal: 0, mild: 1, moderate: 3, urgent: 6 };
    const items = rules.items || [];
    const recommendations = candidate.recommendations || {};

    const isSafetyLocked = sim && sim.safetyGuardrail && !sim.safetyGuardrail.passed;
    const isApproved = session.status === 'approved' || session.status === 'promoted';
    const isDiscarded = session.status === 'discarded' || session.status === 'revoked';

    container.innerHTML = `
      <div class="csb-workspace" style="direction: rtl; text-align: right; font-family: inherit; color: var(--ink);">
        <!-- Top Status & Context Header -->
        <div class="csb-header-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 20px 24px; margin-bottom: 24px; box-shadow: var(--shadow);">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px;">
            <div>
              <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
                <span style="font-size: 24px;">🧪</span>
                <h2 style="margin: 0; font-size: 20px; font-weight: 700; color: var(--teal-2);">بيئة الاختبار السريري المعزولة (Clinical Staging Sandbox)</h2>
                <span class="csb-status-pill" style="display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; background: ${getStatusBadgeBg(session.status)}; color: ${getStatusBadgeColor(session.status)}; border: 1px solid currentColor;">
                  ${getStatusBadgeTextAr(session.status)}
                </span>
              </div>
              <p style="margin: 0; color: var(--muted); font-size: 13.5px; line-height: 1.5;">
                مساحة معزولة ومحمية تشفيرياً تتيح للطبيب المراجع تجربة تعديل أوزان الأسئلة والتوصيات السريرية ومقارنتها عبر حالات افتراضية قبل اعتمادها للإنتاج.
              </p>
            </div>

            <div style="display: flex; gap: 12px; align-items: center; flex-wrap: wrap;">
              <button type="button" class="outline-button" onclick="if(window.showScreen) showScreen('doctor'); else window.history.back();" style="font-size: 13px; padding: 6px 14px;">
                ← عيادة الطبيب
              </button>
              <button type="button" class="solid-button" id="csbRunSimBtn" onclick="window.HealthVibes.ClinicalSandboxUI.triggerSimulation()" style="font-size: 13px; padding: 6px 16px; background: var(--teal);">
                ⚡ تشغيل المحاكاة السريرية
              </button>
            </div>
          </div>

          <!-- Metadata Ribbon -->
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--line); font-size: 12.5px;">
            <div>
              <span style="color: var(--muted); display: block;">معرف الجلسة:</span>
              <strong style="font-family: monospace; color: var(--ink);">${escapeHtml(session.sandboxId)}</strong>
            </div>
            <div>
              <span style="color: var(--muted); display: block;">الطبيب المراجع:</span>
              <strong style="color: var(--ink);">${escapeHtml(session.reviewer ? session.reviewer.name || session.reviewer.role : 'طبيب مراجع')}</strong>
            </div>
            <div>
              <span style="color: var(--muted); display: block;">البصمة التشفيرية (SHA-256):</span>
              <span style="font-family: monospace; color: var(--teal-2); font-size: var(--font-size-label, 12px);" title="${escapeHtml(session.candidateFingerprint)}">${session.candidateFingerprint ? session.candidateFingerprint.substring(0, 16) + '...' : '--'}</span>
            </div>
            <div>
              <span style="color: var(--muted); display: block;">صلاحية الرابط (TTL):</span>
              <strong id="csbTimerValue" style="color: var(--teal-2); font-size: 14px;">--:--</strong>
            </div>
          </div>
        </div>

        <!-- Safety Lockout Alert Banner -->
        ${isSafetyLocked ? `
          <div class="csb-safety-banner" style="background: rgba(240, 96, 96, 0.12); border: 2px solid var(--red); border-radius: 12px; padding: 16px 20px; margin-bottom: 24px; display: flex; align-items: center; gap: 14px;">
            <span style="font-size: 32px;">🚨</span>
            <div>
              <strong style="color: var(--red); font-size: 15px; display: block;">حاجز السلامة السريرية مغلق تلقائياً (Clinical Safety Lockout Active)</strong>
              <p style="margin: 4px 0 0; color: var(--ink); font-size: 13px; line-height: 1.5;">
                تم رصد تخفيض في أولوية حالات نقص الأكسجين الحاد ($SpO_2 < 90\%$) في مسودة القواعد الحالية. تم إيقاف وقفل إمكانية ترقية المسودة للإنتاج لحماية سلامة المرضى.
              </p>
            </div>
          </div>
        ` : ''}

        <!-- Tab Controls -->
        <div class="csb-tabs" style="display: flex; gap: 8px; margin-bottom: 20px; border-bottom: 2px solid var(--line); padding-bottom: 4px;">
          <button type="button" class="csb-tab-btn ${activeTab === 'editor' ? 'active' : ''}" onclick="window.HealthVibes.ClinicalSandboxUI.switchTab('editor')" style="background: none; border: none; padding: 10px 18px; font-size: 14px; font-weight: 600; cursor: pointer; color: ${activeTab === 'editor' ? 'var(--teal-2)' : 'var(--muted)'}; border-bottom: ${activeTab === 'editor' ? '3px solid var(--teal-2)' : '3px solid transparent'};">
            📝 محرر الأسئلة والقواعد التجريبية
          </button>
          <button type="button" class="csb-tab-btn ${activeTab === 'simulation' ? 'active' : ''}" onclick="window.HealthVibes.ClinicalSandboxUI.switchTab('simulation')" style="background: none; border: none; padding: 10px 18px; font-size: 14px; font-weight: 600; cursor: pointer; color: ${activeTab === 'simulation' ? 'var(--teal-2)' : 'var(--muted)'}; border-bottom: ${activeTab === 'simulation' ? '3px solid var(--teal-2)' : '3px solid transparent'};">
            📊 نتائج المحاكاة ومقارنة الأداء السريري ${sim ? `<span style="font-size: var(--font-size-label, 12px); padding: 2px 6px; border-radius: 10px; background: var(--teal); color: #000; margin-right: 4px;">${sim.summary.concordanceRate}%</span>` : ''}
          </button>
        </div>

        <!-- TAB 1: Editor Pane -->
        <div id="csbTabEditor" style="display: ${activeTab === 'editor' ? 'block' : 'none'};">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px;">
            <!-- Thresholds Editor -->
            <div class="csb-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 20px;">
              <h3 style="margin-top: 0; font-size: 16px; color: var(--teal-2); display: flex; align-items: center; gap: 8px;">
                <span>🎯</span> عتبات تصنيف درجات الفرز (Points Thresholds)
              </h3>
              <p style="color: var(--muted); font-size: 12.5px; margin-bottom: 16px;">
                حدد الحد الأدنى من النقاط المطلوب للانتقال بين مستويات الخطورة السريرية:
              </p>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                <div>
                  <label style="display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px;">طبيعي (Normal):</label>
                  <input type="number" id="csbThreshNormal" class="custom-input" style="width: 100%; padding: 8px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 6px; color: var(--ink);" value="${thresholds.normal ?? 0}">
                </div>
                <div>
                  <label style="display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px;">خفيف (Mild):</label>
                  <input type="number" id="csbThreshMild" class="custom-input" style="width: 100%; padding: 8px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 6px; color: var(--ink);" value="${thresholds.mild ?? 1}">
                </div>
                <div>
                  <label style="display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px;">متوسط (Moderate):</label>
                  <input type="number" id="csbThreshMod" class="custom-input" style="width: 100%; padding: 8px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 6px; color: var(--ink);" value="${thresholds.moderate ?? 3}">
                </div>
                <div>
                  <label style="display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px;">مستعجل (Urgent):</label>
                  <input type="number" id="csbThreshUrgent" class="custom-input" style="width: 100%; padding: 8px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 6px; color: var(--ink);" value="${thresholds.urgent ?? 6}">
                </div>
              </div>
            </div>

            <!-- Triage Question Weights -->
            <div class="csb-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 20px;">
              <h3 style="margin-top: 0; font-size: 16px; color: var(--teal-2); display: flex; align-items: center; gap: 8px;">
                <span>⚖️</span> أوزان الأسئلة السريرية (Triage Question Items)
              </h3>
              <p style="color: var(--muted); font-size: 12.5px; margin-bottom: 16px;">
                تعديل وزن النقاط المضافة عند إجابة المريض بنعم على كل سؤال:
              </p>

              <div id="csbItemsContainer" style="max-height: 240px; overflow-y: auto; padding-left: 4px;">
                ${items.map((item, idx) => `
                  <div class="csb-item-row" data-item-id="${escapeHtml(item.id)}" style="display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; margin-bottom: 6px; background: var(--surface-2); border-radius: 6px; border: 1px solid var(--line);">
                    <div style="flex: 1; padding-left: 10px;">
                      <strong style="font-size: 13px; color: var(--ink); display: block;">${escapeHtml(item.label || item.id)}</strong>
                      <span style="font-size: var(--font-size-label, 12px); color: var(--muted); font-family: monospace;">${escapeHtml(item.id)}</span>
                    </div>
                    <div style="display: flex; align-items: center; gap: 6px;">
                      <span style="font-size: var(--font-size-label, 12px); color: var(--muted);">النقاط:</span>
                      <input type="number" class="csb-item-weight" data-index="${idx}" style="width: 60px; padding: 4px 6px; background: var(--surface); border: 1px solid var(--line); border-radius: 4px; color: var(--teal-2); font-weight: 700; text-align: center;" value="${item.points ?? 1}">
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- Recommendations Text Customizer -->
          <div class="csb-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 20px; margin-top: 20px;">
            <h3 style="margin-top: 0; font-size: 16px; color: var(--teal-2); display: flex; align-items: center; gap: 8px;">
              <span>📋</span> نصوص التوصيات الطبية المقترحة (Recommendation Protocols)
            </h3>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px;">
              <div>
                <label style="display: block; font-size: 12px; color: var(--green); margin-bottom: 4px; font-weight: 600;">توصية الحالات المنخفضة (Low):</label>
                <textarea id="csbRecLow" class="custom-textarea" rows="2" style="width: 100%; padding: 8px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 6px; color: var(--ink); font-size: 12.5px;">${escapeHtml(recommendations.low || 'متابعة دورية والراحة المنزلية.')}</textarea>
              </div>
              <div>
                <label style="display: block; font-size: 12px; color: var(--amber); margin-bottom: 4px; font-weight: 600;">توصية الحالات المتوسطة (Moderate):</label>
                <textarea id="csbRecMod" class="custom-textarea" rows="2" style="width: 100%; padding: 8px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 6px; color: var(--ink); font-size: 12.5px;">${escapeHtml(recommendations.moderate || 'استشارة طبيب خلال 24 ساعة.')}</textarea>
              </div>
              <div>
                <label style="display: block; font-size: 12px; color: var(--red); margin-bottom: 4px; font-weight: 600;">توصية الحالات المستعجلة / الحرجة (Urgent / Emergency):</label>
                <textarea id="csbRecUrgent" class="custom-textarea" rows="2" style="width: 100%; padding: 8px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 6px; color: var(--ink); font-size: 12.5px;">${escapeHtml(recommendations.urgent || 'التوجه الفوري لأقرب طوارئ أو الاتصال بالإسعاف 123.')}</textarea>
              </div>
            </div>

            <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px;">
              <button type="button" class="solid-button" id="csbSaveConfigBtn" onclick="window.HealthVibes.ClinicalSandboxUI.saveCandidateConfig()" style="font-size: 13.5px; padding: 8px 20px;">
                💾 حفظ المسودة واختبارها بالمحاكاة
              </button>
            </div>
          </div>
        </div>

        <!-- TAB 2: Simulation Results Pane -->
        <div id="csbTabSimulation" style="display: ${activeTab === 'simulation' ? 'block' : 'none'};">
          ${!sim ? `
            <div style="text-align: center; padding: 40px 20px; background: var(--surface); border: 1px dashed var(--line); border-radius: 12px;">
              <span style="font-size: 36px; display: block; margin-bottom: 12px;">🔬</span>
              <h4 style="margin: 0 0 8px; color: var(--ink);">لم يتم تشغيل المحاكاة السريرية بعد</h4>
              <p style="color: var(--muted); font-size: 13.5px; max-width: 500px; margin: 0 auto 16px;">
                قم بتشغيل المحاكاة لاختبار مسودة القواعد على الحالات الافتراضية المعيارية وحساب نسبة التطابق ودلتا الدرجات ومؤشرات السلامة.
              </p>
              <button type="button" class="solid-button" onclick="window.HealthVibes.ClinicalSandboxUI.triggerSimulation()" style="padding: 9px 24px;">
                ⚡ تشغيل المحاكاة الآن
              </button>
            </div>
          ` : `
            <!-- Differential Scorecard Grid -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 24px;">
              <div class="csb-stat-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 16px; text-align: center;">
                <span style="font-size: 12px; color: var(--muted); display: block;">معدل التطابق السريري (Concordance):</span>
                <strong style="font-size: 28px; color: ${sim.summary.concordanceRate >= 80 ? 'var(--green)' : 'var(--amber)'}; display: block; margin: 4px 0;">${sim.summary.concordanceRate}%</strong>
                <span style="font-size: var(--font-size-label, 12px); color: var(--muted);">${sim.summary.concordantCases} من أصل ${sim.summary.totalCases} حالة متطابقة</span>
              </div>

              <div class="csb-stat-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 16px; text-align: center;">
                <span style="font-size: 12px; color: var(--muted); display: block;">الحالات المرقاة (Upgraded):</span>
                <strong style="font-size: 28px; color: var(--teal-2); display: block; margin: 4px 0;">${sim.summary.upgradedCases}</strong>
                <span style="font-size: var(--font-size-label, 12px); color: var(--muted);">ارتفعت درجة خطورتها</span>
              </div>

              <div class="csb-stat-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 16px; text-align: center;">
                <span style="font-size: 12px; color: var(--muted); display: block;">الحالات المخفضة (Downgraded):</span>
                <strong style="font-size: 28px; color: ${sim.summary.downgradedCases > 0 ? 'var(--amber)' : 'var(--muted)'}; display: block; margin: 4px 0;">${sim.summary.downgradedCases}</strong>
                <span style="font-size: var(--font-size-label, 12px); color: var(--muted);">انخفضت درجة خطورتها</span>
              </div>

              <div class="csb-stat-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 16px; text-align: center;">
                <span style="font-size: 12px; color: var(--muted); display: block;">حاجز السلامة السريرية:</span>
                <strong style="font-size: 24px; color: ${sim.safetyGuardrail.passed ? 'var(--green)' : 'var(--red)'}; display: block; margin: 6px 0;">
                  ${sim.safetyGuardrail.passed ? '🛡️ معتمد وآمن' : '🚨 محظور تلقائياً'}
                </strong>
                <span style="font-size: var(--font-size-label, 12px); color: var(--muted);">${sim.safetyGuardrail.passed ? 'لا يوجد انخفاض أكسجين متدهور' : 'تم اكتشاف SpO2 < 90% مخفض'}</span>
              </div>
            </div>

            <!-- Detailed Case Comparison Table -->
            <div class="csb-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 20px; overflow-x: auto;">
              <h3 style="margin-top: 0; font-size: 16px; color: var(--teal-2); display: flex; align-items: center; gap: 8px;">
                <span>📋</span> جدول المقارنة التفصيلي لكل حالة افتراضية (Case-by-Case Differentials)
              </h3>
              <table style="width: 100%; border-collapse: collapse; font-size: 12.5px; text-align: right;">
                <thead>
                  <tr style="border-bottom: 2px solid var(--line); color: var(--muted);">
                    <th style="padding: 10px 8px;">الحالة الافتراضية</th>
                    <th style="padding: 10px 8px;">قواعد الإنتاج الحالية</th>
                    <th style="padding: 10px 8px;">المسودة التجريبية</th>
                    <th style="padding: 10px 8px;">فرق النقاط (&Delta; Score)</th>
                    <th style="padding: 10px 8px;">تغير الأولوية</th>
                  </tr>
                </thead>
                <tbody>
                  ${sim.cases.map(c => `
                    <tr style="border-bottom: 1px solid var(--line);">
                      <td style="padding: 10px 8px;">
                        <strong style="color: var(--ink); display: block;">${escapeHtml(CANONICAL_CASE_TITLES_AR[c.caseId] || c.caseName || c.caseId)}</strong>
                        <span style="font-size: var(--font-size-label, 12px); color: var(--muted);">SpO2: ${c.vitals ? c.vitals.oxygenLevel : '--'}% | نبض: ${c.vitals ? c.vitals.heartRate : '--'}</span>
                      </td>
                      <td style="padding: 10px 8px;">
                        <span style="display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: var(--font-size-label, 12px); font-weight: 600; color: #fff; background: ${PRIORITY_COLORS[c.baseline.priority] || '#666'};">
                          ${escapeHtml(PRIORITY_LABELS_AR[c.baseline.priority] || c.baseline.priority)}
                        </span>
                        <div style="font-size: var(--font-size-label, 12px); color: var(--muted); margin-top: 2px;">${c.baseline.score} نقطة</div>
                      </td>
                      <td style="padding: 10px 8px;">
                        <span style="display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: var(--font-size-label, 12px); font-weight: 600; color: #fff; background: ${PRIORITY_COLORS[c.candidate.priority] || '#666'};">
                          ${escapeHtml(PRIORITY_LABELS_AR[c.candidate.priority] || c.candidate.priority)}
                        </span>
                        <div style="font-size: var(--font-size-label, 12px); color: var(--muted); margin-top: 2px;">${c.candidate.score} نقطة</div>
                      </td>
                      <td style="padding: 10px 8px; font-weight: 700; color: ${c.deltaScore === 0 ? 'var(--muted)' : (c.deltaScore > 0 ? 'var(--teal-2)' : 'var(--amber)')};">
                        ${c.deltaScore > 0 ? `+${c.deltaScore}` : c.deltaScore}
                      </td>
                      <td style="padding: 10px 8px;">
                        ${c.shift === 'concordant' ? '<span style="color: var(--green);">↔️ متطابقة</span>' : (c.shift === 'upgraded' ? '<span style="color: var(--teal-2);">⬆️ ترقية خطورة</span>' : '<span style="color: var(--amber);">⬇️ تخفيض خطورة</span>')}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>

            <!-- Virtual Test Case Creator (with Zero-PHI Protection) -->
            <div class="csb-card" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 20px; margin-top: 20px;">
              <h3 style="margin-top: 0; font-size: 15px; color: var(--teal-2); display: flex; align-items: center; gap: 8px;">
                <span>➕</span> إضافة حالة افتراضية مخصصة للمحاكاة (Zero-PHI Virtual Case)
              </h3>
              <p style="color: var(--muted); font-size: 12px; margin-bottom: 12px;">
                يمنع إدخال أي أسماء أو أرقام قومية أو هواتف حقيقية بموجب قانون حماية البيانات الشخصية المصري 151/2020.
              </p>

              <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px;">
                <div>
                  <label style="display: block; font-size: var(--font-size-label, 12px); color: var(--muted); margin-bottom: 4px;">وصف الحالة الافتراضية:</label>
                  <input type="text" id="csbNewCaseDesc" placeholder="مثال: حالة ربو بعد مجهود" style="width: 100%; padding: 6px 8px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 6px; color: var(--ink); font-size: 12px;">
                </div>
                <div>
                  <label style="display: block; font-size: var(--font-size-label, 12px); color: var(--muted); margin-bottom: 4px;">نسبة الأكسجين (%):</label>
                  <input type="number" id="csbNewCaseO2" value="95" min="60" max="100" style="width: 100%; padding: 6px 8px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 6px; color: var(--ink); font-size: 12px;">
                </div>
                <div>
                  <label style="display: block; font-size: var(--font-size-label, 12px); color: var(--muted); margin-bottom: 4px;">النبض (bpm):</label>
                  <input type="number" id="csbNewCasePulse" value="82" min="30" max="220" style="width: 100%; padding: 6px 8px; background: var(--surface-2); border: 1px solid var(--line); border-radius: 6px; color: var(--ink); font-size: 12px;">
                </div>
                <div style="display: flex; align-items: flex-end;">
                  <button type="button" class="outline-button" onclick="window.HealthVibes.ClinicalSandboxUI.addNewVirtualCase()" style="width: 100%; font-size: 12.5px; padding: 7px;">
                    + إضافة للمحاكاة
                  </button>
                </div>
              </div>
            </div>
          `}
        </div>

        <!-- Governance Release Footer -->
        <div class="csb-footer-actions" style="margin-top: 30px; padding: 18px 24px; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
          <div>
            <strong style="color: var(--ink); font-size: 14px; display: block;">حوكمة واعتماد التعديلات السريرية</strong>
            <span style="color: var(--muted); font-size: 12px;">
              ${isSafetyLocked ? '⚠️ الاعتماد مغلق لوجود محاذير سلامة سريرية.' : 'يمكنك اعتماد المسودة وترقيتها لقواعد الإنتاج الحية.'}
            </span>
          </div>

          <div style="display: flex; gap: 12px;">
            <button type="button" class="outline-button" onclick="window.HealthVibes.ClinicalSandboxUI.discardSession()" style="color: var(--red); border-color: var(--red); font-size: 13px; padding: 8px 16px;">
              🗑️ إلغاء الجلسة وحذف المسودة
            </button>
            <button type="button" class="solid-button" id="csbApproveBtn" ${isSafetyLocked || !sim || isApproved || isDiscarded ? 'disabled' : ''} onclick="window.HealthVibes.ClinicalSandboxUI.approveCandidate()" style="font-size: 13px; padding: 8px 20px; background: var(--green); color: #fff;">
              ✅ اعتماد وترقية للإنتاج
            </button>
          </div>
        </div>
      </div>
    `;

    startCountdownTimer(session.expiresAt);
  }

  function getStatusBadgeBg(status) {
    switch (status) {
      case 'active': return 'rgba(9, 184, 182, 0.15)';
      case 'evaluating': return 'rgba(240, 180, 41, 0.15)';
      case 'locked': return 'rgba(240, 96, 96, 0.18)';
      case 'approved': case 'promoted': return 'rgba(44, 197, 112, 0.18)';
      case 'discarded': case 'revoked': return 'rgba(154, 193, 191, 0.12)';
      default: return 'rgba(9, 184, 182, 0.15)';
    }
  }

  function getStatusBadgeColor(status) {
    switch (status) {
      case 'active': return 'var(--teal-2)';
      case 'evaluating': return 'var(--amber)';
      case 'locked': return 'var(--red)';
      case 'approved': case 'promoted': return 'var(--green)';
      case 'discarded': case 'revoked': return 'var(--muted)';
      default: return 'var(--teal-2)';
    }
  }

  function getStatusBadgeTextAr(status) {
    switch (status) {
      case 'active': return 'نشطة (Active)';
      case 'evaluating': return 'قيد التقييم (Evaluating)';
      case 'locked': return 'مغلقة للسلامة (Safety Lockout)';
      case 'approved': return 'معتمدة للإنتاج (Approved)';
      case 'promoted': return 'مرقاة حية (Promoted)';
      case 'discarded': return 'ملغاة (Discarded)';
      case 'revoked': return 'مبطلة أمنياً (Revoked)';
      case 'expired': return 'منتهية الصلاحية (Expired)';
      default: return status || 'نشطة';
    }
  }

  const ClinicalSandboxUI = {
    /**
     * Mount sandbox interface into target container
     */
    async mount(container, options = {}) {
      if (!container) return;
      const client = getClient();
      const sessionId = options.sessionId || (options.session && options.session.sandboxId);
      const token = options.token || (options.session && options.session.accessToken);

      if (sessionId && token) {
        client.setCredentials(sessionId, token);
      }

      renderLoading(container, 'جاري الاتصال ببيئة الاختبار المعزولة والتحقق من التوقيع التشفيري...');

      try {
        if (options.session) {
          currentSessionData = options.session;
        } else {
          currentSessionData = await client.loadSession();
        }

        // If simulation was pre-executed
        if (currentSessionData.simulationResults) {
          currentSimulationResults = currentSessionData.simulationResults;
        }

        renderWorkspace(container);
      } catch (err) {
        renderError(container, err);
      }
    },

    /**
     * Initialize sandbox from URL query parameters (screen=clinical-sandbox&sid=...&token=...)
     */
    async initSandboxFromUrl() {
      const container = document.getElementById('clinicalSandboxContainer') || document.getElementById('reportContainer');
      if (!container) return;

      const urlParams = new URLSearchParams(window.location.search);
      const sid = urlParams.get('sid') || urlParams.get('sessionId');
      const token = urlParams.get('token');

      const client = getClient();
      if (sid && token) {
        client.setCredentials(sid, token);
      }

      await this.mount(container, { sessionId: sid, token });
    },

    switchTab(tabName) {
      activeTab = tabName;
      const container = document.getElementById('clinicalSandboxContainer');
      if (container && currentSessionData) {
        renderWorkspace(container);
      }
    },

    async saveCandidateConfig() {
      const client = getClient();
      const saveBtn = document.getElementById('csbSaveConfigBtn');
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = '⏳ جاري الحفظ...';
      }

      try {
        const normalVal = parseInt(document.getElementById('csbThreshNormal')?.value, 10) || 0;
        const mildVal = parseInt(document.getElementById('csbThreshMild')?.value, 10) || 1;
        const modVal = parseInt(document.getElementById('csbThreshMod')?.value, 10) || 3;
        const urgentVal = parseInt(document.getElementById('csbThreshUrgent')?.value, 10) || 6;

        const candidate = JSON.parse(JSON.stringify(currentSessionData.candidateDraft || {}));
        candidate.rules = candidate.rules || {};
        candidate.rules.thresholds = { normal: normalVal, mild: mildVal, moderate: modVal, urgent: urgentVal };

        // Collect item weights
        const weightInputs = document.querySelectorAll('.csb-item-weight');
        if (candidate.rules.items && weightInputs.length) {
          weightInputs.forEach(inp => {
            const idx = parseInt(inp.dataset.index, 10);
            if (candidate.rules.items[idx]) {
              candidate.rules.items[idx].points = parseInt(inp.value, 10) || 1;
            }
          });
        }

        // Collect recommendations
        candidate.recommendations = candidate.recommendations || {};
        candidate.recommendations.low = document.getElementById('csbRecLow')?.value || candidate.recommendations.low;
        candidate.recommendations.moderate = document.getElementById('csbRecMod')?.value || candidate.recommendations.moderate;
        candidate.recommendations.urgent = document.getElementById('csbRecUrgent')?.value || candidate.recommendations.urgent;

        await client.updateConfig(candidate);
        currentSessionData = client.currentSession;

        if (window.showToast) {
          window.showToast('✅ تم حفظ المسودة وتحديث البصمة التشفيرية بنجاح.');
        }

        // Automatically trigger simulation to see differential effects
        await this.triggerSimulation();
      } catch (err) {
        if (window.showToast) {
          window.showToast(`❌ ${err.message || 'فشل حفظ المسودة'}`);
        } else {
          alert(err.message);
        }
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = '💾 حفظ المسودة واختبارها بالمحاكاة';
        }
      }
    },

    async triggerSimulation() {
      const client = getClient();
      const simBtn = document.getElementById('csbRunSimBtn');
      if (simBtn) {
        simBtn.disabled = true;
        simBtn.textContent = '⚡ جاري المحاكاة...';
      }

      try {
        const results = await client.runSimulation();
        currentSimulationResults = results;
        activeTab = 'simulation';
        const container = document.getElementById('clinicalSandboxContainer');
        if (container) {
          renderWorkspace(container);
        }
        if (window.showToast) {
          window.showToast(`📊 اكتملت المحاكاة السريرية: معدل التطابق ${results.summary.concordanceRate}%`);
        }
      } catch (err) {
        if (window.showToast) {
          window.showToast(`❌ فشل تشغيل المحاكاة: ${err.message}`);
        } else {
          alert(err.message);
        }
      } finally {
        if (simBtn) {
          simBtn.disabled = false;
          simBtn.textContent = '⚡ تشغيل المحاكاة السريرية';
        }
      }
    },

    async addNewVirtualCase() {
      const client = getClient();
      const descInput = document.getElementById('csbNewCaseDesc');
      const o2Input = document.getElementById('csbNewCaseO2');
      const pulseInput = document.getElementById('csbNewCasePulse');

      const desc = descInput ? descInput.value.trim() : '';
      const o2 = o2Input ? parseInt(o2Input.value, 10) : 95;
      const pulse = pulseInput ? parseInt(pulseInput.value, 10) : 80;

      if (!desc) {
        alert('يرجى إدخال وصف للحالة الافتراضية.');
        return;
      }

      const newCase = {
        name: desc,
        vitals: { oxygenLevel: o2, heartRate: pulse, respiratoryRate: 20 },
        answers: { dyspnea: true, chestPain: false, fever: false }
      };

      try {
        await client.addVirtualTestCase(newCase);
        if (descInput) descInput.value = '';
        if (window.showToast) window.showToast('✅ تمت إضافة الحالة الافتراضية بنجاح.');
        await this.triggerSimulation();
      } catch (err) {
        if (window.showToast) window.showToast(`❌ ${err.message}`);
        else alert(err.message);
      }
    },

    async approveCandidate() {
      const client = getClient();
      const confirmed = confirm('هل أنت متأكد من اعتماد مسودة القواعد السريرية وترقيتها لبيئة الإنتاج الحية؟ ستسري على كافة الفحوصات القادمة.');
      if (!confirmed) return;

      const approveBtn = document.getElementById('csbApproveBtn');
      if (approveBtn) {
        approveBtn.disabled = true;
        approveBtn.textContent = '⏳ جاري الاعتماد والترقية...';
      }

      try {
        await client.submitForApproval({ approvalNote: 'Approved candidate rules via Clinical Staging Sandbox UI' });
        currentSessionData = client.currentSession;
        const container = document.getElementById('clinicalSandboxContainer');
        if (container) renderWorkspace(container);
        if (window.showToast) {
          window.showToast('🎉 تم اعتماد مسودة القواعد وترقيتها للإنتاج بنجاح!');
        }
      } catch (err) {
        if (window.showToast) window.showToast(`❌ ${err.message}`);
        else alert(err.message);
      } finally {
        if (approveBtn) {
          approveBtn.disabled = false;
          approveBtn.textContent = '✅ اعتماد وترقية للإنتاج';
        }
      }
    },

    async discardSession() {
      const client = getClient();
      const confirmed = confirm('هل أنت متأكد من إلغاء جلسة الفحص المعزولة وحذف المسودة؟ لا يمكن التراجع عن هذا الإجراء.');
      if (!confirmed) return;

      try {
        await client.discardSession('Reviewer discarded via UI');
        if (window.showToast) window.showToast('تم إلغاء الجلسة.');
        if (window.showScreen) showScreen('doctor');
        else window.history.back();
      } catch (err) {
        if (window.showToast) window.showToast(`❌ ${err.message}`);
        else alert(err.message);
      }
    }
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.ClinicalSandboxUI = ClinicalSandboxUI;
  global.ClinicalSandboxUI = ClinicalSandboxUI;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ClinicalSandboxUI };
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
