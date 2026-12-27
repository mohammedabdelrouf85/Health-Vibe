/**
 * Health Vibe AI - Simplified Visual Lipid Interpreter Pure UI Helpers & SVG Visualizers
 * File: app/modules/lipid-visual-interpreter/lipid-visual-interpreter-ui.js
 */

(function (global) {
  'use strict';

  const ZONES = {
    GREEN: { code: 'GREEN', hex: '#10b981', bg: '#ecfdf5', label_ar: 'مثالي / آمن' },
    YELLOW: { code: 'YELLOW', hex: '#f59e0b', bg: '#fffbeb', label_ar: 'حدي / يتطلب تعديل نمط الحياة' },
    ORANGE: { code: 'ORANGE', hex: '#f97316', bg: '#fff7ed', label_ar: 'مرتفع / يستوجب مراجعة الطبيب' },
    RED: { code: 'RED', hex: '#dc2626', bg: '#fef2f2', label_ar: 'مرتفع جداً / أولوية علاج دوائي' },
    CRITICAL_CRIMSON: { code: 'CRITICAL_CRIMSON', hex: '#7f1d1d', bg: '#fee2e2', label_ar: 'حرج / تدخل طبي عاجل' }
  };

  const PATHWAY_LABELS_AR = {
    LIFESTYLE_MODIFICATION_ONLY: 'تعديل نمط الحياة فقط ومتابعة سنوية',
    LIFESTYLE_FIRST_WITH_RECHECK_12W: 'تعديل نمط الحياة المكثف مع إعادة التحليل خلال 8-12 أسبوعاً',
    PHARMACOTHERAPY_SHARED_DECISION: 'جلسة قرار مشترك مع الطبيب (ستاتين متوسط أو فحص CAC)',
    PHARMACOTHERAPY_STRONGLY_INDICATED: 'أولوية قوية للعلاج الدوائي (الستاتين) مع نمط الحياة',
    NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY: 'مسار تغذية آمن بدون ستاتين (حمل/رضاعة أو أطفال)',
    URGENT_PHYSICIAN_SAFETY_INTERVENTION: 'تدخل طبي عاجل للسلامة (دهون ثلاثية >=500 أو فحص ALT/CK)'
  };

  const SEVERITY_RANK = { GREEN: 0, YELLOW: 1, ORANGE: 2, RED: 3, CRITICAL_CRIMSON: 4 };

  function _escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function _clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function getPathwayLabelAr(code) {
    return PATHWAY_LABELS_AR[code] || code || '--';
  }

  function computeLiveVisualPreview(data = {}) {
    const tc = Number(data.total_cholesterol || 0);
    const hdl = Number(data.hdl_c || 0);
    const tg = Number(data.triglycerides || 0);
    const ldlRaw = data.ldl_c !== undefined && data.ldl_c !== '' && data.ldl_c !== null ? Number(data.ldl_c) : null;
    const age = Number(data.age || 45);
    const gender = String(data.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
    const lowHdl = gender === 'female' ? 50 : 40;

    let ldl = ldlRaw;
    if (ldl === null && tc > 0 && hdl > 0 && tg > 0 && tg < 400) {
      ldl = Math.max(20, Math.round(tc - hdl - tg / 5));
    }
    const nonHdl = tc > 0 && hdl > 0 ? Math.max(0, Math.round(tc - hdl)) : 0;
    const tcHdl = tc > 0 && hdl > 0 ? Math.round((tc / hdl) * 100) / 100 : 0;
    const tgHdl = tg > 0 && hdl > 0 ? Math.round((tg / hdl) * 100) / 100 : 0;
    const ldlTarget = data.established_ascvd ? 55 : (data.has_diabetes || (ldl !== null && ldl >= 190) ? 70 : 100);

    const tcZone = tc < 200 ? ZONES.GREEN : (tc < 240 ? ZONES.YELLOW : ZONES.RED);
    let ldlZone = ZONES.YELLOW;
    if (ldl !== null) {
      if (ldl >= 190) ldlZone = ZONES.CRITICAL_CRIMSON;
      else if (ldl >= 160 || (ldlTarget <= 70 && ldl > ldlTarget + 45)) ldlZone = ZONES.RED;
      else if (ldl > ldlTarget && ldl >= 130) ldlZone = ZONES.ORANGE;
      else if (ldl > ldlTarget) ldlZone = ZONES.YELLOW;
      else ldlZone = ZONES.GREEN;
    }
    const hdlZone = hdl >= 60 ? ZONES.GREEN : (hdl >= lowHdl ? ZONES.YELLOW : ZONES.RED);
    const tgZone = tg < 150 ? ZONES.GREEN : (tg < 200 ? ZONES.YELLOW : (tg < 500 ? ZONES.ORANGE : ZONES.CRITICAL_CRIMSON));
    const nonHdlZone = nonHdl < 130 ? ZONES.GREEN : (nonHdl < 160 ? ZONES.YELLOW : (nonHdl < 190 ? ZONES.ORANGE : ZONES.RED));
    const tcHdlZone = tcHdl < 3.5 ? ZONES.GREEN : (tcHdl < 5.0 ? ZONES.YELLOW : ZONES.RED);
    const tgHdlZone = tgHdl < 2.0 ? ZONES.GREEN : (tgHdl < 3.5 ? ZONES.YELLOW : ZONES.RED);

    const cards = [
      { marker_id: 'total_cholesterol', name_ar: 'الكوليسترول الكلي', value: tc, unit: 'mg/dL', color_zone: tcZone.code, hex_color: tcZone.hex, bg_color: tcZone.bg, status_badge_ar: tcZone.label_ar, gauge_position_pct: Math.round(_clamp(((tc - 100) / 220) * 100, 5, 98)), plain_arabic_meaning: tc < 200 ? 'ضمن النطاق الصحي.' : 'ارتفاع يستدعي متابعة الألياف والدهون المشبعة.' },
      { marker_id: 'ldl_c', name_ar: 'الكوليسترول الضار (LDL)', value: ldl, unit: 'mg/dL', color_zone: ldlZone.code, hex_color: ldlZone.hex, bg_color: ldlZone.bg, status_badge_ar: ldl === null ? 'تحليل مباشر' : ldlZone.label_ar, gauge_position_pct: ldl !== null ? Math.round(_clamp(((ldl - 40) / 180) * 100, 5, 98)) : 50, plain_arabic_meaning: `هدفك الشخصي أقل من ${ldlTarget} mg/dL.` },
      { marker_id: 'hdl_c', name_ar: 'الكوليسترول النافع (HDL)', value: hdl, unit: 'mg/dL', color_zone: hdlZone.code, hex_color: hdlZone.hex, bg_color: hdlZone.bg, status_badge_ar: hdl >= 60 ? 'وقائي ممتاز' : (hdl >= lowHdl ? 'مقبول' : 'منخفض — خطر'), gauge_position_pct: Math.round(_clamp(((hdl - 20) / 65) * 100, 5, 98)), plain_arabic_meaning: hdl >= 60 ? 'حماية قوية للشرايين.' : 'المشي والإقلاع عن التدخين يرفعان HDL.' },
      { marker_id: 'triglycerides', name_ar: 'الدهون الثلاثية (TG)', value: tg, unit: 'mg/dL', color_zone: tgZone.code, hex_color: tgZone.hex, bg_color: tgZone.bg, status_badge_ar: tgZone.label_ar, gauge_position_pct: Math.round(_clamp(((tg - 50) / 500) * 100, 5, 98)), plain_arabic_meaning: tg >= 500 ? 'خطر التهاب البنكرياس الحاد — تدخل عاجل.' : 'تقليل السكريات والخبز الأبيض يخفضها سريعاً.' },
      { marker_id: 'non_hdl_c', name_ar: 'غير الحميد (Non-HDL)', value: nonHdl, unit: 'mg/dL', color_zone: nonHdlZone.code, hex_color: nonHdlZone.hex, bg_color: nonHdlZone.bg, status_badge_ar: nonHdlZone.label_ar, gauge_position_pct: Math.round(_clamp(((nonHdl - 70) / 170) * 100, 5, 98)), plain_arabic_meaning: 'مقياس إجمالي الجسيمات المسببة للتصلب.' },
      { marker_id: 'tc_to_hdl_ratio', name_ar: 'نسبة الكلي/النافع', value: tcHdl, unit: 'ratio', color_zone: tcHdlZone.code, hex_color: tcHdlZone.hex, bg_color: tcHdlZone.bg, status_badge_ar: tcHdlZone.label_ar, gauge_position_pct: Math.round(_clamp(((tcHdl - 2) / 5) * 100, 5, 98)), plain_arabic_meaning: 'توازن الكوليسترول الكلي مقابل النافع.' },
      { marker_id: 'tg_to_hdl_ratio', name_ar: 'مؤشر مقاومة الأنسولين (TG/HDL)', value: tgHdl, unit: 'ratio', color_zone: tgHdlZone.code, hex_color: tgHdlZone.hex, bg_color: tgHdlZone.bg, status_badge_ar: tgHdl >= 3.5 ? 'مقاومة أنسولين' : tgHdlZone.label_ar, gauge_position_pct: Math.round(_clamp(((tgHdl - 0.5) / 5.5) * 100, 5, 98)), plain_arabic_meaning: tgHdl >= 3.5 ? 'يشير غالباً لمقاومة أنسولين.' : 'توازن أيضي جيد.' }
    ];

    let worst = 'GREEN';
    for (const c of cards) {
      if (SEVERITY_RANK[c.color_zone] > SEVERITY_RANK[worst]) worst = c.color_zone;
    }

    let pathway = 'LIFESTYLE_MODIFICATION_ONLY';
    if (tg >= 500 || data.active_liver_disease_or_high_alt || data.unexplained_muscle_pain_or_high_ck) {
      pathway = 'URGENT_PHYSICIAN_SAFETY_INTERVENTION';
    } else if (data.is_pregnant_or_breastfeeding || age < 18) {
      pathway = 'NON_STATIN_OR_PREGNANCY_SAFE_PATHWAY';
    } else if (data.established_ascvd || (ldl !== null && ldl >= 190) || (data.has_diabetes && age >= 40)) {
      pathway = 'PHARMACOTHERAPY_STRONGLY_INDICATED';
    } else if (data.tried_lifestyle_3_months_before || worst === 'RED') {
      pathway = 'PHARMACOTHERAPY_SHARED_DECISION';
    } else if (worst !== 'GREEN') {
      pathway = 'LIFESTYLE_FIRST_WITH_RECHECK_12W';
    }

    return {
      overallZone: ZONES[worst],
      ldlTarget,
      pathway,
      pathwayLabelAr: getPathwayLabelAr(pathway),
      cards
    };
  }

  function renderTrafficLightCardsHtml(cards = []) {
    return `<div class="hv-lvi-cards-grid">${cards.map((c) => `
      <div class="hv-lvi-marker-card" style="background:${_escapeHtml(c.bg_color)};border-right-color:${_escapeHtml(c.hex_color)};">
        <div class="hv-lvi-marker-head">
          <strong>${_escapeHtml(c.name_ar)}</strong>
          <span class="hv-lvi-marker-val" style="color:${_escapeHtml(c.hex_color)};">${c.value === null || c.value === undefined ? '--' : _escapeHtml(c.value)} <small style="font-size:var(--font-size-label, 12px);">${_escapeHtml(c.unit || '')}</small></span>
        </div>
        <div style="font-size:0.78rem;font-weight:800;color:${_escapeHtml(c.hex_color)};margin-bottom:4px;">● ${_escapeHtml(c.status_badge_ar)}</div>
        <div class="hv-lvi-gauge-track">
          <div class="hv-lvi-gauge-dot" style="left:${_clamp(Number(c.gauge_position_pct || 50), 5, 95)}%;"></div>
        </div>
        <p style="margin:6px 0 0;font-size:0.82rem;line-height:1.5;color:#1e293b;">${_escapeHtml(c.plain_arabic_meaning || '')}</p>
        ${c.actionable_tip_ar ? `<p style="margin:4px 0 0;font-size:0.78rem;color:#334155;">💡 ${_escapeHtml(c.actionable_tip_ar)}</p>` : ''}
      </div>
    `).join('')}</div>`;
  }

  function renderVisualComparisonSvg(cards = [], ldlTarget = 100) {
    const picked = cards.slice(0, 5);
    const width = 460;
    const height = 22 + picked.length * 42;
    const barW = 210;

    const rows = picked.map((c, i) => {
      const y = 14 + i * 42;
      const pct = _clamp(Number(c.gauge_position_pct || 50), 6, 98);
      const fillW = Math.max(10, Math.round((pct / 100) * barW));
      const label = c.marker_id === 'ldl_c' ? `الضار LDL (هدف <${ldlTarget})` : c.name_ar;
      return `
        <g>
          <text x="452" y="${y + 15}" text-anchor="end" font-size="12" font-weight="700" fill="#1e293b">${_escapeHtml(label)}</text>
          <rect x="52" y="${y + 2}" width="${barW}" height="18" rx="9" fill="#e2e8f0"></rect>
          <rect x="${52 + (barW - fillW)}" y="${y + 2}" width="${fillW}" height="18" rx="9" fill="${_escapeHtml(c.hex_color || '#10b981')}"></rect>
          <text x="44" y="${y + 15}" text-anchor="end" font-size="12" font-weight="800" fill="${_escapeHtml(c.hex_color || '#10b981')}">${c.value === null ? '--' : _escapeHtml(c.value)}</text>
        </g>
      `;
    }).join('');

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="المخطط اللوني لمؤشرات الدهون" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
  }

  function renderDecisionProbabilitiesSvg(probs = {}) {
    const items = [
      { label: 'فائدة العلاج الدوائي (Pharmacotherapy)', pct: Math.round((probs.pharmacotherapy_benefit_probability || 0) * 100), color: '#dc2626' },
      { label: 'كفاية تعديل نمط الحياة (Lifestyle)', pct: Math.round((probs.lifestyle_sufficiency_probability || 0) * 100), color: '#10b981' },
      { label: 'أولوية السلامة العاجلة (Safety Hold/TG)', pct: Math.round((probs.urgent_safety_escalation_probability || 0) * 100), color: '#7f1d1d' }
    ];
    const width = 460;
    const height = 136;
    const barW = 200;

    const rows = items.map((it, idx) => {
      const y = 16 + idx * 38;
      const fillW = Math.max(6, Math.round((it.pct / 100) * barW));
      return `
        <g>
          <text x="452" y="${y + 14}" text-anchor="end" font-size="12" font-weight="700" fill="#e2e8f0">${_escapeHtml(it.label)}</text>
          <rect x="48" y="${y + 2}" width="${barW}" height="16" rx="8" fill="#1e293b"></rect>
          <rect x="${48 + (barW - fillW)}" y="${y + 2}" width="${fillW}" height="16" rx="8" fill="${it.color}"></rect>
          <text x="40" y="${y + 14}" text-anchor="end" font-size="12" font-weight="800" fill="${it.color}">${it.pct}%</text>
        </g>
      `;
    }).join('');

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="احتمالات القرار العلاجي المعايرة" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
  }

  function renderXaiHtml(attributions = []) {
    return attributions.map((item) => {
      const pct = Math.round((item.importance_weight || 0) * 100);
      return `
        <div class="hv-lvi-xai-row">
          <div class="hv-lvi-xai-header">
            <span>${_escapeHtml(item.label_ar || item.feature)}</span>
            <span>${pct}%</span>
          </div>
          <div class="hv-lvi-xai-track">
            <div class="hv-lvi-xai-fill" style="width:${_clamp(pct, 4, 100)}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCounterfactualsHtml(counterfactuals = []) {
    return counterfactuals.map((cf) => {
      const z = ZONES[cf.projected_color_zone] || ZONES.YELLOW;
      return `
        <div style="padding:10px 12px;border-radius:10px;background:#0f172a;border:1px solid rgba(148,163,184,0.25);margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-weight:800;font-size:0.86rem;color:#f1f5f9;">${_escapeHtml(cf.label_ar || cf.intervention)}</div>
            <div style="font-size:0.78rem;color:#94a3b8;">LDL متوقع: ${cf.projected_ldl_mg_dl ?? '--'} mg/dL • TG متوقع: ${cf.projected_tg_mg_dl ?? '--'} mg/dL</div>
          </div>
          <span style="padding:4px 10px;border-radius:999px;font-size:0.75rem;font-weight:800;background:${z.bg};color:${z.hex};border:1px solid ${z.hex};">
            ${_escapeHtml(z.label_ar)} (${_escapeHtml(z.code)})
          </span>
        </div>
      `;
    }).join('');
  }

  function renderCertifiedVisualReportHtml(report) {
    if (!report) return '<p>لا يوجد تقرير بصري معتمد للعرض بعد.</p>';
    const sum = report.overall_visual_summary || {};
    const dec = report.physician_decision || {};
    const sig = report.digital_signature || {};
    const matrix = report.treatment_decision_matrix || {};
    const checklist = matrix.lifestyle_action_checklist_ar || [];

    return `
      <div class="hv-lvi-report-sheet" dir="rtl">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #e2e8f0;padding-bottom:14px;margin-bottom:18px;flex-wrap:wrap;gap:12px;">
          <div>
            <div style="font-size:0.8rem;font-weight:800;color:#059669;">HEALTH VIBE AI EGYPT — تقرير بصري معتمد طبياً</div>
            <h2 style="margin:4px 0;font-size:1.35rem;color:#0f172a;">التفسير المبسط لتحاليل الدهون وتوصيات العلاج</h2>
            <div style="font-size:0.82rem;color:#475569;">رقم التقرير: <strong>${_escapeHtml(report.report_id)}</strong> • المريض: <strong>${_escapeHtml(report.patient_id)}</strong></div>
          </div>
          <div style="text-align:left;font-size:0.8rem;color:#475569;">
            <div>تاريخ الإصدار: ${_escapeHtml(report.issued_at)}</div>
            <div>هدف LDL الشخصي: <strong>&lt; ${_escapeHtml(report.ascvd_context && report.ascvd_context.personalized_ldl_target_mg_dl)} mg/dL</strong></div>
          </div>
        </div>

        <div class="hv-lvi-traffic-banner" style="background:${_escapeHtml(sum.bg_color || '#ecfdf5')};border-right-color:${_escapeHtml(sum.hex_color || '#10b981')};">
          <div style="font-size:0.85rem;font-weight:900;color:${_escapeHtml(sum.hex_color || '#10b981')};">● التقييم البصري الشامل: ${_escapeHtml(sum.badge_ar)} (${_escapeHtml(sum.color_zone)})</div>
          <div style="font-size:1.05rem;font-weight:800;margin-top:4px;">${_escapeHtml(sum.headline_ar || '')}</div>
        </div>

        <h3 style="color:#0f172a;margin:16px 0 10px;">1. البطاقات البصرية الملوّنة لتحاليل الدهون</h3>
        ${renderTrafficLightCardsHtml(report.colored_marker_cards || [])}

        <div style="margin:18px 0;">
          ${renderVisualComparisonSvg(report.colored_marker_cards || [], report.ascvd_context ? report.ascvd_context.personalized_ldl_target_mg_dl : 100)}
        </div>

        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;padding:16px;margin-top:16px;">
          <h3 style="color:#0f172a;margin:0 0 8px;">2. قرار الطبيب المختص (العلاج الدوائي مقابل نمط الحياة)</h3>
          <p style="margin:4px 0;font-weight:800;color:#0f172a;">المسار المعتمد: ${_escapeHtml(getPathwayLabelAr(dec.final_treatment_decision))}</p>
          ${dec.patient_friendly_doctor_message_ar ? `<p style="margin:6px 0;color:#1e293b;"><strong>رسالة الطبيب للمريض:</strong> ${_escapeHtml(dec.patient_friendly_doctor_message_ar)}</p>` : ''}
          ${dec.prescribed_regimen_summary ? `<p style="margin:6px 0;color:#1e293b;"><strong>الخطة العلاجية/الغذائية:</strong> ${_escapeHtml(dec.prescribed_regimen_summary)}</p>` : ''}
          <p style="margin:6px 0;color:#334155;">موعد إعادة التحليل الموصى به: بعد <strong>${_escapeHtml(dec.recheck_weeks || 12)} أسبوعاً</strong>.</p>
        </div>

        ${checklist.length ? `
          <div style="margin-top:16px;">
            <h3 style="color:#0f172a;margin:0 0 8px;">3. خطة تعديل نمط الحياة المخصصة</h3>
            <ul style="margin:0;padding-right:20px;line-height:1.7;color:#1e293b;font-size:0.88rem;">
              ${checklist.map((item) => `<li>${_escapeHtml(item)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        <div class="hv-lvi-signature-box">
          <div><strong>الطبيب المعتمد:</strong> ${_escapeHtml(dec.reviewer_name)} (${_escapeHtml(dec.specialist_role)}) • <strong>رقم قيد النقابة:</strong> ${_escapeHtml(dec.license_number)}</div>
          <div style="margin-top:4px;word-break:break-all;color:#475569;"><strong>التوقيع الرقمي (${_escapeHtml(sig.algorithm || 'HMAC-SHA256')}):</strong> <code>${_escapeHtml(sig.hash || '')}</code></div>
          <div style="margin-top:6px;font-size:0.78rem;color:#64748b;">${_escapeHtml(report.legal_compliance && report.legal_compliance.statutory_disclaimer_ar)}</div>
        </div>
      </div>
    `;
  }

  const LipidVisualInterpreterUI = {
    ZONES,
    PATHWAY_LABELS_AR,
    getPathwayLabelAr,
    computeLiveVisualPreview,
    renderTrafficLightCardsHtml,
    renderVisualComparisonSvg,
    renderDecisionProbabilitiesSvg,
    renderXaiHtml,
    renderCounterfactualsHtml,
    renderCertifiedVisualReportHtml
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { LipidVisualInterpreterUI };
  } else {
    global.LipidVisualInterpreterUI = LipidVisualInterpreterUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
