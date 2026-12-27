/**
 * Health Vibe AI - Respiratory review workspace (#137, #139, #147-#150, #158-#173, #180-#185, #211-#250)
 *
 * Doctor: patient banner, risk breakdown, vitals comparison, editor, snippets, release.
 * Admin: model evidence, drift, doctor agreement, printable validation report.
 * Patient: five-question check-in. Patients never receive model numbers.
 * Values that were not recorded are shown as "not recorded", never guessed.
 */
(function (global) {
  "use strict";
  const HV = (global.HealthVibes = global.HealthVibes || {});
  const isEn = () => global.i18n?.currentLanguage === "en";
  const t = (ar, en) => (isEn() ? en : ar);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[ch]));
  const $ = id => document.getElementById(id);
  const none = () => `<span class="rw-none">${t("غير مسجل", "Not recorded")}</span>`;
  const show = (v, unit = "") => (v === null || v === undefined || v === "" ? none() : `<bdo dir="ltr">${esc(v)}${unit}</bdo>`);
  const TIER = { normal: ["عادية", "Routine", "ok"], high: ["أولوية عالية", "High", "pending"], urgent: ["عاجلة", "Urgent", "danger"] };
  const tierPill = k => (TIER[k] ? `<span class="pill ${TIER[k][2]}">${t(TIER[k][0], TIER[k][1])}</span>` : none());
  const WORDS = {
    male: ["ذكر", "Male"], female: ["أنثى", "Female"], current: ["مدخن حالياً", "Current smoker"], former: ["مدخن سابق", "Former smoker"], never: ["غير مدخن", "Never smoked"],
    improving: ["تحسّن", "Improving"], stable: ["مستقر", "Stable"], worsening: ["تدهور", "Worsening"], no_previous: ["أول تقييم", "First assessment"], not_comparable: ["لا توجد قياسات للمقارنة", "Nothing to compare"],
    spo2: ["الأكسجين", "SpO2"], respiratoryRate: ["معدل التنفس", "Respiratory rate"], temperature: ["الحرارة", "Temperature"], age: ["العمر", "Age"],
    mild: ["بسيطة", "Mild"], moderate: ["متوسطة", "Moderate"], severe: ["شديدة", "Severe"], life_threatening: ["مهددة للحياة", "Life-threatening"],
    low: ["منخفض", "Low"], insufficient_data: ["البيانات غير كافية", "Not enough data"]
  };
  const word = k => (WORDS[k] ? t(...WORDS[k]) : esc(k));
  let current = null;

  function shell(c, { note = "", medications = "", recommendations = "", locked = false } = {}) {
    const off = locked ? "disabled" : "";
    return `
      <section class="rw" id="respiratoryWorkspace" data-case-id="${esc(c.id)}">
        <div id="rwAnalysis" aria-live="polite"><p class="rw-none">${t("جاري تحميل التحليل...", "Loading analysis...")}</p></div>
        <section class="rw-card">
          <h4>${t("قرار الطبيب", "Doctor's decision")}</h4>
          ${locked ? `<p class="rw-note">${t("التقرير معتمد ومقفل، ولا يمكن تعديله.", "This report is approved and locked. It cannot be edited.")}</p>` : ""}
          <label for="doctorDiagnosisInput">${t("التشخيص والملاحظات السريرية", "Diagnosis and clinical notes")}</label>
          <textarea id="doctorDiagnosisInput" rows="3" dir="auto" ${off}>${esc(note)}</textarea>
          <label for="doctorMedicationsInput">${t("الأدوية (يكتبها الطبيب فقط)", "Medicines (written by the doctor only)")}</label>
          <textarea id="doctorMedicationsInput" rows="2" dir="auto" ${off}>${esc(medications)}</textarea>
          <label for="doctorRecommendationsInput">${t("التوصيات للمريض، كل توصية في سطر", "Recommendations for the patient, one per line")}</label>
          <div class="rw-tools" role="toolbar" aria-label="${t("أدوات التوصيات", "Recommendation tools")}">
            <button type="button" class="soft-button" data-rw="dir-rtl" ${off}>${t("عربي", "Arabic")}</button>
            <button type="button" class="soft-button" data-rw="dir-ltr" ${off}>English</button>
            <button type="button" class="soft-button" data-rw="number" ${off}>${t("ترقيم", "Number")}</button>
            <button type="button" class="soft-button" data-rw="template" ${off}>${t("أضف المسودة المقترحة", "Insert suggested draft")}</button>
            <span id="rwSnippets"></span>
          </div>
          <textarea id="doctorRecommendationsInput" rows="6" dir="auto" ${off}>${esc(recommendations)}</textarea>
          <input type="hidden" id="doctorNoteInput" value="${esc(note)}">
          <div class="rw-tools">
            <button type="button" class="solid-button" data-rw="approve" ${off}>${t("اعتماد وإرسال للمريض", "Approve and release")}</button>
            <small>${t("الاختصار: Ctrl + Enter", "Shortcut: Ctrl + Enter")}</small>
          </div>
        </section>
        <div id="rwExtra"></div>
      </section>`;
  }

  function banner(d) {
    const h = d.header;
    const wait = d.waiting?.minutes;
    return `<header class="rw-banner">
      <strong>${h.name ? esc(h.name) : none()}</strong>
      <span>${t("العمر", "Age")}: ${show(h.age)}</span>
      <span>${t("الجنس", "Sex")}: ${h.sex ? word(h.sex) : none()}</span>
      <span>${t("التدخين", "Smoking")}: ${h.smoking ? word(h.smoking) : none()}</span>
      <span class="${h.allergies ? "rw-alert" : ""}">${t("حساسية الأدوية", "Drug allergies")}: ${h.allergies ? esc(h.allergies) : none()}</span>
      <span>${t("أمراض مزمنة", "Chronic conditions")}: ${h.chronic ? esc(h.chronic) : none()}</span>
      ${wait === null || wait === undefined || d.locked ? "" : `<span class="pill ${d.waiting.breached ? "danger" : "ok"}">${t("انتظار", "Waiting")} ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, "0")}${d.waiting.breached ? t(" - تجاوز ساعتين", " - over 2 hours") : ""}</span>`}
    </header>`;
  }

  function factorBars(list) {
    const max = Math.max(...list.map(f => Math.abs(f.contribution)), 0.001);
    return `<div class="rw-bars" role="img" aria-label="${t("تأثير كل عامل على تقدير الخطورة", "Effect of each factor on the risk estimate")}">${list.map(f => `
      <div class="rw-bar"><span>${esc(t(f.labelAr, f.labelEn))}</span><i class="${f.contribution > 0 ? "up" : "down"}" style="width:${Math.max(3, Math.round(100 * Math.abs(f.contribution) / max))}%"></i><b>${f.contribution > 0 ? t("يرفع", "raises") : t("يخفض", "lowers")}</b></div>`).join("")}</div>`;
  }

  function comparison(a) {
    const rows = [{ label: t("الحالي", "Current"), ...a.current }, ...a.history.map(h => ({ label: new Date(h.at).toLocaleDateString(isEn() ? "en-GB" : "ar-EG"), ...h }))];
    return `<table class="rw-table"><thead><tr><th>${t("التقييم", "Assessment")}</th><th>SpO2</th><th>${t("معدل التنفس", "Resp. rate")}</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.label)}</td><td>${show(r.spo2, "%")}</td><td>${show(r.respiratoryRate)}</td></tr>`).join("")}</tbody></table>
      <p>${t("الاتجاه", "Trend")}: <strong>${word(a.trend.trend)}</strong></p>`;
  }

  function analysisHtml(d) {
    const a = d.analysis;
    const p = a.prediction;
    const missing = a.missingVitals.map(word).join(t("، ", ", "));
    return `${banner(d)}
      ${d.readOnly ? `<p class="rw-note">${t("طُلب رأيك كاستشاري. العرض للقراءة فقط.", "You were asked for a second opinion. Read-only view.")}<br>${esc(d.opinionQuestion)}</p>` : ""}
      ${a.redFlags.length ? `<div class="rw-flags" role="alert"><strong>${t("علامات خطر", "Red flags")}</strong><ul>${a.redFlags.map(f => `<li>${esc(t(f.ar, f.en))}</li>`).join("")}</ul></div>` : ""}
      ${a.current.spo2 === null ? `<p class="rw-note"><span class="pill pending">${t("تم التقييم بدون قياس الأكسجين", "Assessed without SpO2")}</span></p>` : ""}
      <p class="rw-summary" dir="ltr">${esc(a.summary)}</p>
      <div class="rw-grid">
        <section class="rw-card"><h4>${t("تقدير الخطورة", "Risk estimate")}</h4>
          <p>${t("الأولوية المقترحة", "Suggested priority")}: ${tierPill(a.hybrid.tier)}${a.hybrid.raisedByGuardrail ? ` <small>${t("رفعتها علامة خطر", "Raised by a red flag")}</small>` : ""}</p>
          ${p ? `<p>${t("درجة النموذج", "Model score")}: <strong>${p.risk_score}/100</strong> ${tierPill(p.risk_class)}</p>
          <p>${t("الثقة الإحصائية", "Statistical confidence")}: <strong>${Math.round(a.confidence.confidence * 100)}%</strong>${missing ? ` <small>${t("خُفضت لنقص", "Lowered, missing")}: ${missing}</small>` : ""}</p>
          <p>${t("اكتمال البيانات", "Data completeness")}: <strong>${a.completeness.percent}%</strong></p>
          <p><small>${t("إصدار النموذج", "Model version")}: ${esc(p.model_version)}${p.submodel === "symptoms_only" ? t(" (بدون قياسات حيوية)", " (without vital signs)") : ""}</small></p>
          <p class="rw-warn">${t("النموذج متدرّب على بيانات صناعية ولم يُعتمد سريرياً. القرار للطبيب.", "The model was trained on synthetic data and is not clinically validated. The decision is yours.")}</p>`
      : `<p class="rw-warn">${t("خدمة النموذج غير متاحة. الأولوية هنا من القواعد وعلامات الخطر فقط.", "The model service is unavailable. This priority uses rules and red flags only.")}</p>`}
        </section>
        <section class="rw-card"><h4>${t("مقارنة بآخر 3 تقييمات", "Last 3 assessments")}</h4>${comparison(a)}</section>
        ${p?.contributions?.length ? `<section class="rw-card"><h4>${t("العوامل المؤثرة", "Contributing factors")}</h4>${factorBars(p.contributions)}</section>` : ""}
        <section class="rw-card"><h4>${t("مقاييس داعمة", "Supporting scales")}</h4>
          <p>${t("شدة نوبة الربو", "Asthma attack severity")}: ${a.asthma.applicable ? `<strong>${word(a.asthma.grade)}</strong>` : t("لا ينطبق", "Not applicable")}</p>
          <p>CURB-65: ${!a.curb65.applicable || a.curb65.missing.length === 5 ? none() : `<strong>${a.curb65.isComplete ? "" : "≥ "}${a.curb65.minimumScore}</strong>`}${a.curb65.missing.length ? ` <small>${t("من البنود المتاحة فقط", "from available items only")}</small>` : ""}</p>
          <p>${t("التخصص المقترح", "Suggested specialty")}: ${esc(t(a.recommendations.specialty.ar, a.recommendations.specialty.en))}</p>
          <p><small>${t("المراجع", "References")}: ${a.recommendations.references.map(r => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.id)}</a>`).join(", ")}</small></p>
        </section>
      </div>`;
  }

  function extraHtml(d) {
    const opinions = (d.secondOpinions || []).map(o => `<li><strong>${esc(o.consultantName)}</strong>: ${esc(o.question)}<br>${o.answer ? esc(o.answer) : t("بانتظار الرد", "Awaiting answer")}</li>`).join("");
    const checks = (d.checkIns || []).map(c => `<li>${t("اليوم", "Day")} ${esc(c.day)}: ${word(c.trend)}</li>`).join("");
    if (d.readOnly) return `<section class="rw-card"><label for="rwAnswer">${t("ردك كاستشاري", "Your opinion")}</label><textarea id="rwAnswer" rows="3" dir="auto"></textarea><button type="button" class="solid-button" data-rw="answer">${t("إرسال الرأي", "Send opinion")}</button></section>`;
    return `
      ${checks ? `<section class="rw-card"><h4>${t("متابعة المريض", "Patient check-ins")}</h4><ul>${checks}</ul></section>` : ""}
      ${opinions ? `<section class="rw-card"><h4>${t("الرأي الثاني", "Second opinion")}</h4><ul>${opinions}</ul></section>` : ""}
      ${d.locked || !d.online ? "" : `
      <details class="rw-card"><summary>${t("تعديل الأولوية المقترحة", "Change the suggested priority")}</summary>
        <select id="rwTier" aria-label="${t("الأولوية", "Priority")}">${Object.keys(TIER).map(k => `<option value="${k}" ${k === d.analysis.hybrid.tier ? "selected" : ""}>${t(TIER[k][0], TIER[k][1])}</option>`).join("")}</select>
        <textarea id="rwTierReason" rows="2" dir="auto" placeholder="${t("السبب السريري، 15 حرفاً على الأقل", "Clinical reason, at least 15 characters")}"></textarea>
        <button type="button" class="soft-button" data-rw="override">${t("حفظ التعديل", "Save change")}</button></details>
      <details class="rw-card"><summary>${t("طلب رأي استشاري ثانٍ", "Request a second opinion")}</summary>
        <input id="rwConsultant" inputmode="numeric" placeholder="${t("رقم قيد الاستشاري بالنقابة", "Consultant syndicate number")}">
        <textarea id="rwQuestion" rows="2" dir="auto" placeholder="${t("سؤالك للاستشاري", "Your question")}"></textarea>
        <button type="button" class="soft-button" data-rw="opinion">${t("إرسال الطلب", "Send request")}</button></details>`}`;
  }

  /** Local rules-only view, used when the server is unreachable. */
  function offline(c, all) {
    const core = HV.RespiratoryCore;
    const full = core.analyzeCase({ ...c, mlAssessment: null }, all);
    const f = full.features;
    return { online: false, locked: ["approved", "closed"].includes(c.status), snippets: [], waiting: core.waitingInfo(core.submittedAt(c)),
      header: { name: c.patientName || c.name || null, age: f.age, sex: f.sex, smoking: f.smokingStatus === "unknown" ? null : f.smokingStatus, allergies: c.drugAllergies || null, chronic: c.chronicConditions || null },
      analysis: { ...full, prediction: null, current: { spo2: f.spo2, respiratoryRate: f.respiratoryRate } } };
  }

  async function load(c, all = []) {
    const root = $("respiratoryWorkspace");
    if (!root) return;
    let data;
    try {
      data = { ...(await global.callBackend(`/api/respiratory/cases/${encodeURIComponent(c.id)}`)), online: true };
    } catch (err) {
      data = offline(c, all);
    }
    if ($("respiratoryWorkspace") !== root) return; // another case was opened meanwhile
    current = { c, data };
    $("rwAnalysis").innerHTML = analysisHtml(data);
    $("rwExtra").innerHTML = extraHtml(data);
    $("rwSnippets").innerHTML = data.locked ? "" : (data.snippets || []).map(s => `<button type="button" class="soft-button" data-rw="snippet" data-id="${esc(s.id)}">+ ${esc(t(s.titleAr, s.titleEn))}</button>`).join("");
  }

  function append(lines) {
    const box = $("doctorRecommendationsInput");
    if (!box || box.disabled) return;
    const have = box.value.split("\n").map(x => x.trim()).filter(Boolean);
    box.value = [...have, ...lines.filter(x => !have.includes(x))].join("\n");
    box.dispatchEvent(new Event("input", { bubbles: true }));
    box.focus();
  }
  const english = () => ($("doctorRecommendationsInput")?.dir === "ltr" ? true : $("doctorRecommendationsInput")?.dir === "rtl" ? false : isEn());

  async function send(path, body, done) {
    try {
      await global.callBackend(path, { method: "POST", body: JSON.stringify(body) });
      global.showToast?.(done);
      if (current) await load(current.c);
    } catch (err) {
      global.showToast?.(err.message || t("تعذر الحفظ", "Could not save"));
    }
  }

  async function approve() {
    const diagnosis = $("doctorDiagnosisInput"), recs = $("doctorRecommendationsInput");
    if (!diagnosis || diagnosis.disabled) return;
    const empty = [diagnosis, recs].find(x => !x.value.trim());
    if (empty) {
      global.showToast?.(t("اكتب التشخيص وتوصية واحدة على الأقل قبل الاعتماد.", "Write a diagnosis and at least one recommendation before approving."));
      empty.focus();
      return;
    }
    await global.generateAndApproveReport(current?.c.id || $("respiratoryWorkspace").dataset.caseId);
  }

  function onClick(event) {
    const button = event.target.closest("[data-rw]");
    if (!button) return;
    const id = $("respiratoryWorkspace")?.dataset.caseId;
    const url = `/api/respiratory/cases/${encodeURIComponent(id)}`;
    const box = $("doctorRecommendationsInput");
    const actions = {
      "dir-rtl": () => { box.dir = "rtl"; box.focus(); },
      "dir-ltr": () => { box.dir = "ltr"; box.focus(); },
      number: () => { box.value = box.value.split("\n").filter(x => x.trim()).map((x, i) => `${i + 1}. ${x.replace(/^\s*(\d+\.|[-•])\s*/, "")}`).join("\n"); box.dispatchEvent(new Event("input", { bubbles: true })); },
      template: () => { const r = current?.data.analysis.recommendations; if (r) append(english() ? r.en : r.ar); },
      snippet: () => { const s = current?.data.snippets.find(x => x.id === button.dataset.id); if (s) append([english() ? s.en : s.ar]); },
      approve,
      override: () => send(`${url}/override`, { tier: $("rwTier").value, reason: $("rwTierReason").value }, t("تم حفظ تعديل الأولوية.", "Priority change saved.")),
      opinion: () => send(`${url}/second-opinion`, { syndicateNumber: $("rwConsultant").value, question: $("rwQuestion").value }, t("تم إرسال طلب الرأي الثاني.", "Second opinion requested.")),
      answer: () => send(`${url}/second-opinion/answer`, { answer: $("rwAnswer").value }, t("تم إرسال رأيك.", "Opinion sent.")),
      consult: () => openConsult(button.dataset.id),
      demo: () => openDemo(button.dataset.id),
      print: printReport,
      checkin: () => submitCheckIn(button)
    };
    actions[button.dataset.rw]?.();
  }

  // ------------------------------------------------ consultant and demo tools --
  let demos = [];
  async function renderTools() {
    const host = $("respiratoryDoctorTools");
    if (!host) return;
    const [opinions, demo] = await Promise.all(["/api/respiratory/second-opinions", "/api/respiratory/demo"].map(p => global.callBackend(p).catch(() => ({}))));
    demos = demo.demos || [];
    const open = (opinions.requests || []).filter(r => r.status === "requested");
    host.innerHTML = `
      ${open.length ? `<section class="rw-card"><h4>${t("مطلوب رأيك كاستشاري", "Your opinion is requested")}</h4>${open.map(r => `<button type="button" class="soft-button" data-rw="consult" data-id="${esc(r.caseId)}">${esc(r.question.slice(0, 80))}</button>`).join("")}</section>` : ""}
      ${demos.length ? `<details class="rw-card"><summary>${t("سيناريوهات تجريبية (ليست لمرضى حقيقيين)", "Demo scenarios (not real patients)")}</summary><div class="rw-tools">${demos.map(d => `<button type="button" class="soft-button" data-rw="demo" data-id="${esc(d.id)}">${esc(t(d.titleAr, d.titleEn))}</button>`).join("")}</div><div id="rwDemo"></div></details>` : ""}`;
  }
  function openDemo(id) {
    const d = demos.find(x => x.id === id);
    if (d) $("rwDemo").innerHTML = `<p class="rw-warn">${t("بيانات تجريبية", "Demo data")}</p>${analysisHtml({ ...d, locked: true, readOnly: false })}`;
  }
  async function openConsult(caseId) {
    const panel = $("doctorReviewPanel");
    if (!panel) return;
    panel.style.display = "block";
    panel.innerHTML = `<section class="rw" id="respiratoryWorkspace" data-case-id="${esc(caseId)}"><div id="rwAnalysis"></div><span id="rwSnippets" hidden></span><div id="rwExtra"></div></section>`;
    await load({ id: caseId });
  }

  // ------------------------------------------------------------------- admin --
  let adminData = null;
  function evidence(d) {
    const e = d.evaluation;
    const row = (name, m) => `<tr><td>${name}</td>${[m.urgent_sensitivity, m.urgent_specificity, m.urgent_precision, m.urgent_f1, m.urgent_auc].map(v => `<td>${v === null ? "-" : v.toFixed(3)}</td>`).join("")}<td>${m.urgent_sensitivity_ci95?.join(" - ") || "-"}</td><td>${m.n}</td></tr>`;
    return `<p class="rw-warn">${t("كل الأرقام دي على بيانات صناعية، ولا تثبت أداء النموذج على مرضى حقيقيين.", "All figures come from synthetic data and do not show performance on real patients.")}</p>
      <p>${t("الإصدار", "Version")}: <strong>${esc(e.version)}</strong> - ${t("بيانات التدريب", "Training records")}: ${e.data.train.n} - <small dir="ltr">SHA-256 ${esc(d.modelSha256.slice(0, 16))}…</small></p>
      <div class="rw-scroll"><table class="rw-table" dir="ltr"><thead><tr><th>Model</th><th>Sensitivity</th><th>Specificity</th><th>Precision</th><th>F1</th><th>AUC</th><th>Sensitivity 95% CI</th><th>n</th></tr></thead>
      <tbody>${row("Full (test)", e.test.full)}${row("Without vitals (test)", e.test.symptoms_only)}${Object.entries(e.baselines).map(([k, m]) => row(`${esc(k)} (CV)`, m)).join("")}</tbody></table></div>
      <div class="rw-grid"><img src="${d.images.roc}" alt="${t("منحنى ROC", "ROC curve")}"><img src="${d.images.confusion}" alt="${t("مصفوفة الالتباس", "Confusion matrix")}"></div>`;
  }
  async function renderAdmin() {
    const host = $("respiratoryAdminPanel");
    if (!host) return;
    try {
      adminData = await global.callBackend("/api/respiratory/admin/summary");
      if (!adminData?.evaluation?.test?.full) throw new Error("No model report");
    } catch (err) {
      host.innerHTML = `<p class="rw-none">${t("تقرير النموذج غير متاح الآن.", "The model report is unavailable right now.")}</p>`;
      return;
    }
    const d = adminData;
    const full = d.evaluation.test.full;
    const cells = { Sensitivity: full.urgent_sensitivity, Specificity: full.urgent_specificity, Precision: full.urgent_precision, Auc: full.urgent_auc };
    Object.entries(cells).forEach(([k, v]) => { if ($(`adminAiStaged${k}`)) $(`adminAiStaged${k}`).textContent = v.toFixed(3); });
    if ($("adminAiStagedConcordance")) $("adminAiStagedConcordance").textContent = d.agreement.rate === null ? t("غير مقاس", "Not measured") : `${d.agreement.rate}%`;
    if ($("adminAiStagedLatency")) $("adminAiStagedLatency").textContent = d.latency.p95 === null ? t("غير مقاس", "Not measured") : `${d.latency.p95} ms`;
    host.innerHTML = `<h3>${t("نموذج فرز الحالات التنفسية", "Respiratory triage model")}</h3>${evidence(d)}
      <div class="rw-grid">
        <section class="rw-card"><h4>${t("اتفاق الأطباء مع الاقتراح", "Doctor agreement")}</h4><p>${d.agreement.rate === null ? t("لا توجد حالات معتمدة بعد", "No approved cases yet") : `<strong>${d.agreement.rate}%</strong> (${d.agreement.agreed}/${d.agreement.decided})`}</p>
          <p>${t("زمن الحساب (95%)", "Inference time (p95)")}: ${d.latency.p95 === null ? none() : `${d.latency.p95} ms`}</p></section>
        <section class="rw-card"><h4>${t("انحراف البيانات عن التدريب", "Drift from training data")}</h4><ul>${d.drift.map(x => `<li><bdo dir="ltr">${esc(x.feature)}</bdo>: ${word(x.level)}${x.psi === null ? "" : ` (${x.psi})`}</li>`).join("")}</ul></section>
      </div>
      <button type="button" class="solid-button" data-rw="print">${t("تصدير التقرير PDF", "Export report as PDF")}</button>`;
  }
  function printReport() {
    const w = global.open("", "_blank");
    if (!w) { global.showToast?.(t("اسمح بالنوافذ المنبثقة ثم أعد المحاولة.", "Allow pop-ups and try again.")); return; }
    w.document.write(`<!DOCTYPE html><html lang="${isEn() ? "en" : "ar"}" dir="${isEn() ? "ltr" : "rtl"}"><head><meta charset="utf-8"><title>${esc(adminData.evaluation.version)}</title><style>body{font-family:Tahoma,Arial,sans-serif;margin:24px;color:#12102d}table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #d3d2e4;padding:6px}img{max-width:48%}.rw-warn{font-weight:700}</style></head><body><h1>${t("تقرير تقييم النموذج", "Model evaluation report")}</h1>${evidence(adminData)}</body></html>`);
    w.document.close();
    global.setTimeout(() => { w.focus(); w.print(); }, 400);
  }

  // --------------------------------------------------------- patient check-in --
  const QUESTIONS = { breathing: ["تنفسك مقارنة بيوم التقييم؟", "Your breathing compared with the assessment day?"], cough: ["الكحة؟", "Your cough?"], fever: ["الحرارة؟", "Your fever?"], sleep: ["نومك بسبب الأعراض؟", "Your sleep?"], planFollowed: ["التزمت بتوصيات الطبيب؟", "Did you follow the doctor's advice?"] };
  async function renderCheckIn() {
    const host = $("respiratoryCheckIn");
    if (!host) return;
    host.innerHTML = "";
    const { due = [] } = await global.callBackend("/api/respiratory/check-ins/due").catch(() => ({}));
    if (!due.length) return;
    const option = (v, ar, en) => `<option value="${v}">${t(ar, en)}</option>`;
    host.innerHTML = `<section class="rw-card"><h3>${t("اطمئنان سريع: 5 أسئلة", "Quick check-in: 5 questions")}</h3>
      ${Object.entries(QUESTIONS).map(([k, q]) => `<label for="rwq_${k}">${t(...q)}</label><select id="rwq_${k}">${option("", "اختر", "Choose")}${k === "planFollowed" ? option("yes", "نعم", "Yes") + option("no", "لا", "No") : option("better", "أحسن", "Better") + option("same", "زي ما هو", "The same") + option("worse", "أسوأ", "Worse")}</select>`).join("")}
      <button type="button" class="solid-button" data-rw="checkin" data-id="${esc(due[0].caseId)}" data-day="${due[0].day}">${t("إرسال", "Send")}</button></section>`;
  }
  async function submitCheckIn(button) {
    const answers = Object.fromEntries(Object.keys(QUESTIONS).map(k => [k, $(`rwq_${k}`).value]));
    try {
      const r = await global.callBackend("/api/respiratory/check-ins", { method: "POST", body: JSON.stringify({ caseId: button.dataset.id, day: Number(button.dataset.day), answers }) });
      $("respiratoryCheckIn").innerHTML = `<section class="rw-card"><p>${r.needsFullAssessment ? t("أعراضك زادت. ابدأ تقييماً جديداً الآن. لو ضيق التنفس شديد اتصل بالإسعاف 123 فوراً.", "Your symptoms are worse. Start a new assessment now. If breathing is very difficult, call an ambulance (123) at once.") : t("شكراً، وصلت إجاباتك لطبيبك.", "Thank you. Your doctor has your answers.")}</p></section>`;
    } catch (err) {
      global.showToast?.(t("أجب عن الأسئلة الخمسة كلها.", "Please answer all five questions."));
    }
  }

  document.addEventListener("click", onClick);
  document.addEventListener("keydown", event => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.repeat && $("respiratoryWorkspace")?.contains(document.activeElement)) {
      event.preventDefault();
      approve();
    }
  });
  HV.RespiratoryWorkspace = { shell, load, approve, renderTools, renderAdmin, renderCheckIn };
})(window);
