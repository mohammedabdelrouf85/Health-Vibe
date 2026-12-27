/**
 * Health Vibe AI - Thrombosis & Coagulation Pure UI Helpers & SVG Visualizers
 * File: app/modules/thrombosis-coagulation/thrombosis-coagulation-ui.js
 */

(function (global) {
  'use strict';

  const URGENCY_META = {
    ROUTINE_LOW_RISK: { label_ar: 'خطر منخفض — متابعة روتينية', color: '#10b981', bg: '#ecfdf5' },
    MODERATE_PROPHYLAXIS_REVIEW: { label_ar: 'خطر متوسط — تقييم الوقاية الدوائية/الميكانيكية', color: '#f59e0b', bg: '#fffbeb' },
    HIGH_PRIORITY_SAME_DAY_WORKUP: { label_ar: 'أولوية مرتفعة — فحص دوبلكس/معمل بنفس اليوم', color: '#f97316', bg: '#fff7ed' },
    URGENT_SPECIALIST_REVIEW_HOURS: { label_ar: 'مراجعة استشارية عاجلة خلال ساعات (CTPA / أمراض دم)', color: '#dc2626', bg: '#fef2f2' },
    EMERGENCY_123_IMMEDIATE_ER: { label_ar: '🚨 طوارئ فورية — اتصل بالإسعاف 123 الآن!', color: '#7f1d1d', bg: '#fee2e2' }
  };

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

  function getUrgencyMeta(tier) {
    return URGENCY_META[tier] || URGENCY_META.ROUTINE_LOW_RISK;
  }

  function computeLiveTriScorePreview(d = {}) {
    const age = Number(d.age || 45);
    const bmi = d.bmi !== undefined && d.bmi !== '' ? Number(d.bmi) : null;
    const hr = d.heart_rate_bpm !== undefined && d.heart_rate_bpm !== '' ? Number(d.heart_rate_bpm) : null;
    const spo2 = d.spo2_percent !== undefined && d.spo2_percent !== '' ? Number(d.spo2_percent) : null;
    const sbp = d.systolic_bp !== undefined && d.systolic_bp !== '' ? Number(d.systolic_bp) : null;
    const calf = d.calf_circumference_diff_cm !== undefined && d.calf_circumference_diff_cm !== '' ? Number(d.calf_circumference_diff_cm) : null;
    const inr = d.inr !== undefined && d.inr !== '' ? Number(d.inr) : null;
    const dd = d.d_dimer_ng_ml !== undefined && d.d_dimer_ng_ml !== '' ? Number(d.d_dimer_ng_ml) : null;

    // Wells DVT
    let dvt = 0;
    if (d.active_cancer) dvt += 1;
    if (d.paralysis_or_plaster_immobilization) dvt += 1;
    if (d.bedridden_gt_3_days_or_major_surgery_12w || d.surgery_or_immobilization_4w) dvt += 1;
    if (d.localized_tenderness_deep_veins) dvt += 1;
    if (d.entire_leg_swollen) dvt += 1;
    if (calf !== null && calf >= 3) dvt += 1;
    if (d.pitting_edema_symptomatic_leg) dvt += 1;
    if (d.collateral_superficial_veins) dvt += 1;
    if (d.previous_dvt_or_pe) dvt += 1;
    if (d.alternative_diagnosis_as_likely_as_dvt) dvt -= 2;

    // Wells PE
    let pe = 0;
    const dvtSigns = Boolean(d.clinical_signs_of_dvt || d.entire_leg_swollen || (calf !== null && calf >= 3) || dvt >= 3);
    if (dvtSigns) pe += 3.0;
    if (d.pe_most_likely_diagnosis) pe += 3.0;
    if (hr !== null && hr > 100) pe += 1.5;
    if (d.surgery_or_immobilization_4w || d.bedridden_gt_3_days_or_major_surgery_12w) pe += 1.5;
    if (d.previous_dvt_or_pe) pe += 1.5;
    if (d.hemoptysis) pe += 1.0;
    if (d.active_cancer) pe += 1.0;
    pe = Math.round(pe * 10) / 10;

    // Caprini
    let cap = 0;
    if (age >= 75) cap += 3;
    else if (age >= 61) cap += 2;
    else if (age >= 41) cap += 1;
    if (d.minor_surgery_planned_or_recent) cap += 1;
    if (bmi !== null && bmi > 25) cap += 1;
    if (d.entire_leg_swollen || d.pitting_edema_symptomatic_leg) cap += 1;
    if (d.varicose_veins) cap += 1;
    if (d.is_pregnant_or_postpartum_6w) cap += 1;
    if (d.oral_contraceptives_or_hrt) cap += 1;
    if (d.major_surgery_gt_45_min) cap += 2;
    if (d.active_cancer) cap += 2;
    if (d.bedridden_gt_3_days_or_major_surgery_12w) cap += 2;
    if (d.paralysis_or_plaster_immobilization) cap += 2;
    if (d.central_venous_access) cap += 2;
    if (d.previous_dvt_or_pe) cap += 3;
    if (d.family_history_vte) cap += 3;
    if (d.known_thrombophilia) cap += 3;
    if (d.stroke_within_1_month) cap += 5;
    if (d.hip_pelvis_leg_fracture_or_arthroplasty_1m) cap += 5;
    if (d.acute_spinal_cord_injury_1m) cap += 5;

    const ddCutoff = age > 50 ? age * 10 : 500;
    const ddPos = dd !== null && dd >= ddCutoff;
    const shock = (sbp !== null && sbp < 90) || (spo2 !== null && spo2 < 90) || Boolean(d.syncope_or_near_collapse);
    const emg =
      Boolean(d.active_major_bleeding) ||
      (inr !== null && inr >= 9.0) ||
      (shock && (Boolean(d.severe_chest_pain_or_sudden_dyspnea) || pe > 4.0));

    let tier = 'ROUTINE_LOW_RISK';
    if (emg) tier = 'EMERGENCY_123_IMMEDIATE_ER';
    else if (pe > 4.0) tier = 'URGENT_SPECIALIST_REVIEW_HOURS';
    else if (dvt >= 2 || cap >= 5 || ddPos || (inr !== null && inr > 4.5)) tier = 'HIGH_PRIORITY_SAME_DAY_WORKUP';
    else if (cap >= 3 || dvt >= 1 || pe >= 2.0) tier = 'MODERATE_PROPHYLAXIS_REVIEW';

    return {
      wellsDvtScore: dvt,
      wellsDvtClass: dvt >= 2 ? 'DVT_LIKELY' : 'DVT_UNLIKELY',
      wellsPeScore: pe,
      wellsPeClass: pe > 4.0 ? 'PE_LIKELY' : 'PE_UNLIKELY',
      capriniScore: cap,
      capriniTier: cap >= 9 ? 'VERY_HIGH_EXTREME' : (cap >= 5 ? 'HIGH' : (cap >= 3 ? 'MODERATE' : (cap >= 1 ? 'LOW' : 'VERY_LOW'))),
      ageAdjustedDDimerCutoff: ddCutoff,
      urgencyTier: tier,
      urgencyMeta: getUrgencyMeta(tier)
    };
  }

  function renderTriScoreSvg(preview = {}) {
    const items = [
      { label: `معيار Wells DVT (${preview.wellsDvtScore ?? 0} | عتبة >=2)`, val: Math.max(0, preview.wellsDvtScore || 0), max: 7, color: (preview.wellsDvtScore || 0) >= 2 ? '#dc2626' : '#10b981' },
      { label: `معيار Wells PE (${preview.wellsPeScore ?? 0} | عتبة >4.0)`, val: Math.max(0, preview.wellsPeScore || 0), max: 10, color: (preview.wellsPeScore || 0) > 4 ? '#7f1d1d' : '#10b981' },
      { label: `مقياس Caprini VTE (${preview.capriniScore ?? 0} | مرتفع >=5)`, val: Math.max(0, preview.capriniScore || 0), max: 14, color: (preview.capriniScore || 0) >= 5 ? '#f97316' : '#0284c7' }
    ];
    const width = 460;
    const height = 142;
    const barW = 200;

    const rows = items.map((it, i) => {
      const y = 16 + i * 40;
      const fillW = Math.max(8, Math.round((_clamp(it.val / it.max, 0, 1)) * barW));
      return `
        <g>
          <text x="452" y="${y + 15}" text-anchor="end" font-size="12" font-weight="700" fill="#1e293b">${_escapeHtml(it.label)}</text>
          <rect x="48" y="${y + 2}" width="${barW}" height="18" rx="9" fill="#e2e8f0"></rect>
          <rect x="${48 + (barW - fillW)}" y="${y + 2}" width="${fillW}" height="18" rx="9" fill="${it.color}"></rect>
          <text x="40" y="${y + 15}" text-anchor="end" font-size="12" font-weight="800" fill="${it.color}">${_escapeHtml(it.val)}</text>
        </g>
      `;
    }).join('');

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="مخطط مقاييس Wells وCaprini للجلطات" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
  }

  function renderProbabilitiesSvg(probs = {}) {
    const items = [
      { label: 'احتمال جلطة وريدية/رئوية حادة (VTE/PE)', pct: Math.round((probs.acute_vte_or_pe_probability || 0) * 100), color: '#e11d48' },
      { label: 'خطر النزيف / مضاعفات السيولة (INR/HIT)', pct: Math.round((probs.major_bleeding_or_anticoag_hazard_probability || 0) * 100), color: '#f59e0b' },
      { label: 'احتمال طوارئ فورية (الإسعاف 123)', pct: Math.round((probs.emergency_123_escalation_probability || 0) * 100), color: '#7f1d1d' }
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

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="احتمالات التجلط والنزيف المعايرة" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
  }

  function renderXaiHtml(attributions = []) {
    return attributions.map((item) => {
      const pct = Math.round((item.importance_weight || 0) * 100);
      return `
        <div class="hv-thb-xai-row">
          <div class="hv-thb-xai-header">
            <span>${_escapeHtml(item.label_ar || item.feature)}</span>
            <span>${pct}%</span>
          </div>
          <div class="hv-thb-xai-track">
            <div class="hv-thb-xai-fill" style="width:${_clamp(pct, 4, 100)}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCertifiedReportHtml(report) {
    if (!report) return '<p>لا يوجد تقرير معتمد للعرض بعد.</p>';
    const meta = getUrgencyMeta(report.urgency_tier);
    const rev = report.specialist_review || {};
    const sig = report.digital_signature || {};
    const alerts = report.clinical_safety_alerts || [];

    return `
      <div class="hv-thb-report-sheet" dir="rtl">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #e2e8f0;padding-bottom:14px;margin-bottom:16px;flex-wrap:wrap;gap:12px;">
          <div>
            <div style="font-size:0.8rem;font-weight:800;color:#be123c;">HEALTH VIBE AI EGYPT — تقرير تقييم مخاطر التجلط والسيولة المعتمد</div>
            <h2 style="margin:4px 0;font-size:1.35rem;color:#0f172a;">تقييم الجلطات الوريدية والرئوية (Wells DVT/PE &amp; Caprini Score)</h2>
            <div style="font-size:0.82rem;color:#475569;">رقم التقرير: <strong>${_escapeHtml(report.report_id)}</strong> • المريض: <strong>${_escapeHtml(report.patient_id)}</strong></div>
          </div>
          <div style="text-align:left;font-size:0.8rem;color:#475569;">
            <div>تاريخ الإصدار: ${_escapeHtml(report.issued_at)}</div>
            <div>حد D-Dimer المعدّل بالعمر: <strong>&lt; ${_escapeHtml(report.vitals_and_coagulation_labs && report.vitals_and_coagulation_labs.age_adjusted_d_dimer_cutoff_ng_ml)} ng/mL</strong></div>
          </div>
        </div>

        <div style="padding:14px 16px;border-radius:12px;background:${meta.bg};border-right:6px solid ${meta.color};margin-bottom:16px;">
          <strong style="color:${meta.color};">● درجة الإلحاح السريري: ${_escapeHtml(meta.label_ar)} (${_escapeHtml(report.urgency_tier)})</strong>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;">
          <div style="padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;text-align:center;">
            <div style="font-size:0.8rem;color:#475569;">Wells DVT</div>
            <div style="font-size:1.35rem;font-weight:900;color:#0f172a;">${_escapeHtml(report.wells_dvt && report.wells_dvt.score)}</div>
            <div style="font-size:0.78rem;font-weight:700;">${_escapeHtml(report.wells_dvt && report.wells_dvt.two_tier_classification)}</div>
          </div>
          <div style="padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;text-align:center;">
            <div style="font-size:0.8rem;color:#475569;">Wells PE</div>
            <div style="font-size:1.35rem;font-weight:900;color:#0f172a;">${_escapeHtml(report.wells_pe && report.wells_pe.score)}</div>
            <div style="font-size:0.78rem;font-weight:700;">${_escapeHtml(report.wells_pe && report.wells_pe.two_tier_classification)}</div>
          </div>
          <div style="padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;text-align:center;">
            <div style="font-size:0.8rem;color:#475569;">Caprini VTE</div>
            <div style="font-size:1.35rem;font-weight:900;color:#0f172a;">${_escapeHtml(report.caprini_vte && report.caprini_vte.score)}</div>
            <div style="font-size:0.78rem;font-weight:700;">${_escapeHtml(report.caprini_vte && report.caprini_vte.risk_tier)}</div>
          </div>
        </div>

        ${renderTriScoreSvg({
          wellsDvtScore: report.wells_dvt ? report.wells_dvt.score : 0,
          wellsPeScore: report.wells_pe ? report.wells_pe.score : 0,
          capriniScore: report.caprini_vte ? report.caprini_vte.score : 0
        })}

        ${alerts.length ? `
          <div style="margin-top:14px;">
            <h3 style="color:#991b1b;margin:0 0 8px;">التنبيهات السريرية وسلامة السيولة</h3>
            <ul style="margin:0;padding-right:20px;color:#1e293b;font-size:0.86rem;line-height:1.65;">
              ${alerts.map((a) => `<li><strong>[${_escapeHtml(a.severity)}]</strong> ${_escapeHtml(a.action_ar || a.code)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;padding:16px;margin-top:16px;">
          <h3 style="color:#0f172a;margin:0 0 8px;">قرار المراجعة الطبية العاجلة المعتمد</h3>
          <p style="margin:4px 0;"><strong>التصرف السريري المعتمد:</strong> ${_escapeHtml(rev.approved_clinical_disposition)}</p>
          ${rev.imaging_order ? `<p style="margin:4px 0;"><strong>الفحص التشخيصي المطلوب (Duplex/CTPA):</strong> ${_escapeHtml(rev.imaging_order)}</p>` : ''}
          ${rev.anticoagulation_plan_ar ? `<p style="margin:4px 0;"><strong>خطة السيولة والوقاية المعتمدة:</strong> ${_escapeHtml(rev.anticoagulation_plan_ar)}</p>` : ''}
        </div>

        <div class="hv-thb-signature-box">
          <div><strong>الطبيب الاستشاري:</strong> ${_escapeHtml(rev.reviewer_name)} (${_escapeHtml(rev.specialist_role)}) • <strong>رقم قيد النقابة:</strong> ${_escapeHtml(rev.license_number)}</div>
          <div style="margin-top:4px;word-break:break-all;color:#475569;"><strong>التوقيع الرقمي (${_escapeHtml(sig.algorithm || 'HMAC-SHA256')}):</strong> <code>${_escapeHtml(sig.hash || '')}</code></div>
          <div style="margin-top:6px;font-size:0.78rem;color:#64748b;">${_escapeHtml(report.legal_compliance && report.legal_compliance.statutory_disclaimer_ar)}</div>
        </div>
      </div>
    `;
  }

  const ThrombosisCoagulationUI = {
    URGENCY_META,
    getUrgencyMeta,
    computeLiveTriScorePreview,
    renderTriScoreSvg,
    renderProbabilitiesSvg,
    renderXaiHtml,
    renderCertifiedReportHtml
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ThrombosisCoagulationUI };
  } else {
    global.ThrombosisCoagulationUI = ThrombosisCoagulationUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
