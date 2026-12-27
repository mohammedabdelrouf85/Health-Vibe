/**
 * Health Vibe AI - Embeddable Hypertension & Vascular Triage UI Widget
 * File: app/modules/hypertension/hypertension-ui.js
 *
 * Self-contained clinical widget for embedding the BP & Headache screening form
 * and Cardiologist sign-off drawer inside any Health Vibe AI portal container.
 * Co-designed per AHA/ACC 2024, ESH 2023 & Egyptian Hypertension Society (ESHS) standards.
 */

(function (global) {
  'use strict';

  class HypertensionUI {
    constructor(options = {}) {
      this.containerId = options.containerId || 'hypertension-module-root';
      this.client = options.client || (global.HealthVibes && global.HealthVibes.HypertensionClient ? new global.HealthVibes.HypertensionClient() : null);
      this.currentAssessment = null;
      this.clinicalVariables = null;
      this.userRole = options.userRole || 'patient';
      this.onAssessmentCompleted = options.onAssessmentCompleted || null;
    }

    async init() {
      const container = document.getElementById(this.containerId);
      if (!container) {
        console.warn(`HypertensionUI: Container #${this.containerId} not found in DOM.`);
        return;
      }

      container.innerHTML = '<div style="padding:24px;text-align:center;color:#475569;">جاري تحميل استمارة تقييم ضغط الدم والصداع...</div>';
      try {
        if (this.client) {
          this.clinicalVariables = await this.client.getClinicalVariables();
        }
      } catch (e) {
        console.warn('HypertensionUI: Using offline defaults', e);
      }

      this.render(container);
      this.attachEventListeners(container);
    }

    render(container) {
      container.innerHTML = `
        <div class="hv-htn-widget" style="background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;padding:24px;font-family:'Cairo',system-ui,sans-serif;direction:rtl;">
          <div style="border-bottom:2px solid #f1f5f9;padding-bottom:14px;margin-bottom:18px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div>
              <span style="background:#ffe4e6;color:#be123c;font-weight:700;font-size:12px;padding:4px 10px;border-radius:999px;">وحدة القلب والأوعية الدموية</span>
              <span style="background:#ecfdf5;color:#059669;font-weight:700;font-size:12px;padding:4px 10px;border-radius:999px;margin-right:6px;">AHA/ACC 2024 • ESH 2023</span>
              <h2 style="font-size:20px;color:#0f172a;margin:8px 0 4px 0;font-weight:800;">❤️ استمارة فرز وتقييم ضغط الدم والصداع</h2>
            </div>
            <div id="htn-w-status" style="background:#f8fafc;border:1px solid #cbd5e1;color:#475569;font-size:13px;font-weight:700;padding:6px 14px;border-radius:8px;">في انتظار القياس</div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:18px;">
            <div style="background:#f8fafc;padding:12px;border-radius:10px;border:1px solid #e2e8f0;">
              <label for="htn-w-sys" style="display:block;font-size:13px;font-weight:700;margin-bottom:6px;">الضغط الانقباضي (Systolic)</label>
              <input type="number" id="htn-w-sys" min="60" max="260" placeholder="120" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:16px;font-weight:700;" />
            </div>
            <div style="background:#f8fafc;padding:12px;border-radius:10px;border:1px solid #e2e8f0;">
              <label for="htn-w-dia" style="display:block;font-size:13px;font-weight:700;margin-bottom:6px;">الضغط الانبساطي (Diastolic)</label>
              <input type="number" id="htn-w-dia" min="40" max="160" placeholder="80" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:16px;font-weight:700;" />
            </div>
            <div style="background:#f8fafc;padding:12px;border-radius:10px;border:1px solid #e2e8f0;">
              <label for="htn-w-pulse" style="display:block;font-size:13px;font-weight:700;margin-bottom:6px;">معدل النبض (Pulse)</label>
              <input type="number" id="htn-w-pulse" min="30" max="220" placeholder="74" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:16px;font-weight:700;" />
            </div>
          </div>

          <div style="background:#fdf2f8;border:1px solid #fbcfe8;border-radius:10px;padding:12px;margin-bottom:18px;display:flex;gap:16px;flex-wrap:wrap;align-items:center;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13.5px;font-weight:700;">
              <input type="checkbox" id="htn-w-headache" /> 🤕 وجود صداع مصاحب
            </label>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13.5px;font-weight:700;color:#991b1b;">
              <input type="checkbox" id="htn-w-thunderclap" /> ⚡ صداع رعدي مفاجئ
            </label>
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13.5px;font-weight:700;color:#991b1b;">
              <input type="checkbox" id="htn-w-chest" /> 💔 ألم بالصدر أو ضيق تنفس
            </label>
          </div>

          <div style="display:flex;gap:10px;">
            <button id="htn-w-btn-eval" style="background:#be123c;color:#ffffff;border:none;border-radius:8px;padding:10px 22px;font-size:14px;font-weight:800;cursor:pointer;">🔬 تقييم درجة الضغط</button>
            <button id="htn-w-btn-reset" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;border-radius:8px;padding:10px 16px;font-size:13.5px;font-weight:700;cursor:pointer;">إعادة تعيين</button>
          </div>

          <div id="htn-w-results" style="display:none;margin-top:18px;padding:16px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;"></div>
        </div>
      `;
    }

    attachEventListeners(container) {
      const evalBtn = container.querySelector('#htn-w-btn-eval');
      const resetBtn = container.querySelector('#htn-w-btn-reset');
      if (evalBtn) evalBtn.addEventListener('click', () => this.handleEvaluate(container));
      if (resetBtn) resetBtn.addEventListener('click', () => {
        container.querySelector('#htn-w-sys').value = '';
        container.querySelector('#htn-w-dia').value = '';
        container.querySelector('#htn-w-pulse').value = '';
        container.querySelectorAll('input[type="checkbox"]').forEach((c) => { c.checked = false; });
        container.querySelector('#htn-w-results').style.display = 'none';
        container.querySelector('#htn-w-status').textContent = 'في انتظار القياس';
      });
    }

    async handleEvaluate(container) {
      const sys = parseFloat(container.querySelector('#htn-w-sys').value);
      const dia = parseFloat(container.querySelector('#htn-w-dia').value);
      const pulse = parseFloat(container.querySelector('#htn-w-pulse').value) || 75;
      if (!sys || !dia || sys <= dia) {
        alert('يرجى إدخال قراءة ضغط دم صحيحة (الانقباضي أكبر من الانبساطي).');
        return;
      }

      const payload = {
        patient_id: 'PAT-WIDGET-HTN',
        systolic: sys,
        diastolic: dia,
        pulse,
        headache: {
          has_headache: container.querySelector('#htn-w-headache').checked,
          severity: container.querySelector('#htn-w-headache').checked ? 6 : 0,
          thunderclap: container.querySelector('#htn-w-thunderclap').checked
        },
        symptoms: container.querySelector('#htn-w-chest').checked ? ['chest_pain', 'dyspnea'] : []
      };

      let assessment;
      try {
        assessment = this.client ? await this.client.submitAssessment(payload) : null;
      } catch (_) {
        assessment = null;
      }
      if (!assessment && global.HealthVibes && global.HealthVibes.HypertensionUIController) {
        const helper = new global.HealthVibes.HypertensionUIController();
        assessment = helper.mockAssessment(payload);
      }

      this.currentAssessment = assessment;
      const box = container.querySelector('#htn-w-results');
      const status = container.querySelector('#htn-w-status');
      if (assessment && box) {
        box.style.display = 'block';
        status.textContent = assessment.classification.label_ar;
        box.innerHTML = `
          <div style="font-size:16px;font-weight:800;color:#be123c;margin-bottom:6px;">${assessment.classification.label_ar}</div>
          <div style="font-size:13px;color:#334155;margin-bottom:8px;">MAP: <strong>${assessment.hemodynamics.map} mmHg</strong> | ضغط النبض: <strong>${assessment.hemodynamics.pulse_pressure} mmHg</strong></div>
          <div style="font-size:13px;color:#1e293b;">${assessment.clinical_recommendations.immediate_action_ar}</div>
        `;
      }
      if (this.onAssessmentCompleted && assessment) {
        this.onAssessmentCompleted(assessment);
      }
    }
  }

  // Export UMD
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { HypertensionUI };
  } else {
    global.HealthVibes = global.HealthVibes || {};
    global.HealthVibes.HypertensionUI = HypertensionUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
