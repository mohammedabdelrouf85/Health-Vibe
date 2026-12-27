/**
 * Health Vibe AI - Anticoagulation INR & D-Dimer Pure UI Helpers & SVG Visualizers
 * File: app/modules/anticoagulation-inr/anticoagulation-inr-ui.js
 */

(function (global) {
  'use strict';

  const TARGETS = {
    afib_stroke_prevention: { min: 2.0, max: 3.0 },
    dvt_pe_treatment_or_prevention: { min: 2.0, max: 3.0 },
    mechanical_aortic_valve: { min: 2.0, max: 3.0 },
    mechanical_mitral_valve: { min: 2.5, max: 3.5 },
    antiphospholipid_syndrome_aps: { min: 2.0, max: 3.0 },
    post_vte_d_dimer_surveillance: { min: 0.8, max: 1.2 }
  };

  const ZONE_META = {
    IN_THERAPEUTIC_RANGE: { label_ar: 'في النطاق الآمن المثالي', color: '#10b981', bg: '#ecfdf5' },
    SUBTHERAPEUTIC_BELOW_TARGET: { label_ar: 'أقل من النطاق الآمن — تنبيه للطبيب', color: '#f59e0b', bg: '#fffbeb' },
    CRITICAL_SUBTHERAPEUTIC: { label_ar: 'انخفاض حاد (<1.5) — خطر تجلط عالٍ', color: '#dc2626', bg: '#fef2f2' },
    SUPRATHERAPEUTIC_MILD: { label_ar: 'أعلى قليلاً من النطاق الآمن', color: '#f97316', bg: '#fff7ed' },
    SUPRATHERAPEUTIC_HIGH_BLEED_RISK: { label_ar: 'ارتفاع مفرط (>4.5) — خطر نزيف عالٍ', color: '#dc2626', bg: '#fef2f2' },
    CRITICAL_PANIC_INR_EMERGENCY_123: { label_ar: '🚨 طوارئ 123 (INR >= 9.0 أو نزيف شديد)', color: '#7f1d1d', bg: '#fee2e2' },
    NOT_APPLICABLE_NON_WARFARIN: { label_ar: 'متابعة D-Dimer (بدون وارفارين)', color: '#0284c7', bg: '#f0f9ff' }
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

  function getZoneMeta(status) {
    return ZONE_META[status] || ZONE_META.IN_THERAPEUTIC_RANGE;
  }

  function computeLiveInrPreview(d = {}) {
    const age = Number(d.age || 60);
    const ind = String(d.indication || 'afib_stroke_prevention').toLowerCase();
    const base = TARGETS[ind] || TARGETS.afib_stroke_prevention;
    const tMin = d.target_inr_min !== undefined && d.target_inr_min !== '' ? Number(d.target_inr_min) : base.min;
    const tMax = d.target_inr_max !== undefined && d.target_inr_max !== '' ? Number(d.target_inr_max) : base.max;
    const inr = d.inr !== undefined && d.inr !== '' ? Number(d.inr) : null;
    const dd = d.d_dimer_ng_ml !== undefined && d.d_dimer_ng_ml !== '' ? Number(d.d_dimer_ng_ml) : null;
    const ddCutoff = age > 50 ? age * 10 : 500;
    const emgBleed = Boolean(d.active_major_bleeding || d.intracranial_bleed_red_flags);

    let status = 'NOT_APPLICABLE_NON_WARFARIN';
    if (inr !== null) {
      if (emgBleed || inr >= 9.0) status = 'CRITICAL_PANIC_INR_EMERGENCY_123';
      else if (inr < 1.5) status = 'CRITICAL_SUBTHERAPEUTIC';
      else if (inr < tMin) status = 'SUBTHERAPEUTIC_BELOW_TARGET';
      else if (inr <= tMax) status = 'IN_THERAPEUTIC_RANGE';
      else if (inr <= 4.5) status = 'SUPRATHERAPEUTIC_MILD';
      else status = 'SUPRATHERAPEUTIC_HIGH_BLEED_RISK';
    }

    return {
      inr,
      targetMin: tMin,
      targetMax: tMax,
      status,
      zoneMeta: getZoneMeta(status),
      ageAdjustedDDimerCutoff: ddCutoff,
      dDimerElevated: dd !== null && dd >= ddCutoff
    };
  }

  function renderInrSafeZoneSvg(inrValue, targetMin = 2.0, targetMax = 3.0) {
    const width = 460;
    const height = 104;
    const maxScale = 6.0;
    const xStart = 30;
    const trackW = 400;
    const toX = (val) => Math.round(xStart + (_clamp(val, 0.5, maxScale) / maxScale) * trackW);

    const safeX1 = toX(targetMin);
    const safeX2 = toX(targetMax);
    const safeW = Math.max(20, safeX2 - safeX1);
    const markerX = inrValue !== null && inrValue !== undefined ? toX(inrValue) : null;
    const inSafe = inrValue !== null && inrValue >= targetMin && inrValue <= targetMax;
    const dotColor = inSafe ? '#10b981' : (inrValue >= 4.5 || inrValue < 1.5 ? '#dc2626' : '#f59e0b');

    return `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="مؤشر النطاق الآمن لتحليل INR" xmlns="http://www.w3.org/2000/svg">
        <rect x="${xStart}" y="38" width="${trackW}" height="18" rx="9" fill="#fee2e2"></rect>
        <rect x="${safeX1}" y="34" width="${safeW}" height="26" rx="8" fill="#10b981" fill-opacity="0.28" stroke="#10b981" stroke-width="2"></rect>
        <text x="${Math.round((safeX1 + safeX2) / 2)}" y="24" text-anchor="middle" font-size="12" font-weight="800" fill="#065f46">النطاق الآمن (${_escapeHtml(targetMin)} - ${_escapeHtml(targetMax)})</text>
        <text x="${xStart}" y="78" font-size="12" fill="#475569">0.5 (تجلط)</text>
        <text x="${xStart + trackW}" y="78" text-anchor="end" font-size="12" fill="#991b1b">6.0+ (نزيف)</text>
        ${markerX !== null ? `
          <circle cx="${markerX}" cy="47" r="10" fill="${dotColor}" stroke="#ffffff" stroke-width="3"></circle>
          <text x="${markerX}" y="94" text-anchor="middle" font-size="12" font-weight="900" fill="${dotColor}">INR = ${_escapeHtml(inrValue)}</text>
        ` : ''}
      </svg>
    `;
  }

  function renderProbabilitiesSvg(probs = {}) {
    const items = [
      { label: 'احتمال الحاجة لتدخل/تعديل جرعة فوري', pct: Math.round((probs.out_of_range_intervention_probability || 0) * 100), color: '#0284c7' },
      { label: 'خطر النزيف (INR مرتفع / NSAIDs)', pct: Math.round((probs.major_bleeding_risk_probability || 0) * 100), color: '#dc2626' },
      { label: 'خطر عودة التجلط (INR منخفض / D-Dimer)', pct: Math.round((probs.thromboembolic_breakthrough_probability || 0) * 100), color: '#f59e0b' }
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

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" role="img" aria-label="احتمالات متابعة السيولة المعايرة" xmlns="http://www.w3.org/2000/svg">${rows}</svg>`;
  }

  function renderXaiHtml(attributions = []) {
    return attributions.map((item) => {
      const pct = Math.round((item.importance_weight || 0) * 100);
      return `
        <div class="hv-inr-xai-row">
          <div class="hv-inr-xai-header">
            <span>${_escapeHtml(item.label_ar || item.feature)}</span>
            <span>${pct}%</span>
          </div>
          <div class="hv-inr-xai-track">
            <div class="hv-inr-xai-fill" style="width:${_clamp(pct, 4, 100)}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCertifiedReportHtml(report) {
    if (!report) return '<p>لا يوجد تقرير سيولة معتمد بعد.</p>';
    const meta = getZoneMeta(report.labs && report.labs.inr_zone_status);
    const adj = report.physician_adjustment || {};
    const sig = report.digital_signature || {};
    const ls = report.longitudinal_summary || {};
    const prof = report.regimen_profile || {};

    return `
      <div class="hv-inr-report-sheet" dir="rtl">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #e2e8f0;padding-bottom:14px;margin-bottom:16px;flex-wrap:wrap;gap:12px;">
          <div>
            <div style="font-size:0.8rem;font-weight:800;color:#0284c7;">HEALTH VIBE AI EGYPT — تقرير متابعة السيولة وجدول الجرعات المعتمد</div>
            <h2 style="margin:4px 0;font-size:1.35rem;color:#0f172a;">متابعة تحليل INR وD-Dimer وتعديل الجرعة الأسبوعية</h2>
            <div style="font-size:0.82rem;color:#475569;">رقم التقرير: <strong>${_escapeHtml(report.report_id)}</strong> • المريض: <strong>${_escapeHtml(report.patient_id)}</strong></div>
          </div>
          <div style="text-align:left;font-size:0.8rem;color:#475569;">
            <div>تاريخ الإصدار: ${_escapeHtml(report.issued_at)}</div>
            <div>النطاق الآمن الشخصي: <strong>${_escapeHtml(prof.target_inr_min)} - ${_escapeHtml(prof.target_inr_max)}</strong></div>
          </div>
        </div>

        <div style="padding:14px 16px;border-radius:12px;background:${meta.bg};border-right:6px solid ${meta.color};margin-bottom:16px;">
          <strong style="color:${meta.color};">● حالة INR الحالية (${_escapeHtml(report.labs && report.labs.inr)}): ${_escapeHtml(meta.label_ar)}</strong>
          <div style="font-size:0.84rem;color:#334155;margin-top:4px;">نسبة البقاء في النطاق الآمن (TTR): <strong>${ls.ttr_percent !== null && ls.ttr_percent !== undefined ? `${_escapeHtml(ls.ttr_percent)}%` : '--'}</strong> (${_escapeHtml(ls.ttr_quality_tier || '')})</div>
        </div>

        ${renderInrSafeZoneSvg(report.labs ? report.labs.inr : null, prof.target_inr_min, prof.target_inr_max)}

        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:14px;padding:16px;margin-top:16px;">
          <h3 style="color:#0f172a;margin:0 0 8px;">توجيه الطبيب المعتمد لتعديل جرعة السيولة</h3>
          <p style="margin:4px 0;"><strong>عدد الجرعات الموقوفة مؤقتاً (Hold):</strong> ${_escapeHtml(adj.hold_doses_count || 0)} جرعة</p>
          <p style="margin:4px 0;"><strong>الجرعة الأسبوعية المعتمدة للوارفارين:</strong> ${_escapeHtml(adj.approved_weekly_warfarin_dose_mg ?? '--')} ملجم/أسبوع</p>
          <p style="margin:4px 0;"><strong>موعد إعادة تحليل INR القادم:</strong> بعد <strong>${_escapeHtml(adj.next_inr_test_in_days || 14)} يوماً</strong></p>
          ${adj.dose_schedule_instructions_ar ? `<p style="margin:6px 0;"><strong>تعليمات الطبيب:</strong> ${_escapeHtml(adj.dose_schedule_instructions_ar)}</p>` : ''}
        </div>

        <div class="hv-inr-signature-box">
          <div><strong>الطبيب الاستشاري:</strong> ${_escapeHtml(adj.reviewer_name)} (${_escapeHtml(adj.specialist_role)}) • <strong>رقم قيد النقابة:</strong> ${_escapeHtml(adj.license_number)}</div>
          <div style="margin-top:4px;word-break:break-all;color:#475569;"><strong>التوقيع الرقمي (${_escapeHtml(sig.algorithm || 'HMAC-SHA256')}):</strong> <code>${_escapeHtml(sig.hash || '')}</code></div>
          <div style="margin-top:6px;font-size:0.78rem;color:#64748b;">${_escapeHtml(report.legal_compliance && report.legal_compliance.statutory_disclaimer_ar)}</div>
        </div>
      </div>
    `;
  }

  const AnticoagulationInrUI = {
    TARGETS,
    ZONE_META,
    getZoneMeta,
    computeLiveInrPreview,
    renderInrSafeZoneSvg,
    renderProbabilitiesSvg,
    renderXaiHtml,
    renderCertifiedReportHtml
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AnticoagulationInrUI };
  } else {
    global.AnticoagulationInrUI = AnticoagulationInrUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
