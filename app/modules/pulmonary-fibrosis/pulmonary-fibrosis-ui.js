/**
 * Health Vibe AI - Pulmonary Fibrosis Expansion Pure UI Helpers & SVG Charts
 * File: app/modules/pulmonary-fibrosis/pulmonary-fibrosis-ui.js
 */

(function (global) {
  'use strict';

  const URGENCY_META = {
    ROUTINE_STABLE_FOLLOWUP: { label_ar: 'حالة مستقرة — متابعة FVC دورية كل 3-6 أشهر', color: '#10b981', bg: '#ecfdf5' },
    MODERATE_ILD_SPECIALIST_REVIEW: { label_ar: 'خطورة متوسطة — مراجعة استشاري الصدر/ILD', color: '#f59e0b', bg: '#fffbeb' },
    HIGH_PRIORITY_PROGRESSIVE_PPF_WORKUP: { label_ar: 'أولوية مرتفعة — تحقق معيار PPF أو تراجع FVC ملحوظ', color: '#f97316', bg: '#fff7ed' },
    URGENT_PULMONOLOGY_MDT_HOURS: { label_ar: 'مراجعة عاجلة خلال ساعات — لجنة التخصصات المتعددة ILD MDT', color: '#dc2626', bg: '#fef2f2' },
    EMERGENCY_123_AE_IPF_OR_HYPOXIA: { label_ar: '🚨 طوارئ 123 — اشتباه AE-IPF أو نقص أكسجة حرج (<88%)', color: '#7f1d1d', bg: '#fee2e2' }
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
    return URGENCY_META[tier] || URGENCY_META.ROUTINE_STABLE_FOLLOWUP;
  }

  function computeLivePulmonaryPreview(d = {}) {
    const age = Number(d.age || 60);
    const gender = String(d.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
    const fvc = Number(d.fvc_percent_predicted || 72);
    const baseFvc = d.baseline_fvc_percent_predicted !== undefined && d.baseline_fvc_percent_predicted !== '' ? Number(d.baseline_fvc_percent_predicted) : null;
    const dlco = d.dlco_percent_predicted !== undefined && d.dlco_percent_predicted !== '' ? Number(d.dlco_percent_predicted) : null;
    const spo2Rest = d.spo2_rest_percent !== undefined && d.spo2_rest_percent !== '' ? Number(d.spo2_rest_percent) : null;

    // GAP Index
    let pts = gender === 'male' ? 1 : 0;
    if (age > 65) pts += 2;
    else if (age >= 61) pts += 1;
    if (fvc < 50) pts += 2;
    else if (fvc <= 75) pts += 1;
    if (d.dlco_unable_to_perform_severe) pts += 3;
    else if (dlco !== null) {
      if (dlco <= 35) pts += 2;
      else if (dlco <= 55) pts += 1;
    }
    const gapStage = pts >= 6 ? 'STAGE_III' : (pts >= 4 ? 'STAGE_II' : 'STAGE_I');

    const absFvcDelta = baseFvc !== null ? Math.round((fvc - baseFvc) * 10) / 10 : null;
    const fvcSigDecline = absFvcDelta !== null && absFvcDelta <= -5.0;
    const ppfLikely = (absFvcDelta !== null && absFvcDelta <= -10.0) || (fvcSigDecline && (Boolean(d.progressive_exertional_dyspnea) || Boolean(d.radiological_progression_hrct)));

    const severeHypoxia = spo2Rest !== null && spo2Rest < 88;
    const aeIpf = Boolean(d.acute_worsening_dyspnea_lt_30d) && (severeHypoxia || Boolean(d.new_fever_or_hypoxemic_distress) || (spo2Rest !== null && spo2Rest < 92));

    let tier = 'ROUTINE_STABLE_FOLLOWUP';
    if (severeHypoxia || aeIpf) tier = 'EMERGENCY_123_AE_IPF_OR_HYPOXIA';
    else if (ppfLikely || gapStage === 'STAGE_III') tier = 'HIGH_PRIORITY_PROGRESSIVE_PPF_WORKUP';
    else if (gapStage === 'STAGE_II' || (absFvcDelta !== null && absFvcDelta < 0)) tier = 'MODERATE_ILD_SPECIALIST_REVIEW';

    return {
      gapPoints: pts,
      gapStage,
      fvcPercent: fvc,
      baselineFvcPercent: baseFvc,
      dlcoPercent: dlco,
      absFvcDelta,
      fvcSigDecline,
      ppfLikely,
      urgencyTier: tier,
      urgencyMeta: getUrgencyMeta(tier)
    };
  }

  function renderFvcComparisonSvg(preview = {}) {
    const items = [
      { label: `السعة الحيوية السابقة FVC (${preview.baselineFvcPercent ?? '--'}%)`, val: preview.baselineFvcPercent || 0, color: '#64748b' },
      { label: `السعة الحيوية الحالية FVC (${preview.fvcPercent ?? 0}%)`, val: preview.fvcPercent || 0, color: (preview.absFvcDelta !== null && preview.absFvcDelta <= -5) ? '#dc2626' : '#0d9488' },
      { label: `سعة انتشار الغاز DLCO (${preview.dlcoPercent ?? '--'}%)`, val: preview.dlcoPercent || 0, color: (preview.dlcoPercent !== null && preview.dlcoPercent <= 40) ? '#f97316' : '#0891b2' }
    ];
    const width = 460;
    const height = 144;
    const barW = 200;

    const rows = items.map((it, idx) => {
      const y = 16 + idx * 40;
      const pct = _clamp(it.val / 120, 0, 1);
      const fillW = Math.max(8, Math.round(pct * barW));
      return `
        <g>
          <text x="452" y="${y + 15}" text-anchor="end" font-size="12" font-weight="700" fill="#1e293b">${_escapeHtml(it.label)}</text>
          <rect x="48" y="${y + 2}" width="${barW}" height="18" rx="9" fill="#e2e8f0"></rect>
          <rect x="${48 + (barW - fillW)}" y="${y + 2}" width="${fillW}" height="18" rx="9" fill="${it.color}"></rect>
          <text x="40" y="${y + 15}" text-anchor="end" font-size="12" font-weight="800" fill="${it.color}">${_escapeHtml(it.val)}%</text>
        </g>
      `;
    }).join('');

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="مخطط تطور السعة الحيوية FVC وسعة انتشار الغاز DLCO" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
  }

  function renderProbabilitiesSvg(probs = {}) {
    const items = [
      { label: 'احتمال تطور التليف الرئوي (PPF / FVC Decline)', pct: Math.round((probs.ppf_progression_probability || 0) * 100), color: '#f97316' },
      { label: 'خطر النوبة الحادة / نقص الأكسجين (AE-IPF)', pct: Math.round((probs.acute_exacerbation_or_hypoxia_risk_probability || 0) * 100), color: '#dc2626' },
      { label: 'خطورة مؤشر GAP المرتفعة (Stage II/III)', pct: Math.round((probs.high_gap_mortality_risk_probability || 0) * 100), color: '#0d9488' }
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

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="احتمالات تطور التليف الرئوي المعايرة" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
  }

  function renderXaiHtml(attributions = []) {
    return attributions.map((item) => {
      const pct = Math.round((item.importance_weight || 0) * 100);
      return `
        <div class="hv-pf-xai-row">
          <div class="hv-pf-xai-header">
            <span>${_escapeHtml(item.label_ar || item.feature)}</span>
            <span>${pct}%</span>
          </div>
          <div class="hv-pf-xai-track">
            <div class="hv-pf-xai-fill" style="width:${_clamp(pct, 4, 100)}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCertifiedReportHtml(report) {
    if (!report) return '<p>لا يوجد تقرير تليف رئوي معتمد للعرض بعد.</p>';
    const meta = getUrgencyMeta(report.urgency_tier);
    const rev = report.specialist_review || {};
    const sig = report.digital_signature || {};
    const pf = report.pulmonary_function || {};
    const prog = report.fvc_progression || {};
    const alerts = report.clinical_safety_alerts || [];

    return `
      <div class="hv-pf-report-sheet" dir="rtl">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #e2e8f0;padding-bottom:14px;margin-bottom:16px;flex-wrap:wrap;gap:12px;">
          <div>
            <div style="font-size:0.8rem;font-weight:800;color:#0d9488;">HEALTH VIBE AI EGYPT — تقرير تقييم التليف الرئوي ومتابعة السعة الحيوية (FVC) المعتمد</div>
            <h2 style="margin:4px 0;font-size:1.35rem;color:#0f172a;">متابعة التليف الرئوي (IPF / ILD) ومؤشر GAP ومعايير PPF</h2>
            <div style="font-size:0.82rem;color:#475569;">رقم التقرير: <strong>${_escapeHtml(report.report_id)}</strong> • المريض: <strong>${_escapeHtml(report.patient_id)}</strong></div>
          </div>
          <div style="text-align:left;font-size:0.8rem;color:#475569;">
            <div>تاريخ الإصدار: ${_escapeHtml(report.issued_at)}</div>
            <div>مؤشر GAP: <strong>${_escapeHtml(report.gap_index && report.gap_index.stage)} (${_escapeHtml(report.gap_index && report.gap_index.points)} نقاط)</strong></div>
          </div>
        </div>

        <div style="padding:14px 16px;border-radius:12px;background:${meta.bg};border-right:6px solid ${meta.color};margin-bottom:16px;">
          <strong style="color:${meta.color};">● درجة الأولوية السريرية: ${_escapeHtml(meta.label_ar)} (${_escapeHtml(report.urgency_tier)})</strong>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;">
          <div style="padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;text-align:center;">
            <div style="font-size:0.8rem;color:#475569;">السعة الحيوية FVC</div>
            <div style="font-size:1.35rem;font-weight:900;color:#0f172a;">${_escapeHtml(pf.fvc_percent_predicted)}%</div>
            <div style="font-size:0.78rem;color:#475569;">التغير: ${_escapeHtml(prog.absolute_fvc_percent_change ?? '--')}%</div>
          </div>
          <div style="padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;text-align:center;">
            <div style="font-size:0.8rem;color:#475569;">انتشار الغاز DLCO</div>
            <div style="font-size:1.35rem;font-weight:900;color:#0f172a;">${_escapeHtml(pf.dlco_percent_predicted ?? '--')}%</div>
            <div style="font-size:0.78rem;color:#475569;">SpO2 راحة: ${_escapeHtml(pf.spo2_rest_percent ?? '--')}%</div>
          </div>
          <div style="padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;text-align:center;">
            <div style="font-size:0.8rem;color:#475569;">معيار PPF</div>
            <div style="font-size:1.15rem;font-weight:900;color:${prog.ppf_criteria_met ? '#dc2626' : '#059669'};">${prog.ppf_criteria_met ? 'متصاعد (PPF)' : 'مستقر حالياً'}</div>
            <div style="font-size:0.78rem;color:#475569;">${_escapeHtml(prog.trajectory || '')}</div>
          </div>
        </div>

        ${renderFvcComparisonSvg({
          baselineFvcPercent: prog.fvc_baseline_percent,
          fvcPercent: pf.fvc_percent_predicted,
          dlcoPercent: pf.dlco_percent_predicted,
          absFvcDelta: prog.absolute_fvc_percent_change
        })}

        ${alerts.length ? `
          <div style="margin-top:14px;">
            <h3 style="color:#991b1b;margin:0 0 8px;">التنبيهات السريرية وسلامة مضادات التليف</h3>
            <ul style="margin:0;padding-right:20px;color:#1e293b;font-size:0.86rem;line-height:1.65;">
              ${alerts.map((a) => `<li><strong>[${_escapeHtml(a.severity)}]</strong> ${_escapeHtml(a.action_ar || a.code)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;padding:16px;margin-top:16px;">
          <h3 style="color:#0f172a;margin:0 0 8px;">قرار استشاري الأمراض الصدرية ولجنة ILD MDT</h3>
          <p style="margin:4px 0;"><strong>خطة مضادات التليف المعتمدة:</strong> ${_escapeHtml(rev.approved_antifibrotic_plan)}</p>
          ${rev.oxygen_prescription_ar ? `<p style="margin:4px 0;"><strong>توصية الأكسجين المنزلي:</strong> ${_escapeHtml(rev.oxygen_prescription_ar)}</p>` : ''}
          ${rev.mdt_notes_ar ? `<p style="margin:4px 0;"><strong>ملاحظات لجنة التليف الرئوي:</strong> ${_escapeHtml(rev.mdt_notes_ar)}</p>` : ''}
          <p style="margin:4px 0;"><strong>موعد إعادة قياس FVC القادم:</strong> بعد <strong>${_escapeHtml(rev.next_fvc_retest_months || 3)} أشهر</strong>.</p>
        </div>

        <div class="hv-pf-signature-box">
          <div><strong>الطبيب الاستشاري:</strong> ${_escapeHtml(rev.reviewer_name)} (${_escapeHtml(rev.specialist_role)}) • <strong>رقم قيد النقابة:</strong> ${_escapeHtml(rev.license_number)}</div>
          <div style="margin-top:4px;word-break:break-all;color:#475569;"><strong>التوقيع الرقمي (${_escapeHtml(sig.algorithm || 'HMAC-SHA256')}):</strong> <code>${_escapeHtml(sig.hash || '')}</code></div>
          <div style="margin-top:6px;font-size:0.78rem;color:#64748b;">${_escapeHtml(report.legal_compliance && report.legal_compliance.statutory_disclaimer_ar)}</div>
        </div>
      </div>
    `;
  }

  const PulmonaryFibrosisUI = {
    URGENCY_META,
    getUrgencyMeta,
    computeLivePulmonaryPreview,
    renderFvcComparisonSvg,
    renderProbabilitiesSvg,
    renderXaiHtml,
    renderCertifiedReportHtml
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PulmonaryFibrosisUI };
  } else {
    global.PulmonaryFibrosisUI = PulmonaryFibrosisUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
