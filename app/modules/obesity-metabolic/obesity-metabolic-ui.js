/**
 * Health Vibe AI - Obesity & Metabolic Health Pure Clinical UI Helpers & SVG Charts
 * File: app/modules/obesity-metabolic/obesity-metabolic-ui.js
 *
 * Pure browser + Node-testable helpers for:
 * - Instant live BMI, WHO classification, NICE NG246 WHtR, IDF MENA MetS preview & STOP-BANG score
 * - Calibrated ML Risk Profile SVG bar chart renderer
 * - 6-feature Explainable AI (XAI) & What-If counterfactual card HTML renderers
 */

(function (global) {
  'use strict';

  function _escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function computeLivePreview(data = {}) {
    const weight = Number(data.weight_kg);
    const height = Number(data.height_cm);
    const waist = Number(data.waist_cm);
    const neck = Number(data.neck_cm);
    const age = Number(data.age || 35);
    const gender = String(data.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';

    let bmi = null;
    let bmiCategory = null;
    let bmiLabelAr = 'أدخل الوزن والطول';

    if (weight > 0 && height > 0) {
      bmi = Math.round((weight / ((height / 100) ** 2)) * 10) / 10;
      if (age < 18) {
        bmiCategory = 'PEDIATRIC_PERCENTILE_REQUIRED';
        bmiLabelAr = 'منحنى نمو الأطفال (<18 سنة)';
      } else if (bmi < 18.5) {
        bmiCategory = 'UNDERWEIGHT';
        bmiLabelAr = 'نقص الوزن';
      } else if (bmi < 25) {
        bmiCategory = 'NORMAL';
        bmiLabelAr = 'وزن طبيعي صحي';
      } else if (bmi < 30) {
        bmiCategory = 'OVERWEIGHT';
        bmiLabelAr = 'زيادة في الوزن';
      } else if (bmi < 35) {
        bmiCategory = 'OBESITY_CLASS_1';
        bmiLabelAr = 'سمنة درجة 1';
      } else if (bmi < 40) {
        bmiCategory = 'OBESITY_CLASS_2';
        bmiLabelAr = 'سمنة درجة 2';
      } else {
        bmiCategory = 'OBESITY_CLASS_3';
        bmiLabelAr = 'سمنة مفرطة (درجة 3)';
      }
    }

    let whtr = null;
    let whtrTier = null;
    let whtrLabelAr = 'أدخل محيط الخصر والطول';
    if (waist > 0 && height > 0) {
      whtr = Math.round((waist / height) * 100) / 100;
      if (whtr < 0.40) {
        whtrTier = 'UNDERWEIGHT_CAUTION';
        whtrLabelAr = 'أقل من الصحي (<0.40)';
      } else if (whtr < 0.50) {
        whtrTier = 'HEALTHY_CENTRAL_ADIPOSITY';
        whtrLabelAr = 'توزيع دهون مركزي صحي';
      } else if (whtr < 0.60) {
        whtrTier = 'INCREASED_CENTRAL_ADIPOSITY';
        whtrLabelAr = 'زيادة دهون حشوية (خطر متوسط)';
      } else {
        whtrTier = 'HIGH_CARDIOMETABOLIC_RISK';
        whtrLabelAr = 'خطر قلبي وأيضي مرتفع جداً';
      }
    }

    // Live IDF MENA MetS criteria count
    const waistCutoff = gender === 'male' ? 94 : 80;
    const hdlCutoff = gender === 'male' ? 40 : 50;
    const sbp = Number(data.systolic || 0);
    const dbp = Number(data.diastolic || 0);
    const fbg = Number(data.fasting_glucose || 0);
    const hba1c = Number(data.hba1c || 0);
    const tg = Number(data.triglycerides || 0);
    const hdl = Number(data.hdl_c || 0);

    let metsCount = 0;
    if ((waist >= waistCutoff) || (whtr !== null && whtr >= 0.50)) metsCount++;
    if (tg >= 150 || data.on_lipid_treatment) metsCount++;
    if ((hdl > 0 && hdl < hdlCutoff)) metsCount++;
    if (sbp >= 130 || dbp >= 85 || data.on_bp_treatment || data.high_blood_pressure) metsCount++;
    if (fbg >= 100 || hba1c >= 5.7 || data.has_diabetes) metsCount++;

    // Live STOP-BANG preview
    const neckCutoff = gender === 'male' ? 43 : 41;
    const S = data.snoring_loudly ? 1 : 0;
    const T = data.daytime_tiredness ? 1 : 0;
    const O = data.observed_apnea ? 1 : 0;
    const P = (data.high_blood_pressure || data.on_bp_treatment || sbp >= 140 || dbp >= 90) ? 1 : 0;
    const B = (bmi !== null && bmi > 35) ? 1 : 0;
    const A = age > 50 ? 1 : 0;
    const N = (neck > 0 && neck > neckCutoff) ? 1 : 0;
    const G = gender === 'male' ? 1 : 0;

    const stopScore = S + T + O + P;
    const stopBangTotal = stopScore + B + A + N + G;
    const twoStepHigh = stopScore >= 2 && (G === 1 || B === 1 || N === 1);
    const osaTier = (stopBangTotal >= 5 || twoStepHigh)
      ? 'HIGH_RISK'
      : (stopBangTotal >= 3 ? 'INTERMEDIATE_RISK' : 'LOW_RISK');

    return {
      bmi,
      bmiCategory,
      bmiLabelAr,
      whtr,
      whtrTier,
      whtrLabelAr,
      metsCount,
      hasMetabolicSyndrome: metsCount >= 3,
      stopBangTotal,
      osaTier
    };
  }

  function renderMetabolicRiskSvg(calibratedProbs = {}) {
    const bars = [
      {
        label: 'متلازمة الأيض (MetS)',
        pct: Math.round((calibratedProbs.metabolic_syndrome_probability || 0) * 100),
        color: '#059669'
      },
      {
        label: 'انقطاع النفس النومي (OSA)',
        pct: Math.round((calibratedProbs.moderate_to_severe_osa_probability || 0) * 100),
        color: '#4f46e5'
      },
      {
        label: 'تطور المضاعفات (5 سنوات)',
        pct: Math.round((calibratedProbs.five_year_cardiometabolic_progression_probability || 0) * 100),
        color: '#d97706'
      },
      {
        label: 'الخطر الأيضي المجمع',
        pct: Math.round((calibratedProbs.overall_calibrated_risk_probability || 0) * 100),
        color: '#dc2626'
      }
    ];

    const width = 440;
    const height = 188;
    const barMaxW = 240;

    const rows = bars.map((b, idx) => {
      const y = 20 + idx * 42;
      const fillW = Math.max(6, Math.round((Math.min(100, Math.max(0, b.pct)) / 100) * barMaxW));
      return `
        <g>
          <text x="430" y="${y + 15}" text-anchor="end" font-size="12" font-weight="700" fill="#1e293b">${_escapeHtml(b.label)}</text>
          <rect x="46" y="${y + 2}" width="${barMaxW}" height="18" rx="9" fill="#e2e8f0"></rect>
          <rect x="${46 + (barMaxW - fillW)}" y="${y + 2}" width="${fillW}" height="18" rx="9" fill="${b.color}"></rect>
          <text x="38" y="${y + 15}" text-anchor="end" font-size="12" font-weight="800" fill="${b.color}">${b.pct}%</text>
        </g>
      `;
    }).join('');

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="المخطط المعاير لمخاطر السمنة ومتلازمة الأيض وانقطاع النفس النومي" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
  }

  function renderXaiAttributionsHtml(attributions = []) {
    if (!attributions.length) {
      return '<p style="font-size:12.5px;color:#64748b;">لا توجد بيانات تفسيرية بعد.</p>';
    }
    return attributions.map((item) => {
      const pct = Math.round((item.importance_weight || 0) * 100);
      return `
        <div class="hv-obm-xai-row">
          <div class="hv-obm-xai-header">
            <span>${_escapeHtml(item.label_ar || item.feature)}</span>
            <span>${pct}%</span>
          </div>
          <div class="hv-obm-xai-track">
            <div class="hv-obm-xai-fill" style="width:${Math.min(100, Math.max(4, pct))}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCounterfactualsHtml(counterfactuals = []) {
    if (!counterfactuals.length) {
      return '<p style="font-size:12.5px;color:#64748b;">لا توجد محاكاة متاحة حالياً.</p>';
    }
    return counterfactuals.map((cf) => {
      const dropPct = Math.round((cf.absolute_risk_reduction || 0) * 100);
      const projPct = Math.round((cf.projected_overall_risk || 0) * 100);
      const bmiHint = cf.projected_bmi ? ` (BMI متوقع: ${cf.projected_bmi})` : '';
      return `
        <div class="hv-obm-cf-card">
          <div>
            <div style="font-size:13px;font-weight:800;color:#065f46;">${_escapeHtml(cf.label_ar)}${_escapeHtml(bmiHint)}</div>
            <div style="font-size:var(--font-size-label, 12px);color:#475569;">الخطر المتوقع بعد التدخل: <strong>${projPct}%</strong></div>
          </div>
          <span style="background:#059669;color:#ffffff;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:800;">
            ${dropPct > 0 ? `خفض -${dropPct}%` : 'بروتوكول سلامة'}
          </span>
        </div>
      `;
    }).join('');
  }

  function renderMetsCriteriaHtml(criteriaList = []) {
    if (!criteriaList.length) return '';
    return criteriaList.map((c) => {
      const badge = c.met
        ? '<span style="background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:999px;font-size:var(--font-size-label, 12px);font-weight:800;">متحقق</span>'
        : '<span style="background:#dcfce7;color:#166534;padding:2px 8px;border-radius:999px;font-size:var(--font-size-label, 12px);font-weight:800;">طبيعي</span>';
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-bottom:1px solid #e2e8f0;font-size:12.5px;">
          <div>
            <strong style="color:#0f172a;">${_escapeHtml(c.name_ar)}</strong>
            <div style="font-size:var(--font-size-label, 12px);color:#64748b;">${_escapeHtml(c.value)} (${_escapeHtml(c.threshold)})</div>
          </div>
          ${badge}
        </div>
      `;
    }).join('');
  }

  const ObesityMetabolicUI = {
    computeLivePreview,
    renderMetabolicRiskSvg,
    renderXaiAttributionsHtml,
    renderCounterfactualsHtml,
    renderMetsCriteriaHtml
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ObesityMetabolicUI };
  }
  if (global) {
    global.ObesityMetabolicUI = ObesityMetabolicUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
