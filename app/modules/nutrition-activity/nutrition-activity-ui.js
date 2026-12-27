/**
 * Health Vibe AI - Clinical Nutrition (MNT) & Physical Activity Pure UI Helpers & SVG Charts
 * File: app/modules/nutrition-activity/nutrition-activity-ui.js
 */

(function (global) {
  'use strict';

  const ACTIVITY_FACTORS = {
    sedentary: 1.2,
    lightly_active: 1.375,
    moderately_active: 1.55,
    very_active: 1.725
  };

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
    const age = Number(data.age || 40);
    const gender = String(data.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
    const actFactor = ACTIVITY_FACTORS[data.activity_level] || 1.2;

    let bmr = null;
    let tdee = null;
    let targetKcal = null;
    let targetProteinG = null;
    let bmi = null;

    if (weight > 0 && height > 0) {
      bmi = Math.round((weight / ((height / 100) ** 2)) * 10) / 10;
      const mifflin = Math.round(10 * weight + 6.25 * height - 5 * age + (gender === 'male' ? 5 : -161));
      bmr = data.indirect_calorimetry_rmr ? Math.round(Number(data.indirect_calorimetry_rmr)) : mifflin;
      tdee = Math.round(bmr * actFactor);

      const minSafe = gender === 'male' ? 1500 : 1200;
      if (data.is_pregnant) {
        const tri = String(data.pregnancy_trimester || '2');
        targetKcal = tdee + (tri === '3' ? 450 : (tri === '2' ? 340 : 0));
      } else if (age < 18) {
        targetKcal = tdee;
      } else if (bmi >= 30) {
        targetKcal = Math.max(minSafe, tdee - 500);
      } else if (bmi >= 25) {
        targetKcal = Math.max(minSafe, tdee - 350);
      } else {
        targetKcal = tdee;
      }

      const inchesOver5ft = Math.max(0, (height / 2.54) - 60);
      const ibw = (gender === 'male' ? 50 : 45.5) + 2.3 * inchesOver5ft;
      const refW = bmi >= 30 ? (ibw + 0.25 * (weight - ibw)) : weight;
      const pRate = data.has_ckd_or_renal_disease && !data.on_glp1_or_bariatric_history
        ? 0.8
        : (data.on_glp1_or_bariatric_history ? 1.35 : (data.is_pregnant ? 1.1 : 1.0));
      targetProteinG = Math.round(Math.max(50, refW * pRate));
    }

    const sodiumCap = (data.has_hypertension || data.has_ckd_or_renal_disease) ? 2000 : 2300;
    const sodiumExcess = data.sodium_mg !== undefined && Number(data.sodium_mg) >= sodiumCap;

    const aerobic = Number(data.weekly_aerobic_minutes || 0);
    const resistance = Number(data.weekly_resistance_days || 0);
    const meetsWho = aerobic >= 150 && resistance >= 2;
    const clearanceStatus = data.cardiac_exertional_red_flags
      ? 'MEDICAL_CLEARANCE_REQUIRED'
      : ((data.is_pregnant || data.joint_or_mobility_limitations || (bmi !== null && bmi >= 35))
        ? 'CLEARED_LOW_IMPACT_ADAPTED'
        : 'CLEARED_STANDARD');

    let recommendedProtocol = 'MEDITERRANEAN_BALANCED';
    if (data.daily_calories_kcal !== undefined && Number(data.daily_calories_kcal) < 800) {
      recommendedProtocol = 'URGENT_REFEEDING_PROTOCOL';
    } else if (data.is_pregnant) {
      recommendedProtocol = 'PREGNANCY_IOM_MNT';
    } else if (age < 18) {
      recommendedProtocol = 'PEDIATRIC_GROWTH_MNT';
    } else if (data.has_ckd_or_renal_disease) {
      recommendedProtocol = 'RENAL_CKD_RESTRICTED';
    } else if (data.on_glp1_or_bariatric_history) {
      recommendedProtocol = 'BARIATRIC_GLP1_HIGH_PROTEIN';
    } else if (data.has_hypertension) {
      recommendedProtocol = 'DASH_HYPERTENSION';
    } else if (data.has_diabetes_or_prediabetes) {
      recommendedProtocol = 'LOW_GI_METABOLIC_DIABETIC';
    }

    return {
      bmi,
      bmr,
      tdee,
      targetKcal,
      targetProteinG,
      sodiumCap,
      sodiumExcess,
      aerobic,
      resistance,
      meetsWho,
      clearanceStatus,
      recommendedProtocol
    };
  }

  function renderMacrosSvg(macros = {}) {
    const pKcal = (macros.protein_g || 0) * 4;
    const cKcal = (macros.carbs_g || 0) * 4;
    const fKcal = (macros.fat_g || 0) * 9;
    const total = Math.max(1, pKcal + cKcal + fKcal);

    const bars = [
      { label: `البروتين (${macros.protein_g || 0} جم)`, pct: Math.round((pKcal / total) * 100), color: '#0d9488' },
      { label: `الكربوهيدرات (${macros.carbs_g || 0} جم)`, pct: Math.round((cKcal / total) * 100), color: '#4f46e5' },
      { label: `الدهون الصحية (${macros.fat_g || 0} جم)`, pct: Math.round((fKcal / total) * 100), color: '#d97706' }
    ];

    const width = 430;
    const height = 148;
    const barMaxW = 225;

    const rows = bars.map((b, idx) => {
      const y = 18 + idx * 42;
      const fillW = Math.max(8, Math.round((Math.min(100, Math.max(0, b.pct)) / 100) * barMaxW));
      return `
        <g>
          <text x="420" y="${y + 15}" text-anchor="end" font-size="12" font-weight="700" fill="#1e293b">${_escapeHtml(b.label)}</text>
          <rect x="46" y="${y + 2}" width="${barMaxW}" height="18" rx="9" fill="#e2e8f0"></rect>
          <rect x="${46 + (barMaxW - fillW)}" y="${y + 2}" width="${fillW}" height="18" rx="9" fill="${b.color}"></rect>
          <text x="38" y="${y + 15}" text-anchor="end" font-size="12" font-weight="800" fill="${b.color}">${b.pct}%</text>
        </g>
      `;
    }).join('');

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="توزيع المغذيات الكبرى المستهدفة" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
  }

  function renderXaiHtml(attributions = []) {
    return attributions.map((item) => {
      const pct = Math.round((item.importance_weight || 0) * 100);
      return `
        <div class="hv-mnt-xai-row">
          <div class="hv-mnt-xai-header">
            <span>${_escapeHtml(item.label_ar || item.feature)}</span>
            <span>${pct}%</span>
          </div>
          <div class="hv-mnt-xai-track">
            <div class="hv-mnt-xai-fill" style="width:${Math.min(100, Math.max(4, pct))}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCounterfactualsHtml(counterfactuals = []) {
    return counterfactuals.map((cf) => {
      const dropPct = Math.round((cf.absolute_risk_reduction || 0) * 100);
      const projPct = Math.round((cf.projected_risk_probability || 0) * 100);
      return `
        <div class="hv-mnt-cf-card">
          <div>
            <div style="font-size:13px;font-weight:800;color:#115e59;">${_escapeHtml(cf.label_ar || cf.intervention)}</div>
            <div style="font-size:var(--font-size-label, 12px);color:#475569;">احتمال الخطر الغذائي بعد الالتزام: <strong>${projPct}%</strong></div>
          </div>
          <span style="background:#0d9488;color:#ffffff;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:800;">
            ${dropPct > 0 ? `خفض -${dropPct}%` : 'بروتوكول سلامة'}
          </span>
        </div>
      `;
    }).join('');
  }

  const NutritionActivityUI = {
    computeLivePreview,
    renderMacrosSvg,
    renderXaiHtml,
    renderCounterfactualsHtml
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NutritionActivityUI };
  }
  if (global) {
    global.NutritionActivityUI = NutritionActivityUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
