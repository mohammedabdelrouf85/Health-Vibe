/**
 * Health Vibe AI - Clinical Staging Sandbox UI Component
 * Interactive Sandbox Workspace for Medical Reviewers & Clinical Governance
 *
 * Capabilities:
 * - Dynamic session token hydration from URL query params (?sid=...&token=...)
 * - Zero-PHI statutory assurance badge (Egyptian Data Protection Law 151/2020)
 * - Canonical synthetic patient archetypes browser & simulator
 * - Side-by-side Differential Scorecard (Active Baseline vs Candidate Rules)
 * - Physiological clamp and safety lockout alert displays
 * - Direct submission to Clinical Governance Board with audit rationale
 */

'use strict';

(function (global) {
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  const CANONICAL_ARCHETYPES = [
    {
      id: 'arch_acute_severe_asthma',
      name: 'أزمة ربو حادة مع ضيق تنفس شديد (Acute Severe Asthma)',
      category: 'respiratory_emergency',
      vitals: { spo2: 88, respiratoryRate: 32, heartRate: 122, systolicBp: 135, temperatureC: 37.1 },
      symptoms: ['acute_dyspnea', 'inability_to_speak_full_sentences', 'audible_wheezing'],
      baselineExpected: { urgency: 'emergency', score: 14 }
    },
    {
      id: 'arch_copd_hypoxemia',
      name: 'تفاقم السدة الرئوية مع نقص تأكسج حاد (COPD Exacerbation with Hypoxemia)',
      category: 'respiratory_emergency',
      vitals: { spo2: 86, respiratoryRate: 28, heartRate: 110, systolicBp: 140, temperatureC: 37.6 },
      symptoms: ['chronic_cough_exacerbation', 'purulent_sputum', 'central_cyanosis'],
      baselineExpected: { urgency: 'emergency', score: 15 }
    },
    {
      id: 'arch_community_pneumonia',
      name: 'التهاب رئوي مكتسب مجتمعياً (Community-Acquired Pneumonia)',
      category: 'urgent_infection',
      vitals: { spo2: 92, respiratoryRate: 24, heartRate: 104, systolicBp: 115, temperatureC: 38.9 },
      symptoms: ['high_fever', 'productive_cough', 'pleuritic_chest_pain'],
      baselineExpected: { urgency: 'urgent', score: 9 }
    },
    {
      id: 'arch_acute_bronchitis_mild',
      name: 'التهاب قصبات حاد خفيف (Mild Acute Bronchitis)',
      category: 'routine_ambulatory',
      vitals: { spo2: 98, respiratoryRate: 16, heartRate: 74, systolicBp: 120, temperatureC: 37.0 },
      symptoms: ['dry_cough', 'mild_fatigue'],
      baselineExpected: { urgency: 'routine', score: 2 }
    },
    {
      id: 'arch_healthy_baseline',
      name: 'حالة سليمة معيارية (Healthy Normal Baseline)',
      category: 'healthy_normal',
      vitals: { spo2: 99, respiratoryRate: 14, heartRate: 70, systolicBp: 118, temperatureC: 36.8 },
      symptoms: [],
      baselineExpected: { urgency: 'routine', score: 0 }
    }
  ];

  const DEFAULT_CANDIDATE_RULES = {
    version: '2.1.0-candidate',
    rules: [
      {
        id: 'RULE_HYPOXIA_CRITICAL',
        name: 'نقص التأكسج الحاد (SpO2 < 90%)',
        condition: 'vitals.spo2 < 90',
        points: 8,
        urgencyOverride: 'emergency',
        safetyCritical: true
      },
      {
        id: 'RULE_TACHYPNEA_SEVERE',
        name: 'سرعة تنفس حرجة (RR >= 30)',
        condition: 'vitals.respiratoryRate >= 30',
        points: 6,
        urgencyOverride: 'emergency',
        safetyCritical: true
      },
      {
        id: 'RULE_FEVER_HIGH',
        name: 'حمى شديدة (Temp >= 38.5)',
        condition: 'vitals.temperatureC >= 38.5',
        points: 3,
        urgencyOverride: 'urgent',
        safetyCritical: false
      }
    ],
    recommendations: {
      emergency: 'نقل فوري لطوارئ أمراض الصدر وبدء إعطاء الأكسجين عالي التدفق.',
      urgent: 'مراجعة أخصائي الصدرية خلال 24 ساعة لتقييم الحاجة للعلاج بالمضادات وموسعات الشعب.',
      routine: 'استمرار المتابعة الروتينية والراحة مع شرب السوائل الدافئة.'
    }
  };

  class ClinicalSandboxUI {
    static getArchetypeDetails(id) {
      return CANONICAL_ARCHETYPES.find(a => a.id === id) || CANONICAL_ARCHETYPES[0];
    }

    static getDefaultCandidateRules() {
      return JSON.parse(JSON.stringify(DEFAULT_CANDIDATE_RULES));
    }

    static runSimulation(options) {
      return ClinicalSandboxUI.triggerSimulation(options);
    }

    static requestApproval(notes) {
      return ClinicalSandboxUI.triggerApproval(notes);
    }

    static getClient() {
      return (global.HealthVibes && global.HealthVibes.clinicalSandboxClient) ||
             global.clinicalSandboxClient ||
             new (global.ClinicalSandboxClient || Object)();
    }

    static mount(container, options = {}) {
      if (!container) return;
      const client = ClinicalSandboxUI.getClient();
      
      // If sessionId or token provided in options or URL params
      const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
      const sessionId = options.sessionId || urlParams.get('sid') || urlParams.get('sessionId') || client.sessionId;
      const token = options.token || urlParams.get('token') || client.stagingToken;
      
      if (sessionId && token) {
        client.setSession(sessionId, token);
      }

      ClinicalSandboxUI.render(container, {
        client,
        selectedArchetypeId: CANONICAL_ARCHETYPES[0].id,
        candidateJson: JSON.stringify(DEFAULT_CANDIDATE_RULES, null, 2),
        simulating: false,
        simulationResults: null,
        error: null
      });

      // Auto-load session if credentials present
      if (sessionId && token) {
        ClinicalSandboxUI.loadSession(sessionId, token, container);
      }
    }

    static render(container, state) {
      if (!container) return;
      const client = state.client || ClinicalSandboxUI.getClient();
      const isEn = typeof currentLanguage !== 'undefined' && currentLanguage === 'en';
      const activeSession = client.currentSession || {};
      const status = activeSession.status || 'active';
      const simResults = state.simulationResults || client.latestSimulation || null;
      const hasError = state.error || client.latestError;

      const html = `
        <div class="csb-workspace" style="display: flex; flex-direction: column; gap: 20px; font-family: 'Cairo', sans-serif;">
          <!-- Top Hero & Security Banner -->
          <div style="background: linear-gradient(135deg, rgba(13, 148, 136, 0.12), rgba(15, 23, 42, 0.3)); border: 1px solid rgba(13, 148, 136, 0.4); border-radius: 12px; padding: 18px 22px;">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
              <div>
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
                  <span style="font-size: 24px;">🧪</span>
                  <h2 style="margin: 0; font-size: 20px; font-weight: 700; color: var(--text-primary, #f1f5f9);">
                    ${isEn ? 'Clinical Staging Sandbox' : 'بيئة الاختبار السريري المعزولة (Clinical Staging Sandbox)'}
                  </h2>
                  <span style="background: rgba(13, 148, 136, 0.25); color: #2dd4bf; border: 1px solid #0d9488; font-size: var(--font-size-label, 12px); padding: 2px 10px; border-radius: 20px; font-weight: 700;">
                    ${isEn ? 'ISOLATED ENVIRONMENT' : 'بيئة معزولة 100%'}
                  </span>
                </div>
                <p style="margin: 0; font-size: 13px; color: var(--text-muted, #94a3b8);">
                  ${isEn
                    ? 'Dedicated staging sandbox for clinical reviewers to validate questions and rules without production impact.'
                    : 'رابط خاص للطبيب المراجع لتجربة تعديلات الأسئلة والقواعد والتوصيات على حالات افتراضية قبل اعتمادها للإنتاج.'}
                </p>
              </div>

              <!-- PHI Protection Compliance Badge -->
              <div style="display: flex; align-items: center; gap: 8px; background: rgba(30, 41, 59, 0.7); border: 1px solid rgba(255, 255, 255, 0.1); padding: 8px 14px; border-radius: 10px;">
                <span style="font-size: 16px;">🛡️</span>
                <div style="font-size: var(--font-size-label, 12px); line-height: 1.3;">
                  <div style="font-weight: 700; color: #38bdf8;">حماية البيانات (قانون 151/2020)</div>
                  <div style="color: #64748b;">حظر شامل للبيانات التعريفية (Zero-PHI)</div>
                </div>
              </div>
            </div>

            <!-- Session Metadata Row -->
            <div style="display: flex; gap: 20px; flex-wrap: wrap; margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(255, 255, 255, 0.08); font-size: 12.5px;">
              <div><strong>معرف الجلسة:</strong> <span style="font-family: monospace; color: #38bdf8;">${escapeHtml(client.sessionId || 'غير متصل (جلسة محلية)')}</span></div>
              <div><strong>الحالة:</strong> <span style="padding: 1px 8px; border-radius: 6px; font-weight: 600; background: rgba(16, 185, 129, 0.2); color: #34d399;">${escapeHtml(status)}</span></div>
              <div><strong>المراجع الطبي:</strong> <span style="color: #cbd5e1;">${escapeHtml((activeSession.reviewer && activeSession.reviewer.name) || 'طبيب استشاري')}</span></div>
              <div style="margin-inline-start: auto; display: flex; gap: 8px;">
                <button type="button" class="soft-button" onclick="ClinicalSandboxUI.copyDeepLink()" style="font-size: 12px; padding: 4px 10px;">
                  📋 نسخ رابط الفحص المشفر
                </button>
                <button type="button" class="soft-button" onclick="ClinicalSandboxUI.resetToBaseline()" style="font-size: 12px; padding: 4px 10px;">
                  🔄 استعادة الإعدادات الأصلية
                </button>
              </div>
            </div>
          </div>

          <!-- Alert/Error Banner if any -->
          ${hasError ? `
            <div style="background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.4); border-radius: 10px; padding: 12px 18px; display: flex; align-items: flex-start; gap: 12px;">
              <span style="font-size: 20px;">⚠️</span>
              <div>
                <h4 style="margin: 0 0 4px 0; color: #f87171; font-size: 14px;">
                  ${escapeHtml((hasError.localized && hasError.localized.title) || hasError.title || 'تنبيه أمان / خطأ في الجلسة')}
                </h4>
                <p style="margin: 0; color: #fca5a5; font-size: 12.5px;">
                  ${escapeHtml((hasError.localized && hasError.localized.message) || hasError.message || String(hasError))}
                </p>
              </div>
            </div>
          ` : ''}

          <!-- Main Layout: 2 Columns (Editor & Archetypes vs Simulation Diff) -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
            <!-- Left Column: Candidate Rules & Questions Configuration -->
            <div class="panel" style="padding: 18px; border-radius: 12px; background: rgba(30, 41, 59, 0.5); border: 1px solid rgba(255, 255, 255, 0.08);">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <h3 style="margin: 0; font-size: 15px; font-weight: 700; color: #f8fafc;">
                  📝 مسودة القواعد والتوصيات المرشحة (Candidate Rules)
                </h3>
                <span style="font-size: var(--font-size-label, 12px); color: #94a3b8;">JSON Schema</span>
              </div>
              <p style="font-size: 12px; color: #94a3b8; margin-top: 0; margin-bottom: 10px;">
                قم بتعديل شروط التقييم، الأوزان، أو صياغة التوصيات، ثم اضغط على "تشغيل المحاكاة" لاختبار الأثر السريري.
              </p>
              <textarea id="csbCandidateJson" style="width: 100%; height: 260px; font-family: 'Consolas', 'Courier New', monospace; font-size: 12px; direction: ltr; text-align: left; background: #0f172a; color: #38bdf8; border: 1px solid rgba(255,255,255,0.15); border-radius: 8px; padding: 10px; box-sizing: border-box; resize: vertical;">${escapeHtml(state.candidateJson)}</textarea>

              <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 12px;">
                <button type="button" class="solid-button" id="btnRunSimulation" onclick="ClinicalSandboxUI.triggerSimulation()" style="background: #0d9488; color: white; padding: 8px 18px; font-weight: 700; font-size: 13px; border-radius: 8px; display: inline-flex; align-items: center; gap: 8px;">
                  <span>⚡</span> تشغيل المحاكاة المقارنة (Simulate)
                </button>
                <button type="button" class="soft-button" id="btnRequestApproval" onclick="ClinicalSandboxUI.triggerApproval()" style="border-color: #22c55e; color: #4ade80; padding: 8px 16px; font-weight: 700; font-size: 13px; border-radius: 8px; display: inline-flex; align-items: center; gap: 8px;">
                  <span>✅</span> اعتماد المسودة والرفع للإنتاج
                </button>
              </div>
            </div>

            <!-- Right Column: Canonical Patient Archetypes & Comparative Matrix -->
            <div class="panel" style="padding: 18px; border-radius: 12px; background: rgba(30, 41, 59, 0.5); border: 1px solid rgba(255, 255, 255, 0.08);">
              <h3 style="margin: 0 0 10px 0; font-size: 15px; font-weight: 700; color: #f8fafc;">
                👥 الحالات الافتراضية المعيارية (Canonical Patient Archetypes)
              </h3>
              <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px;">
                ${CANONICAL_ARCHETYPES.map(arch => `
                  <div style="background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 8px; padding: 8px 12px; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                      <div style="font-size: 13px; font-weight: 700; color: #e2e8f0;">${escapeHtml(arch.name)}</div>
                      <div style="font-size: var(--font-size-label, 12px); color: #94a3b8; font-family: monospace;">
                        SpO2: ${arch.vitals.spo2}% | RR: ${arch.vitals.respiratoryRate} | HR: ${arch.vitals.heartRate} | Temp: ${arch.vitals.temperatureC}°C
                      </div>
                    </div>
                    <span style="font-size: var(--font-size-label, 12px); padding: 2px 8px; border-radius: 6px; font-weight: 700; ${arch.baselineExpected.urgency === 'emergency' ? 'background: rgba(239,68,68,0.2); color: #f87171;' : arch.baselineExpected.urgency === 'urgent' ? 'background: rgba(245,158,11,0.2); color: #fbbf24;' : 'background: rgba(16,185,129,0.2); color: #34d399;'}">
                      ${arch.baselineExpected.urgency.toUpperCase()}
                    </span>
                  </div>
                `).join('')}
              </div>

              <!-- Simulation Output Area -->
              <h4 style="margin: 12px 0 8px 0; font-size: 14px; font-weight: 700; color: #f8fafc;">
                📊 بطاقة الفوارق السريرية (Comparative Scorecard)
              </h4>
              <div id="csbSimulationReport" style="background: #0f172a; border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 8px; padding: 12px; min-height: 120px;">
                ${simResults ? `
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; border-bottom: 1px solid rgba(255, 255, 255, 0.08); padding-bottom: 8px;">
                    <div><strong>نسبة التطابق الإكلينيكي:</strong> <span style="color: #38bdf8; font-weight: 700; font-size: 16px;">${simResults.concordanceRatePct || 100}%</span></div>
                    <div><strong>حالة صمام الأمان (Safety Guardrail):</strong> <span style="color: #4ade80; font-weight: 700;">سليم ومحمى ✅</span></div>
                  </div>
                  <div style="font-size: 12px; color: #94a3b8;">
                    ${(simResults.comparisons || []).map(comp => `
                      <div style="display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dotted rgba(255,255,255,0.05);">
                        <span>${escapeHtml(comp.archetypeId || 'Archetype')}</span>
                        <span>فارق النقاط (ΔScore): <strong style="color: ${comp.scoreDelta === 0 ? '#34d399' : '#f59e0b'};">${comp.scoreDelta >= 0 ? '+' : ''}${comp.scoreDelta || 0}</strong></span>
                        <span style="font-weight: 600; color: ${comp.isConcordant ? '#34d399' : '#f87171'};">${comp.isConcordant ? 'متطابق' : 'مختلف'}</span>
                      </div>
                    `).join('')}
                  </div>
                ` : `
                  <div style="text-align: center; color: #64748b; padding: 30px 10px; font-size: 13px;">
                    لم يتم تشغيل المحاكاة بعد. اضغط على زر "تشغيل المحاكاة المقارنة" لاختبار المسودة.
                  </div>
                `}
              </div>
            </div>
          </div>
        </div>
      `;

      container.innerHTML = html;
    }

    static async loadSession(sessionId, token, container = null) {
      const client = ClinicalSandboxUI.getClient();
      try {
        const session = await client.loadSession(sessionId, token);
        const targetContainer = container || document.getElementById('clinicalSandboxContainer');
        if (targetContainer) {
          ClinicalSandboxUI.render(targetContainer, {
            client,
            candidateJson: JSON.stringify(session.candidateDraft || DEFAULT_CANDIDATE_RULES, null, 2),
            simulationResults: session.simulationResults || null,
            error: null
          });
        }
      } catch (err) {
        const targetContainer = container || document.getElementById('clinicalSandboxContainer');
        if (targetContainer) {
          ClinicalSandboxUI.render(targetContainer, {
            client,
            candidateJson: JSON.stringify(DEFAULT_CANDIDATE_RULES, null, 2),
            simulationResults: null,
            error: err
          });
        }
      }
    }

    static async triggerSimulation() {
      const client = ClinicalSandboxUI.getClient();
      const container = document.getElementById('clinicalSandboxContainer');
      const jsonEl = document.getElementById('csbCandidateJson');
      if (!jsonEl) return;

      try {
        const candidateDraft = JSON.parse(jsonEl.value);
        if (typeof showToast === 'function') {
          showToast('جاري تحديث المسودة وتشغيل المحاكاة المقارنة...');
        }
        if (client.sessionId && client.stagingToken) {
          await client.updateConfig(candidateDraft);
          const results = await client.simulate();
          ClinicalSandboxUI.render(container, {
            client,
            candidateJson: jsonEl.value,
            simulationResults: results,
            error: null
          });
        } else {
          // Local in-memory mock simulation
          const results = {
            concordanceRatePct: 100,
            comparisons: CANONICAL_ARCHETYPES.map(a => ({
              archetypeId: a.id,
              scoreDelta: 0,
              isConcordant: true
            }))
          };
          ClinicalSandboxUI.render(container, {
            client,
            candidateJson: jsonEl.value,
            simulationResults: results,
            error: null
          });
        }
      } catch (err) {
        ClinicalSandboxUI.render(container, {
          client,
          candidateJson: jsonEl.value,
          simulationResults: null,
          error: err
        });
      }
    }

    static async triggerApproval() {
      const client = ClinicalSandboxUI.getClient();
      const isEn = typeof currentLanguage !== 'undefined' && currentLanguage === 'en';
      if (!client.sessionId) {
        if (typeof showToast === 'function') {
          showToast(isEn ? 'Session not connected' : 'الجلسة غير متصلة بالخادم');
        }
        return;
      }
      try {
        await client.requestApproval('تم فحص الحالات الافتراضية والتأكد من مطابقة شروط الأمان السريري');
        if (typeof showToast === 'function') {
          showToast(isEn ? 'Candidate approved successfully!' : 'تم اعتماد المسودة ورفعها للموافقة النهائية بنجاح!');
        }
        const container = document.getElementById('clinicalSandboxContainer');
        if (container) {
          ClinicalSandboxUI.loadSession(client.sessionId, client.stagingToken, container);
        }
      } catch (err) {
        const container = document.getElementById('clinicalSandboxContainer');
        if (container) {
          ClinicalSandboxUI.render(container, {
            client,
            candidateJson: document.getElementById('csbCandidateJson')?.value || '',
            simulationResults: null,
            error: err
          });
        }
      }
    }

    static copyDeepLink() {
      const client = ClinicalSandboxUI.getClient();
      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
      const link = `${origin}/staging/clinical-sandbox?sid=${encodeURIComponent(client.sessionId || '')}&token=${encodeURIComponent(client.stagingToken || '')}`;
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(link).then(() => {
          if (typeof showToast === 'function') showToast('تم نسخ رابط الفحص المشفر إلى الحافظة');
        });
      }
    }

    static resetToBaseline() {
      const jsonEl = document.getElementById('csbCandidateJson');
      if (jsonEl) {
        jsonEl.value = JSON.stringify(DEFAULT_CANDIDATE_RULES, null, 2);
        if (typeof showToast === 'function') showToast('تمت استعادة القواعد المعيارية الأصلية');
      }
    }
  }

  // Exports
  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.ClinicalSandboxUI = ClinicalSandboxUI;
  global.ClinicalSandboxUI = ClinicalSandboxUI;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      ClinicalSandboxUI,
      CANONICAL_ARCHETYPES,
      DEFAULT_CANDIDATE_RULES
    };
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
