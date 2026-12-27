/**
 * Health Vibe AI - Lipid & Dyslipidemia Pure Clinical UI Helpers & SVG Charts
 * File: app/modules/lipid-dyslipidemia/lipid-dyslipidemia-ui.js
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
    const tc = Number(data.total_cholesterol);
    const hdl = Number(data.hdl_c);
    const tg = Number(data.triglycerides);
    const ldlRaw = data.ldl_c !== undefined && data.ldl_c !== '' ? Number(data.ldl_c) : null;
    const age = Number(data.age || 45);
    const gender = String(data.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
    const sbp = Number(data.systolic || 122);

    let ldl = ldlRaw;
    let ldlSource = 'مقاس مباشرة';
    if (ldl === null && tc > 0 && hdl > 0 && tg > 0) {
      if (tg < 400) {
        ldl = Math.max(20, Math.round(tc - hdl - tg / 5));
        ldlSource = 'محسوب (Friedewald)';
      } else {
        ldlSource = 'مطلوب Direct LDL (TG>=400)';
      }
    }

    const nonHdl = tc > 0 && hdl > 0 ? Math.max(0, Math.round(tc - hdl)) : null;
    const remnant = nonHdl !== null && ldl !== null ? Math.max(0, Math.round(nonHdl - ldl)) : (tg > 0 ? Math.round(tg / 5) : null);
    const tcHdl = tc > 0 && hdl > 0 ? Math.round((tc / hdl) * 100) / 100 : null;
    const tgHdl = tg > 0 && hdl > 0 ? Math.round((tg / hdl) * 100) / 100 : null;
    const aip = tg > 0 && hdl > 0 ? Math.round(Math.log10(Math.max(0.05, (tg / 88.57) / Math.max(0.1, hdl / 38.67))) * 1000) / 1000 : null;

    // Live DLCN FH Points
    let dlcn = 0;
    if (ldl !== null) {
      if (ldl >= 330) dlcn += 8;
      else if (ldl >= 250) dlcn += 5;
      else if (ldl >= 190) dlcn += 3;
      else if (ldl >= 155) dlcn += 1;
    }
    if (data.tendon_xanthomas) dlcn += 6;
    if (data.premature_corneal_arcus_under_45) dlcn += 4;
    if (data.family_history_premature_cad) dlcn += 1;
    if (data.family_history_high_ldl) dlcn += 1;

    // Live 10-Yr ASCVD preview
    let risk = 1.2;
    if (age > 35) risk += (age - 35) * 0.44;
    if (age >= 60) risk += (age - 60) * 0.38;
    if (gender === 'male') risk += 2.8;
    if (ldl !== null && ldl >= 190) risk += 9.5;
    else if (ldl !== null && ldl >= 160) risk += 4.8;
    else if (ldl !== null && ldl >= 130) risk += 2.4;
    if (hdl > 0 && hdl < (gender === 'male' ? 40 : 50)) risk += 2.8;
    if (sbp >= 140) risk += 4.5;
    else if (sbp >= 130) risk += 2.2;
    if (data.smoking_status === 'current' || data.shisha_waterpipe_use) risk += 7.2;
    if (data.has_diabetes) risk += 7.5;
    if (data.established_ascvd) risk = Math.max(risk, 32.0);
    risk = Math.round(Math.max(0.5, Math.min(65.0, risk)) * 10) / 10;

    let ascvdCategory = 'LOW_RISK';
    if (data.established_ascvd || risk >= 20.0 || (ldl !== null && ldl >= 190) || (data.cac_score !== undefined && Number(data.cac_score) >= 100)) {
      ascvdCategory = 'HIGH_RISK';
    } else if (risk >= 7.5) {
      ascvdCategory = 'INTERMEDIATE_RISK';
    } else if (risk >= 5.0) {
      ascvdCategory = 'BORDERLINE_RISK';
    }

    const ldlTarget = data.established_ascvd ? 55 : (ascvdCategory === 'HIGH_RISK' || data.has_diabetes ? 70 : (ascvdCategory === 'LOW_RISK' ? 116 : 100));

    return {
      ldl,
      ldlSource,
      nonHdl,
      remnant,
      tcHdl,
      tgHdl,
      aip,
      dlcnPoints: dlcn,
      ascvdRiskPct: risk,
      ascvdCategory,
      ldlTarget
    };
  }

  function renderLipidPanelSvg(lipidPanel = {}, ldlTarget = 100) {
    const items = [
      { label: `الكوليسترول الكلي (${lipidPanel.total_cholesterol || 0})`, val: lipidPanel.total_cholesterol || 0, max: 350, color: '#4338ca' },
      { label: `الضار LDL (${lipidPanel.ldl_c ?? '--'} | هدف <${ldlTarget})`, val: lipidPanel.ldl_c || 0, max: 260, color: (lipidPanel.ldl_c || 0) > ldlTarget ? '#dc2626' : '#059669' },
      { label: `غير الحميد Non-HDL (${lipidPanel.non_hdl_c || 0})`, val: lipidPanel.non_hdl_c || 0, max: 300, color: '#d97706' },
      { label: `الدهون الثلاثية TG (${lipidPanel.triglycerides || 0})`, val: lipidPanel.triglycerides || 0, max: 600, color: (lipidPanel.triglycerides || 0) >= 500 ? '#991b1b' : '#0284c7' }
    ];

    const width = 440;
    const height = 188;
    const barMaxW = 215;

    const rows = items.map((b, idx) => {
      const y = 18 + idx * 42;
      const pct = Math.min(100, Math.round((b.val / b.max) * 100));
      const fillW = Math.max(8, Math.round((pct / 100) * barMaxW));
      return `
        <g>
          <text x="432" y="${y + 15}" text-anchor="end" font-size="12" font-weight="700" fill="#1e293b">${_escapeHtml(b.label)}</text>
          <rect x="46" y="${y + 2}" width="${barMaxW}" height="18" rx="9" fill="#e2e8f0"></rect>
          <rect x="${46 + (barMaxW - fillW)}" y="${y + 2}" width="${fillW}" height="18" rx="9" fill="${b.color}"></rect>
          <text x="38" y="${y + 15}" text-anchor="end" font-size="12" font-weight="800" fill="${b.color}">${b.val}</text>
        </g>
      `;
    }).join('');

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="مخطط مقارنة ملف الدهون بالأهداف العلاجية" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
  }

  function renderXaiHtml(attributions = []) {
    return attributions.map((item) => {
      const pct = Math.round((item.importance_weight || 0) * 100);
      return `
        <div class="hv-lip-xai-row">
          <div class="hv-lip-xai-header">
            <span>${_escapeHtml(item.label_ar || item.feature)}</span>
            <span>${pct}%</span>
          </div>
          <div class="hv-lip-xai-track">
            <div class="hv-lip-xai-fill" style="width:${Math.min(100, Math.max(4, pct))}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCounterfactualsHtml(counterfactuals = []) {
    return counterfactuals.map((cf) => {
      const ldlStr = cf.projected_ldl_mg_dl !== undefined && cf.projected_ldl_mg_dl !== null ? `LDL متوقع: ${cf.projected_ldl_mg_dl} mg/dL` : '';
      const riskStr = cf.projected_ascvd_risk_percent !== undefined ? `ASCVD متوقع: ${cf.projected_ascvd_risk_percent}%` : '';
      const tgStr = cf.projected_triglycerides_mg_dl !== undefined ? `TG متوقع: ${cf.projected_triglycerides_mg_dl} mg/dL` : '';
      const sub = [ldlStr, tgStr, riskStr].filter(Boolean).join(' • ');
      return `
        <div class="hv-lip-cf-card">
          <div>
            <div style="font-size:13px;font-weight:800;color:#312e81;">${_escapeHtml(cf.label_ar || cf.intervention)}</div>
            <div style="font-size:var(--font-size-label, 12px);color:#475569;">${_escapeHtml(sub || cf.safety_note_ar || '')}</div>
          </div>
          <span style="background:#4338ca;color:#ffffff;padding:4px 10px;border-radius:999px;font-size:var(--font-size-label, 12px);font-weight:800;">
            ${cf.reaches_esc_target ? '✅ يحقق هدف ESC' : 'محاكاة وقائية'}
          </span>
        </div>
      `;
    }).join('');
  }

  const LipidDyslipidemiaUI = {
    computeLivePreview,
    renderLipidPanelSvg,
    renderXaiHtml,
    renderCounterfactualsHtml
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LipidDyslipidemiaUI };
  }
  if (global) {
    global.LipidDyslipidemiaUI = LipidDyslipidemiaUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
