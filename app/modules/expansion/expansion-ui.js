/**
 * Health Vibe AI - "Specialty services" screen (#923-#999)
 *
 * One screen with tabs that depend on the role. A patient sends answers to a
 * doctor and sees a result only after the doctor approves it. Danger signs show
 * the ambulance number at once, before anything is sent.
 */
(function (root) {
  "use strict";
  const X = root.HealthVibes.Expansion, T = X.Tools;
  const ui = { tab: null, store: null, uid: null, signoffs: {}, moduleId: null, draft: {}, imported: {}, records: [], openId: null, rx: null, room: null, sessions: [], stopSessions: null, readings: null, device: null, seq: 0 };

  const en = () => document.documentElement.lang === "en";
  const L = (ar, english) => (en() ? english : ar);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const name = o => (en() ? o.en : o.ar);
  const mount = () => document.getElementById("expansionMount");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const day = v => { const t = v && ui.store ? ui.store.time(v) : Date.parse(v); return t ? new Date(t).toLocaleDateString(en() ? "en-GB" : "ar-EG", { year: "numeric", month: "short", day: "numeric" }) : ""; };
  const toast = (m, type) => root.showToast && root.showToast(m, type);
  const role = () => (typeof selectedRole !== "undefined" ? selectedRole : "patient");
  const isDemo = () => root._isDemoSession === true;
  const money = v => `${T.fromMinor(v)} ${L("ج.م", "EGP")}`;

  function connect() {
    const user = root.getActiveUser && root.getActiveUser();
    if (!user) return false;
    if (ui.uid === user.uid && ui.store) return true;
    leave();
    let backend;
    if (isDemo()) backend = root._expansionDemo || (root._expansionDemo = X.memoryBackend());
    else if (root.db && root.firebase) backend = X.firestoreBackend(root.db, () => root.firebase.firestore.FieldValue.serverTimestamp());
    else return false;
    Object.assign(ui, { uid: user.uid, draft: {}, imported: {}, records: [], openId: null, rx: null, readings: null, moduleId: null, tab: null });
    ui.store = X.createStore(backend, { uid: user.uid, name: (user.displayName || L("مستخدم", "User")).slice(0, 120) }, isDemo());
    return true;
  }

  // ── Small pieces ──────────────────────────────────────────────────────────
  const btn = (act, label, cls = "soft-button", data = "") => `<button type="button" class="${cls}" data-x="${act}" ${data}>${esc(label)}</button>`;
  const empty = text => `<p class="hvx-empty">${esc(text)}</p>`;
  const card = (title, body, extra = "") => `<section class="hvx-card ${extra}"><h3>${esc(title)}</h3>${body}</section>`;
  const TONE = { ok: ["طبيعي", "In range"], warn: ["انتبه", "Watch"], bad: ["خارج النطاق", "Out of range"] };
  const metrics = list => `<div class="hvx-metrics">${list.map(m => {
    const note = (en() ? m.noteEn : m.noteAr) || (m.tone ? L(...TONE[m.tone]) : "");
    return `<div class="hvx-metric ${m.tone ? `is-${esc(m.tone)}` : ""}"><span>${esc(name(m))}</span><strong dir="ltr">${m.value === null || m.value === undefined ? "--" : esc(m.value)} <small>${esc(m.unit)}</small></strong>${note ? `<em>${esc(note)}</em>` : ""}</div>`;
  }).join("")}</div>`;

  function input(f, value, prefix = "f") {
    const id = `hvx-${prefix}-${f.k}`;
    const label = `${esc(name(f))}${f.unit ? ` <small>(${esc(f.unit)})</small>` : ""}${f.req ? ' <b class="hvx-req" aria-hidden="true">*</b>' : ""}`;
    const attrs = `id="${id}" data-${prefix}="${f.k}" ${f.req ? 'aria-required="true"' : ""} aria-describedby="${id}-e"`;
    const error = `<span class="hvx-error" id="${id}-e"></span>`;
    if (f.type === "bool") {
      const v = value === true ? "yes" : value === false ? "no" : value || "unknown";
      return `<fieldset class="hvx-yn" id="${id}"><legend>${label}</legend>${[["yes", L("أيوه", "Yes")], ["no", L("لا", "No")], ["unknown", L("مش عارف", "Not sure")]].map(o => `<label><input type="radio" name="${id}" data-${prefix}="${f.k}" value="${o[0]}" ${v === o[0] ? "checked" : ""}><span>${esc(o[1])}</span></label>`).join("")}</fieldset>`;
    }
    const v = esc(value ?? "");
    if (f.type === "select") return `<div class="hvx-field"><label for="${id}">${label}</label><select ${attrs}><option value="">--</option>${f.options.map(o => `<option value="${o[0]}" ${value === o[0] ? "selected" : ""}>${esc(L(o[1], o[2]))}</option>`).join("")}</select>${error}</div>`;
    if (f.type === "text" && f.max > 200) return `<div class="hvx-field is-wide"><label for="${id}">${label}</label><textarea rows="3" maxlength="${f.max}" ${attrs}>${v}</textarea>${error}</div>`;
    const type = f.type === "date" ? "date" : "text";
    return `<div class="hvx-field"><label for="${id}">${label}</label><input type="${type}" ${f.type === "number" ? 'inputmode="decimal" dir="ltr"' : ""} ${f.max && f.type === "text" ? `maxlength="${f.max}"` : ""} value="${v}" ${attrs}>${error}</div>`;
  }
  const inputsOf = (box, prefix) => {
    const out = {};
    box.querySelectorAll(`[data-${prefix}]`).forEach(n => { if (n.type === "radio" && !n.checked) return; out[n.dataset[prefix]] = n.type === "checkbox" ? n.checked : n.value; });
    return out;
  };
  // Arabic digits typed on a phone keyboard are the same numbers.
  const latin = raw => Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === "string" ? v.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/٫/g, ".") : v]));
  function showErrors(box, prefix, fields, errors) {
    box.querySelectorAll(".hvx-error").forEach(n => { n.textContent = ""; });
    errors.forEach(e => {
      const f = fields.find(x => x.k === e.k), n = document.getElementById(`hvx-${prefix}-${e.k}-e`);
      if (n) n.textContent = e.code === "required" ? L("مطلوب", "Required") : e.code === "range" ? L(`لازم يكون من ${f.min} لـ ${f.max}`, `Must be between ${f.min} and ${f.max}`) : L("مش صحيح", "Not valid");
    });
    if (errors[0]) { const n = document.getElementById(`hvx-${prefix}-${errors[0].k}`); if (n) n.focus(); }
  }
  function valueText(f, v) {
    if (v === null || v === undefined) return L("مش معروف", "Not known");
    if (f.type === "bool") return v ? L("أيوه", "Yes") : L("لا", "No");
    if (f.type === "select") { const o = f.options.find(x => x[0] === v); return o ? L(o[1], o[2]) : v; }
    return `${v}${f.unit ? ` ${f.unit}` : ""}`;
  }
  const answers = (fields, values) => `<dl class="hvx-answers">${fields.filter(f => f.k !== "curve" && values && f.k in values).map(f => `<div><dt>${esc(name(f))}</dt><dd>${esc(valueText(f, values[f.k]))}</dd></div>`).join("")}</dl>`;
  function emergency(flags) {
    const urgent = flags.filter(f => f.tier === "urgent");
    if (!urgent.length) return "";
    const r = T.region(T.currentRegion());
    return `<div class="hvx-emergency" role="alert"><strong>${L("دي علامات خطر. ماتستناش رد الطبيب على الموقع.", "These are danger signs. Do not wait for a reply here.")}</strong><p>${urgent.map(f => esc(name(f))).join(" · ")}</p><a class="solid-button" href="tel:${r.ambulance}">${L("اتصل بالإسعاف", "Call an ambulance")} ${r.ambulance} (${esc(name(r))})</a><p>${L("أو روح أقرب طوارئ دلوقتي.", "Or go to the nearest emergency department now.")}</p></div>`;
  }

  /** Line of one value over time, from the person's own records. */
  const TREND = { ild: "fvcPct", inr: "inr", spirometry: "fev1", lipid: "totalChol", metabolic: "weightKg", "home-vitals": "spo2Rest", "cardio-risk": "sbp" };
  function trend(records, moduleId, patientId) {
    const k = TREND[moduleId], m = X.getModule(moduleId);
    if (!k) return "";
    const pts = records.filter(r => r.moduleId === moduleId && r.patientId === patientId && typeof r.inputs[k] === "number")
      .map(r => ({ t: Date.parse(r.inputs.testDate || r.inputs.fvcDate) || ui.store.time(r.createdAt), v: r.inputs[k] })).sort((a, b) => a.t - b.t);
    if (pts.length < 2) return "";
    const lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v)), t0 = pts[0].t, span = pts[pts.length - 1].t - t0 || 1;
    const xy = pts.map(p => [10 + (p.t - t0) / span * 280, 70 - (hi === lo ? 0.5 : (p.v - lo) / (hi - lo)) * 56]);
    const f = m.fields.find(x => x.k === k);
    return `<figure class="hvx-trend" dir="ltr"><svg viewBox="0 0 300 80" role="img" aria-label="${esc(`${name(f)}: ${pts.map(p => p.v).join(", ")}`)}"><polyline points="${xy.map(p => p.map(n => n.toFixed(1)).join(",")).join(" ")}"/>${xy.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5"/>`).join("")}</svg><figcaption dir="auto">${esc(name(f))}: ${esc(pts[0].v)} → ${esc(pts[pts.length - 1].v)} ${esc(f.unit)}</figcaption></figure>`;
  }

  // ── Services list and form ────────────────────────────────────────────────
  function services() {
    const m = ui.moduleId && X.getModule(ui.moduleId);
    if (m) return form(m);
    const group = (g, title) => `<h3 class="hvx-group">${title}</h3><div class="hvx-grid">${X.MODULES.filter(x => x.group === g).map(x => {
      const open = ui.store.isOpen(x, ui.signoffs);
      return `<button type="button" class="hvx-module" data-x="open-module" data-id="${x.info.id}"><span class="hvx-icon" aria-hidden="true">${x.icon}</span><strong>${esc(en() ? x.info.nameEn : x.info.nameAr)}</strong><small>${L("بيراجعها: ", "Reviewed by: ")}${esc(L(...x.specialty))}</small><span class="hvx-badge ${open ? "is-ok" : ""}">${open ? L("متاحة", "Open") : L("قيد اعتماد متخصص", "Awaiting specialist approval")}</span></button>`;
    }).join("")}</div>`;
    return group("service", L("خدمات متاحة", "Services")) + group("clinical", L("المتابعة الطبية", "Medical follow-up"));
  }
  const canTry = () => role() === "doctor" || role() === "super_admin";
  function form(m) {
    const open = ui.store.isOpen(m, ui.signoffs), trial = canTry();
    const title = en() ? m.info.nameEn : m.info.nameAr;
    const back = btn("back", L("رجوع للخدمات", "Back to services"), "soft-button");
    if (!open && !trial) return `${back}${card(title, `<p>${L("الخدمة دي جاهزة برمجيًا، ومستنية طبيب متخصص يعتمد أسئلتها وحدودها قبل ما المرضى يستخدموها.", "This service is built and waits for a specialist to approve its questions and limits before patients use it.")}</p><p>${L("التخصص المطلوب: ", "Specialty needed: ")}${esc(L(...m.specialty))}</p>`)}`;
    const values = { ...ui.imported, ...ui.draft[m.info.id] };
    const basic = m.fields.filter(f => f.type !== "bool"), yn = m.fields.filter(f => f.type === "bool");
    return `${back}<section class="hvx-card"><h3>${m.icon} ${esc(title)}</h3>
      ${trial ? `<p class="hvx-note">${L("وضع تجربة للمراجعة: مفيش حاجة هتتحفظ.", "Trial for reviewers: nothing is saved.")}</p>` : ""}
      ${m.limits ? `<p class="hvx-note">${esc(L(m.limits.ar, m.limits.en))}</p>` : ""}
      <div id="hvxForm" data-id="${m.info.id}"><div class="hvx-form">${basic.map(f => input(f, values[f.k])).join("")}</div>${yn.length ? `<div class="hvx-yns">${yn.map(f => input(f, values[f.k])).join("")}</div>` : ""}</div>
      <div id="hvxAlert" aria-live="assertive"></div>
      ${trial ? `${btn("try", L("احسب المسودة", "Work out the draft"), "solid-button")}<div id="hvxTry" aria-live="polite"></div>` : `
      <div class="hvx-field is-wide"><label for="hvxDoctor">${L("الطبيب اللي هيراجع", "Doctor who will review")} <b class="hvx-req" aria-hidden="true">*</b></label><select id="hvxDoctor"><option value="">${L("بنحمّل الدكاترة...", "Loading doctors...")}</option></select></div>
      <label class="hvx-check"><input type="checkbox" id="hvxConsent"><span>${L("موافق إن الإجابات دي تتحفظ ويشوفها الطبيب اللي اخترته.", "I agree that these answers are saved and seen by the doctor I chose.")}</span></label>
      ${btn("submit", L("ابعت للطبيب", "Send to the doctor"), "solid-button")}`}</section>`;
  }
  async function loadDoctors() {
    const sel = document.getElementById("hvxDoctor");
    if (!sel) return;
    let list = [];
    try { list = await ui.store.doctors(); } catch (_) { /* shown as an empty list */ }
    if (isDemo() && !list.length) list = [{ id: "demo_doctor_sandbox_001", name: L("طبيب تجريبي", "Demo doctor"), specialty: "" }];
    if (!document.body.contains(sel)) return;
    sel.innerHTML = list.length ? `<option value="">${L("اختار الطبيب", "Choose a doctor")}</option>${list.map(d => `<option value="${esc(d.id)}" data-name="${esc(d.name)}">${esc(d.name)}${d.specialty ? ` - ${esc(d.specialty)}` : ""}</option>`).join("")}`
      : `<option value="">${L("مفيش طبيب متاح دلوقتي", "No doctor is available now")}</option>`;
  }

  // ── Records ───────────────────────────────────────────────────────────────
  const STATUS = { submitted: ["مستني الطبيب", "Waiting for the doctor"], approved: ["معتمد", "Approved"], needs_info: ["محتاج معلومات", "Needs more information"] };
  function recordRow(r, who) {
    const m = X.getModule(r.moduleId);
    if (!m) return "";
    return `<button type="button" class="hvx-row" data-x="open-record" data-id="${esc(r.id)}"><span class="hvx-icon" aria-hidden="true">${m.icon}</span><span><strong>${esc(en() ? m.info.nameEn : m.info.nameAr)}</strong><small>${esc(who)} · ${esc(day(r.createdAt))}</small></span><span class="hvx-badge ${r.status === "approved" ? "is-ok" : r.urgent && r.status === "submitted" ? "is-bad" : ""}">${r.urgent && r.status === "submitted" ? L("عاجل", "Urgent") : esc(L(...STATUS[r.status]))}</span></button>`;
  }
  async function records() {
    ui.records = await ui.store.myRecords();
    const r = ui.records.find(x => x.id === ui.openId);
    if (r) return patientRecord(r);
    const rx = await ui.store.prescriptions(false);
    return card(L("طلباتي ونتائجي", "My requests and results"), ui.records.length ? ui.records.map(x => recordRow(x, x.doctorName)).join("") : empty(L("لسه مابعتش أي طلب.", "You have not sent a request yet.")))
      + card(L("روشتاتي", "My prescriptions"), rx.length ? rx.map(rxView).join("") : empty(L("مفيش روشتات.", "No prescriptions.")));
  }
  function patientRecord(r) {
    const m = X.getModule(r.moduleId), v = r.review;
    const flags = m.detectRedFlags(m.readFeatures(r.inputs));
    return `${btn("close-record", L("رجوع", "Back"))}${r.status !== "approved" ? emergency(flags) : ""}<section class="hvx-card" id="hvxPrint"><h3>${m.icon} ${esc(en() ? m.info.nameEn : m.info.nameAr)}</h3><p><span class="hvx-badge ${r.status === "approved" ? "is-ok" : ""}">${esc(L(...STATUS[r.status]))}</span> ${esc(r.doctorName)} · ${esc(day(r.updatedAt || r.createdAt))}</p>
      ${v ? `${v.metrics && v.metrics.length ? metrics(v.metrics) : ""}${m.reviewFields.length && v.values ? answers(m.reviewFields, v.values) : ""}<h4>${L("كلام الطبيب", "From the doctor")}</h4><p class="hvx-text">${esc(v.note)}</p>${r.status === "approved" && m.limits ? `<p class="hvx-note">${esc(L(m.limits.ar, m.limits.en))}</p>` : ""}` : `<p>${L("النتيجة هتظهر هنا بعد ما الطبيب يعتمدها.", "The result appears here once the doctor approves it.")}</p>`}
      ${trend(ui.records, r.moduleId, r.patientId)}<details><summary>${L("إجاباتي", "My answers")}</summary>${answers(m.fields, r.inputs)}</details></section>
      <div class="hvx-actions">${r.status === "approved" ? btn("print", L("اطبع", "Print")) : ""}${r.status === "submitted" ? btn("withdraw", L("اسحب الطلب", "Withdraw request"), "soft-button", `data-id="${esc(r.id)}"`) : ""}</div>`;
  }

  // ── Doctor ────────────────────────────────────────────────────────────────
  async function inbox() {
    ui.records = await ui.store.inbox();
    const r = ui.records.find(x => x.id === ui.openId);
    if (r) return doctorRecord(r);
    const mine = (await ui.store.myListing()) || {};
    const waiting = ui.records.filter(x => x.status === "submitted"), done = ui.records.filter(x => x.status !== "submitted");
    return card(L("استقبال الطلبات", "Receiving requests"), `<div class="hvx-form" id="hvxListing">${input({ k: "name", ar: "اسمك زي ما المريض هيشوفه", en: "Your name as patients see it", type: "text", max: 120 }, mine.name, "l")}${input({ k: "specialty", ar: "تخصصك", en: "Your specialty", type: "text", max: 120 }, mine.specialty, "l")}</div><label class="hvx-check"><input type="checkbox" id="hvxOn" ${mine.acceptsSpecialtyReviews ? "checked" : ""}><span>${L("اظهرني للمرضى في قائمة الدكاترة", "Show me to patients in the doctor list")}</span></label>${btn("listing", L("احفظ", "Save"))}`)
      + card(L("مستنية مراجعتك", "Waiting for you"), waiting.length ? waiting.map(x => recordRow(x, x.patientName)).join("") : empty(L("مفيش طلبات.", "No requests.")))
      + (done.length ? card(L("اتراجعت", "Reviewed"), done.map(x => recordRow(x, x.patientName)).join("")) : "");
  }
  const TIER = { normal: ["مستوى عادي", "Usual level"], high: ["مستوى مرتفع", "Raised level"], urgent: ["عاجل", "Urgent"] };
  function draftView(d) {
    return `<div class="hvx-draft"><p><span class="hvx-badge ${d.tier === "normal" ? "is-ok" : d.tier ? "is-bad" : ""}">${d.tier ? esc(L(...TIER[d.tier])) : L("بيانات ناقصة: مفيش مستوى", "Missing data: no level")}</span> ${L("مسودة، القرار ليك.", "Draft; the decision is yours.")}</p>${d.redFlags.length ? `<ul class="hvx-flags">${d.redFlags.map(f => `<li>${esc(name(f))}</li>`).join("")}</ul>` : ""}${metrics(d.metrics)}${d.sources.length ? `<p class="hvx-source">${L("المصدر: ", "Source: ")}<span dir="ltr">${d.sources.map(esc).join("; ")}</span></p>` : ""}${d.limits ? `<p class="hvx-note">${esc(L(d.limits.ar, d.limits.en))}</p>` : ""}</div>`;
  }
  function doctorRecord(r) {
    const m = X.getModule(r.moduleId), waiting = r.status === "submitted";
    return `${btn("close-record", L("رجوع", "Back"))}<section class="hvx-card" id="hvxPrint"><h3>${m.icon} ${esc(r.patientName)} · ${esc(en() ? m.info.nameEn : m.info.nameAr)}</h3>${answers(m.fields, r.inputs)}${trend(ui.records, r.moduleId, r.patientId)}
      ${waiting ? draftView(m.draft(r.inputs)) : `${metrics(r.review.metrics || [])}${answers(m.reviewFields, r.review.values)}<p class="hvx-text">${esc(r.review.note)}</p>`}</section>
      ${waiting ? `<section class="hvx-card"><h3>${L("ردك على المريض", "Your reply")}</h3><div id="hvxReview" class="hvx-form">${m.reviewFields.map(f => input(f, "", "r")).join("")}${input({ k: "note", ar: "ملاحظتك للمريض", en: "Your note to the patient", type: "text", max: 2000, req: true }, "", "r")}</div><div class="hvx-actions">${btn("approve", L("اعتمد وابعت", "Approve and send"), "solid-button", `data-id="${esc(r.id)}"`)}${btn("ask-info", L("اطلب معلومات", "Ask for information"), "soft-button", `data-id="${esc(r.id)}"`)}</div></section>`
        : `<div class="hvx-actions">${btn("print", L("اطبع", "Print"))}${r.status === "approved" ? btn("rx-new", L("اكتب روشتة", "Write a prescription"), "solid-button", `data-id="${esc(r.id)}"`) : ""}</div>${ui.rx === r.id ? rxForm(r) : ""}`}`;
  }

  // ── Prescriptions ─────────────────────────────────────────────────────────
  const RXL = { name: ["الدواء والتركيز", "Medicine and strength"], dose: ["الجرعة", "Dose"], frequency: ["كام مرة", "How often"], duration: ["المدة", "Duration"] };
  function rxForm(r) {
    const allergies = r.inputs.allergies;
    return `<section class="hvx-card"><h3>${L("روشتة لـ ", "Prescription for ")}${esc(r.patientName)}</h3>${allergies ? `<p class="hvx-flags">${L("المريض كاتب حساسية: ", "Allergy reported: ")}${esc(allergies)}</p>` : ""}
      <div id="hvxRx"><div class="hvx-field"><label for="hvxLic">${L("رقم ترخيصك", "Your licence number")}</label><input id="hvxLic" dir="ltr" maxlength="30"></div>${[0, 1, 2, 3].map(i => `<div class="hvx-rxrow" role="group" aria-label="${L("دواء", "Medicine")} ${i + 1}">${T.RX_FIELDS.map(k => `<input data-rx="${k}" maxlength="120" aria-label="${L(...RXL[k])}" placeholder="${L(...RXL[k])}">`).join("")}</div>`).join("")}</div>
      <label class="hvx-check"><input type="checkbox" id="hvxNoCtl"><span>${L("راجعت الحساسية والأدوية التانية، ومفيش دواء من أدوية الجداول.", "I checked allergies and other medicines, and no item is a controlled medicine.")}</span></label>
      <p class="hvx-note">${L("الموقع لا يفحص تعارض الأدوية. الروشتة دي مش موقعة بتوقيع إلكتروني مرخص، فالصيدلية ممكن تطلب ختمك.", "The site does not check drug interactions. This is not signed with a licensed electronic signature, so a pharmacy may ask for your stamp.")}</p>
      ${btn("rx-issue", L("أصدر الروشتة", "Issue prescription"), "solid-button", `data-id="${esc(r.id)}"`)}</section>`;
  }
  function rxView(p) {
    const off = p.status === "cancelled";
    return `<article class="hvx-rx ${off ? "is-off" : ""}" id="rx-${esc(p.id)}"><p><strong>${esc(p.doctorName)}</strong> · ${L("ترخيص", "Licence")} <span dir="ltr">${esc(p.licenceNo)}</span><br>${L("للمريض: ", "For: ")}${esc(p.patientName)} · ${esc(p.issuedOn)}${off ? ` · <b>${L("ملغية", "Cancelled")}</b>` : ""}</p><ol>${p.items.map(i => `<li><strong>${esc(i.name)}</strong><br>${esc(i.dose)} · ${esc(i.frequency)} · ${esc(i.duration)}</li>`).join("")}</ol><p class="hvx-source">${L("بصمة الروشتة", "Fingerprint")}: <span dir="ltr">${esc(p.hash.slice(0, 16))}</span></p><div class="hvx-actions">${off ? "" : btn("rx-print", L("اطبع", "Print"), "soft-button", `data-id="${esc(p.id)}"`)}${!off && role() !== "doctor" ? btn("rx-share", L("ابعتها لصيدليتك", "Send to your pharmacy"), "soft-button", `data-id="${esc(p.id)}"`) : ""}${!off && role() === "doctor" ? btn("rx-cancel", L("الغِ الروشتة", "Cancel"), "soft-button", `data-id="${esc(p.id)}"`) : ""}</div></article>`;
  }
  async function prescriptions() {
    ui.rxList = await ui.store.prescriptions(true);
    return card(L("الروشتات اللي أصدرتها", "Prescriptions you issued"), ui.rxList.length ? ui.rxList.map(rxView).join("") : empty(L("بتتكتب من صفحة طلب معتمد.", "Write one from an approved request.")));
  }

  // ── Devices and files ─────────────────────────────────────────────────────
  function devices() {
    const all = ui.readings ? Object.values(ui.readings) : [];
    const label = k => { for (const m of X.MODULES) { const f = m.fields.find(x => x.k === k); if (f) return name(f); } return k; };
    return card(L("ملف من معمل أو مستشفى أو ساعة", "A file from a lab, hospital or watch"), `<p>${L("بنقرا ملفات FHIR و HL7 من المعامل والمستشفيات، وملف Apple Health (export.xml)، وملف جهاز وظائف التنفس (CSV). الملف بيتقري على جهازك ومش بيترفع.", "Reads FHIR and HL7 files from labs and hospitals, the Apple Health export.xml, and spirometer CSV. The file is read on your device and is not uploaded.")}</p><label class="hvx-file"><span>${L("اختار الملف", "Choose a file")}</span><input type="file" id="hvxFile" accept=".json,.hl7,.txt,.xml,.csv"></label><p id="hvxFileMsg" role="status"></p>`)
      + card(L("جهاز بلوتوث", "Bluetooth device"), `<p>${L("مقياس أكسجين أو حزام نبض بمواصفة بلوتوث القياسية. شغال في Chrome و Edge على الكمبيوتر وأندرويد.", "A standard Bluetooth pulse oximeter or heart-rate strap. Works in Chrome and Edge on computers and Android.")}</p>${X.Import.bluetoothAvailable() ? btn(ui.device ? "ble-stop" : "ble", ui.device ? L("افصل الجهاز", "Disconnect") : L("وصّل جهاز", "Connect a device")) : `<p class="hvx-note">${L("المتصفح ده مش بيدعم البلوتوث.", "This browser does not support Bluetooth.")}</p>`}<p id="hvxLive" role="status" dir="ltr"></p>`)
      + (all.length ? card(L("القراءات اللي لقيناها", "Readings found"), `<table class="hvx-table"><tbody>${all.filter(r => r.field !== "curve").map(r => `<tr><td>${esc(label(r.field))}</td><td dir="ltr">${esc(r.value)} ${esc(r.unit)}</td><td>${esc(r.date)}</td><td>${esc(r.source)}</td></tr>`).join("")}</tbody></table><p>${L("اتأكد إنها بتاعتك. لما توافق هتتملي في النماذج، ومش هتتبعت غير لما تبعت النموذج.", "Check they are yours. If you agree they fill the forms, and nothing is sent until you send a form.")}</p>${btn("use-readings", L("استخدمها في النماذج", "Use in the forms"), "solid-button")}`) : "");
  }

  // ── Offline ───────────────────────────────────────────────────────────────
  const CARD = { name: ["الاسم", "Name"], bloodGroup: ["فصيلة الدم", "Blood group"], conditions: ["أمراض مزمنة", "Conditions"], allergies: ["حساسية", "Allergies"], medicines: ["أدوية", "Medicines"], contactName: ["شخص للطوارئ", "Emergency contact"], contactPhone: ["تليفونه", "Their phone"] };
  function offline() {
    const c = X.Vault.readCard() || {}, s = X.Vault.status();
    return card(L("كارت الطوارئ", "Emergency card"), `<p>${L("بيتحفظ على الجهاز ده بس، وأي حد ماسك الجهاز يقدر يفتحه من غير رقم سري عشان المسعف يشوفه.", "Kept on this device only. Anyone holding the device can open it without a PIN, so that a rescuer can read it.")}</p><div class="hvx-form" id="hvxCard">${X.Vault.CARD_FIELDS.map(k => input({ k, ar: CARD[k][0], en: CARD[k][1], type: "text", max: 200 }, c[k], "c")).join("")}</div><div class="hvx-actions">${btn("card-save", L("احفظ الكارت", "Save card"), "solid-button")}${c.savedAt ? btn("card-clear", L("امسحه", "Remove it")) : ""}<a class="soft-button" href="./offline.html">${L("افتح صفحة الأوفلاين", "Open the offline page")}</a></div>`)
      + card(L("التقارير المعتمدة بدون إنترنت", "Approved reports without internet"), `<p>${s ? L(`محفوظ ${s.count} تقرير من ${day(s.savedAt)}.`, `${s.count} reports saved on ${day(s.savedAt)}.`) : L("بتتشفر برقم سري تختاره من 6 لـ12 رقم. لو نسيته هتحفظها تاني من هنا.", "Encrypted with a 6 to 12 digit PIN that you choose. If you forget it, save them again here.")}</p><div class="hvx-field"><label for="hvxPin">${L("الرقم السري", "PIN")}</label><input id="hvxPin" type="password" inputmode="numeric" autocomplete="new-password" maxlength="12"></div><div class="hvx-actions">${btn("reports-save", L("احفظ التقارير على الجهاز", "Save reports on this device"), "solid-button")}${s ? btn("reports-clear", L("امسحها من الجهاز", "Remove from this device")) : ""}</div>`);
  }

  // ── Video ─────────────────────────────────────────────────────────────────
  async function video() {
    if (!X.VideoRoom.supported()) return card(L("كشف بالفيديو", "Video visit"), empty(L("المتصفح ده مش بيدعم الفيديو.", "This browser does not support video.")));
    const doctor = role() === "doctor";
    const note = `<p class="hvx-note">${L("المكالمة بين الجهازين مباشرة ومش بتتسجل. شبكات قليلة ممكن تمنعها. الفيديو مش للطوارئ.", "The call goes directly between the two devices and is not recorded. A few networks may block it. Not for emergencies.")}</p>`;
    let list = "";
    if (doctor) {
      const [recs, appts] = await Promise.all([ui.store.inbox().catch(() => []), ui.store.appointments(true).catch(() => [])]);
      const rows = [...appts.map(a => ({ id: a.id, source: "appointment", patientId: a.patientId, patientName: a.patientName || L("مريض", "Patient"), when: `${a.date || ""} ${a.time || ""}` })), ...recs.map(r => ({ id: r.id, source: "record", patientId: r.patientId, patientName: r.patientName, when: day(r.createdAt) }))];
      ui.callable = rows;
      list = rows.length ? rows.map((r, i) => `<div class="hvx-row"><span><strong>${esc(r.patientName)}</strong><small>${esc(r.when)}</small></span>${btn("call", L("ابدأ المكالمة", "Start call"), "solid-button", `data-i="${i}"`)}</div>`).join("") : empty(L("مفيش مواعيد أو طلبات تبدأ منها مكالمة.", "No appointment or request to call from."));
    } else {
      if (!ui.stopSessions) ui.stopSessions = ui.store.watchMyVideos(s => { ui.sessions = s.filter(x => !x.answer); const box = document.getElementById("hvxCalls"); if (box) box.innerHTML = calls(); });
      list = `<div id="hvxCalls" aria-live="polite">${calls()}</div>`;
    }
    return card(L("كشف بالفيديو", "Video visit"), `${note}<label class="hvx-check"><input type="checkbox" id="hvxCallOk"><span>${L("موافق على الكشف بالفيديو واستخدام الكاميرا والميكروفون، وإن عنوان الشبكة يتبادل مع الطرف التاني وخدمة STUN من جوجل للتوصيل.", "I agree to a video visit using camera and microphone, and that my network address is shared with the other side and Google's STUN service to connect.")}</span></label>${list}<div id="hvxRoom"></div>`);
  }
  const calls = () => (ui.sessions.length ? ui.sessions.map(s => `<div class="hvx-row"><span><strong>${esc(s.doctorName)}</strong><small>${L("بيتصل بيك دلوقتي", "is calling you now")}</small></span>${btn("answer", L("ادخل المكالمة", "Join"), "solid-button", `data-id="${esc(s.id)}"`)}</div>`).join("") : empty(L("لما الطبيب يبدأ المكالمة هتظهر هنا. سيب الصفحة مفتوحة.", "The call appears here when the doctor starts it. Keep this page open.")));
  const CALL = { waiting: ["مستنيين المريض يدخل...", "Waiting for the patient..."], connecting: ["بنوصّل...", "Connecting..."], connected: ["متصل", "Connected"], failed: ["ماقدرناش نوصّل المكالمة. جرّب شبكة تانية أو كلمه تليفون.", "The call could not connect. Try another network, or phone instead."], ended: ["المكالمة خلصت.", "The call has ended."] };
  async function startCall(session, callRole) {
    if (ui.room) return;
    if (!document.getElementById("hvxCallOk").checked) { toast(L("وافق على الكشف بالفيديو الأول.", "Agree to the video visit first."), "warning"); return; }
    const box = document.getElementById("hvxRoom");
    box.innerHTML = `<div class="hvx-room"><video id="hvxRemote" autoplay playsinline></video><video id="hvxLocal" autoplay playsinline muted></video></div><p id="hvxCallState" role="status"></p><div class="hvx-actions">${btn("mic", L("الميكروفون", "Microphone"), "soft-button", 'aria-pressed="true"')}${btn("cam", L("الكاميرا", "Camera"), "soft-button", 'aria-pressed="true"')}${btn("hang", L("اقفل المكالمة", "End call"), "solid-button")}</div>`;
    const state = s => {
      const n = document.getElementById("hvxCallState");
      if (n) n.textContent = L(...CALL[s]);
      if (s === "failed" || s === "ended") { ui.room = null; const r = box.querySelector(".hvx-room"); if (r) r.remove(); const a = box.querySelector(".hvx-actions"); if (a) a.remove(); }
    };
    ui.room = "opening";
    try {
      const room = await X.VideoRoom.join({ role: callRole, session, store: ui.store, onState: state, onRemote: s => { const v = document.getElementById("hvxRemote"); if (v) v.srcObject = s; } });
      if (ui.room === "opening") ui.room = room;
      const v = document.getElementById("hvxLocal");
      if (v) v.srcObject = room.local; else room.hangUp();
    } catch (err) {
      ui.room = null;
      box.innerHTML = `<p role="alert">${err.name === "NotAllowedError" ? L("لازم تسمح للكاميرا والميكروفون من المتصفح.", "Allow the camera and microphone in the browser.") : err.name === "NotFoundError" ? L("مفيش كاميرا أو ميكروفون على الجهاز.", "No camera or microphone was found.") : L(...CALL.failed)}</p>`;
    }
  }

  // ── Money ─────────────────────────────────────────────────────────────────
  const methodSelect = id => `<div class="hvx-field"><label for="${id}">${L("الطريقة", "Method")}</label><select id="${id}">${T.METHODS.map(m => `<option value="${m[0]}">${esc(L(m[1], m[2]))}</option>`).join("")}</select></div>`;
  const methodName = k => { const m = T.METHODS.find(x => x[0] === k); return m ? L(m[1], m[2]) : k; };
  const amountField = `<div class="hvx-field"><label for="hvxAmount">${"%L"}</label><input id="hvxAmount" inputmode="decimal" dir="ltr" maxlength="10"></div>`;
  const amount = () => amountField.replace("%L", L("المبلغ بالجنيه", "Amount (EGP)"));
  const TRANSFER = { reported: ["مستني تأكيد الطبيب", "Waiting for the doctor"], confirmed: ["الطبيب أكد الاستلام", "Confirmed by the doctor"], rejected: ["الطبيب مالقاش التحويل", "Not found by the doctor"] };
  async function payments() {
    const [list, recs] = await Promise.all([ui.store.transfers(false), ui.store.myRecords()]);
    const docs = [...new Map(recs.map(r => [r.doctorId, r.doctorName]))];
    return card(L("الدفع بالكارت وفوري", "Card and Fawry payment"), `<p>${L("الدفع الإلكتروني على الموقع لسه مش مفعّل. ادفع للعيادة مباشرة.", "Online payment on the site is not switched on yet. Pay the clinic directly.")}</p>`)
      + card(L("سجّل تحويل عملته للطبيب", "Record a transfer you made to the doctor"), docs.length ? `<p>${L("الموقع مش بيحوّل فلوس. حوّل من تطبيق البنك أو إنستاباي، وبعدين اكتب رقم العملية هنا عشان الطبيب يأكدها.", "The site does not move money. Transfer from your bank app or InstaPay, then write the reference here for the doctor to confirm.")}</p><div class="hvx-form"><div class="hvx-field"><label for="hvxTo">${L("الطبيب", "Doctor")}</label><select id="hvxTo">${docs.map(d => `<option value="${esc(d[0])}" data-name="${esc(d[1])}">${esc(d[1])}</option>`).join("")}</select></div>${amount()}${methodSelect("hvxMethod")}<div class="hvx-field"><label for="hvxRef">${L("رقم العملية", "Reference")}</label><input id="hvxRef" dir="ltr" maxlength="60"></div></div>${btn("transfer", L("سجّل التحويل", "Record transfer"), "solid-button")}` : empty(L("هتظهر بعد ما تبعت طلب لطبيب.", "Available after you send a request to a doctor.")))
      + card(L("تحويلاتي", "My transfers"), list.length ? list.map(t => `<div class="hvx-row"><span><strong>${esc(money(t.amountMinor))}</strong><small>${esc(t.doctorName)} · ${esc(methodName(t.method))} · <span dir="ltr">${esc(t.reference)}</span></small></span><span class="hvx-badge ${t.status === "confirmed" ? "is-ok" : ""}">${esc(L(...TRANSFER[t.status]))}</span></div>`).join("") : empty(L("مفيش.", "None.")));
  }
  async function wallet() {
    const [entries, transfers, policy] = await Promise.all([ui.store.ledger(), ui.store.transfers(true), ui.store.policy()]);
    ui.entries = entries; ui.transfersList = transfers;
    const s = T.walletSummary(entries, policy), next = T.nextPayout(policy), reversed = new Set(entries.map(e => e.reversalOf).filter(Boolean));
    const waiting = transfers.filter(t => t.status === "reported");
    const unset = L("لسه ما اتحددتش", "Not set");
    const kind = { income: L("تحصيل", "Received"), reversal: L("إلغاء تحصيل", "Reversal"), payout: L("تحويل بنكي ليك", "Bank transfer to you") };
    return card(L("المحفظة", "Wallet"), metrics([{ ar: "اتحصّل", en: "Collected", value: T.fromMinor(s.collected), unit: "EGP" }, { ar: "عمولة المنصة", en: "Platform commission", value: s.commission === null ? unset : T.fromMinor(s.commission), unit: s.rate === null ? "" : `EGP (${s.rate}%)` }, { ar: "صافي بعد العمولة", en: "Net after commission", value: s.net === null ? unset : T.fromMinor(s.net), unit: s.net === null ? "" : "EGP" }, { ar: "اتحول لحسابك", en: "Paid out to you", value: T.fromMinor(s.paidOut), unit: "EGP" }, { ar: "ميعاد التحويل الجاي", en: "Next bank transfer", value: next || unset, unit: "" }]) + `<p class="hvx-note">${L("الأرقام من اللي انت سجلته أو أكدته. دي مش فاتورة ضريبية إلكترونية.", "Figures come from what you recorded or confirmed. This is not a tax e-invoice.")}</p>`)
      + (waiting.length ? card(L("تحويلات مستنية تأكيدك", "Transfers to confirm"), waiting.map(t => `<div class="hvx-row"><span><strong>${esc(money(t.amountMinor))}</strong><small>${esc(t.patientName)} · ${esc(methodName(t.method))} · <span dir="ltr">${esc(t.reference)}</span></small></span>${btn("t-ok", L("وصلني", "Received"), "solid-button", `data-id="${esc(t.id)}"`)}${btn("t-no", L("ماوصلش", "Not received"), "soft-button", `data-id="${esc(t.id)}"`)}</div>`).join("")) : "")
      + card(L("سجّل مبلغ استلمته", "Record money received"), `<div class="hvx-form">${amount()}${methodSelect("hvxMethod")}<div class="hvx-field"><label for="hvxDate">${L("التاريخ", "Date")}</label><input type="date" id="hvxDate" value="${today()}" max="${today()}"></div><div class="hvx-field"><label for="hvxNote">${L("بيان", "Description")}</label><input id="hvxNote" maxlength="200"></div></div>${btn("income", L("سجّل", "Record"), "solid-button")}`)
      + card(L("الحركات", "Entries"), entries.length ? entries.map(e => `<div class="hvx-row" id="inv-${esc(e.id)}"><span><strong>${e.kind === "reversal" ? "−" : ""}${esc(money(e.amountMinor))}</strong><small>${esc(kind[e.kind])} · ${esc(methodName(e.method))} · ${esc(e.date)}${e.note ? ` · ${esc(e.note)}` : ""}</small></span>${e.kind === "income" ? btn("receipt", L("إيصال", "Receipt"), "soft-button", `data-id="${esc(e.id)}"`) + (reversed.has(e.id) ? `<span class="hvx-badge">${L("ملغي", "Reversed")}</span>` : btn("reverse", L("الغِ", "Reverse"), "soft-button", `data-id="${esc(e.id)}"`)) : ""}</div>`).join("") : empty(L("مفيش حركات.", "No entries.")));
  }

  // ── Country ───────────────────────────────────────────────────────────────
  async function country() {
    const code = T.currentRegion(), r = T.region(code), doctor = role() === "doctor";
    const mine = doctor ? await ui.store.myLicences() : [];
    const LS = { pending: ["قيد المراجعة", "Under review"], verified: ["موثق", "Verified"], rejected: ["مرفوض", "Rejected"] };
    return card(L("بلدك", "Your country"), `<div class="hvx-field"><label for="hvxRegion">${L("انت فين دلوقتي؟", "Where are you now?")}</label><select id="hvxRegion">${Object.entries(T.REGIONS).map(([k, v]) => `<option value="${k}" ${k === code ? "selected" : ""}>${esc(name(v))}</option>`).join("")}</select></div>${metrics([{ ar: "الإسعاف", en: "Ambulance", value: r.ambulance, unit: "" }, { ar: "العملة", en: "Currency", value: r.currency, unit: "" }, { ar: "جهة ترخيص الأطباء", en: "Doctors are licensed by", value: L(...r.authority), unit: "" }])}<p class="hvx-note">${L("رقم الإسعاف في التنبيهات بيتغير حسب اختيارك. الموقع مش مربوط بمنصة «صحتي» ولا NPHIES.", "Alerts use the ambulance number of this country. The site is not connected to Sehhaty or NPHIES.")}</p>`)
      + (doctor ? card(L("ترخيصك بره مصر", "Your licence outside Egypt"), `${mine.map(l => `<div class="hvx-row"><span><strong>${esc(name(T.region(l.country)))}</strong><small dir="ltr">${esc(l.number)}</small></span><span class="hvx-badge ${l.status === "verified" ? "is-ok" : ""}">${esc(L(...LS[l.status]))}</span></div>`).join("")}${code === "EG" ? empty(L("اختار البلد من فوق الأول.", "Choose the country above first.")) : `<div class="hvx-field"><label for="hvxLicNo">${L("رقم الترخيص في ", "Licence number in ")}${esc(name(r))}</label><input id="hvxLicNo" dir="ltr" maxlength="40"></div>${btn("licence", L("ابعته للمراجعة", "Send for review"), "solid-button")}`}`) : "");
  }

  // ── Administration ────────────────────────────────────────────────────────
  async function approvals() {
    return card(L("اعتماد الوحدات الطبية", "Approve medical modules"), `<p>${L("الوحدة بتتفتح للمرضى بعد ما طبيب متخصص يراجع أسئلتها وحدودها. سجّل اسمه ورقم ترخيصه بعد ما يوافق فعلًا. تقدر تجربها من تبويب الخدمات.", "A module opens to patients after a specialist has reviewed its questions and limits. Record their name and licence once they have really agreed. You can try each one under Services.")}</p>${X.MODULES.filter(m => m.group === "clinical").map(m => {
      const s = ui.signoffs[m.info.id], open = ui.store.isOpen(m, ui.signoffs), title = en() ? m.info.nameEn : m.info.nameAr;
      return `<details class="hvx-sign"><summary>${m.icon} ${esc(title)} <span class="hvx-badge ${open ? "is-ok" : ""}">${open ? L("مفتوحة", "Open") : L("مقفولة", "Closed")}</span></summary><p>${L("التخصص: ", "Specialty: ")}${esc(L(...m.specialty))}</p><p class="hvx-source" dir="ltr">${m.sources.map(esc).join("; ")}</p>${open && s ? `<p>${esc(s.specialist)} · <span dir="ltr">${esc(s.licence)}</span> · ${esc(s.signedOn)}</p>${btn("unsign", L("اقفلها", "Close it"), "soft-button", `data-id="${m.info.id}"`)}` : `<div class="hvx-form"><div class="hvx-field"><label for="s-${m.info.id}">${L("اسم المتخصص", "Specialist's name")}</label><input id="s-${m.info.id}" maxlength="120"></div><div class="hvx-field"><label for="n-${m.info.id}">${L("رقم ترخيصه", "Licence number")}</label><input id="n-${m.info.id}" dir="ltr" maxlength="30"></div></div>${btn("sign", L("سجّل الاعتماد وافتحها", "Record approval and open"), "solid-button", `data-id="${m.info.id}"`)}`}</details>`;
    }).join("")}`);
  }
  async function finance() {
    const [p, licences] = await Promise.all([ui.store.policy(), ui.store.allLicences()]);
    const pending = licences.filter(l => l.status === "pending");
    return card(L("العمولة وميعاد التحويل", "Commission and payout day"), `<div class="hvx-form"><div class="hvx-field"><label for="hvxRate">${L("عمولة المنصة %", "Platform commission %")}</label><input id="hvxRate" inputmode="decimal" dir="ltr" value="${esc(p ? p.commissionPercent : "")}"></div><div class="hvx-field"><label for="hvxDay">${L("يوم التحويل من الشهر (1-28)", "Payout day of the month (1-28)")}</label><input id="hvxDay" inputmode="numeric" dir="ltr" value="${esc(p ? p.payoutDay : "")}"></div></div>${btn("policy", L("احفظ", "Save"), "solid-button")}`)
      + card(L("سجّل تحويل بنكي لطبيب", "Record a bank transfer to a doctor"), `<p>${L("بعد ما التحويل يتم من البنك فعلًا.", "After the bank has really sent it.")}</p><div class="hvx-form"><div class="hvx-field"><label for="hvxPayTo">${L("كود حساب الطبيب (UID)", "Doctor's account ID (UID)")}</label><input id="hvxPayTo" dir="ltr" maxlength="128"></div>${amount()}<div class="hvx-field"><label for="hvxNote">${L("رقم العملية", "Reference")}</label><input id="hvxNote" maxlength="200"></div></div>${btn("payout", L("سجّل التحويل", "Record transfer"), "solid-button")}`)
      + card(L("تراخيص مستنية مراجعة", "Licences to review"), pending.length ? pending.map(l => `<div class="hvx-row"><span><strong>${esc(l.doctorName)}</strong><small>${esc(name(T.region(l.country)))} · <span dir="ltr">${esc(l.number)}</span> · ${esc(L(...T.region(l.country).authority))}</small></span>${btn("lic-ok", L("راجعته وصحيح", "Checked, valid"), "solid-button", `data-id="${esc(l.id)}"`)}${btn("lic-no", L("ارفض", "Reject"), "soft-button", `data-id="${esc(l.id)}"`)}</div>`).join("") : empty(L("مفيش.", "None.")));
  }

  // ── Tabs ──────────────────────────────────────────────────────────────────
  const TABS = {
    services: ["الخدمات", "Services", services], records: ["طلباتي ونتائجي", "My results", records], inbox: ["طلبات المرضى", "Patient requests", inbox],
    rx: ["الروشتات", "Prescriptions", prescriptions], devices: ["الأجهزة والملفات", "Devices and files", devices], video: ["كشف فيديو", "Video visit", video], payments: ["المدفوعات", "Payments", payments],
    wallet: ["المحفظة", "Wallet", wallet], offline: ["بدون إنترنت", "Offline", offline], country: ["البلد", "Country", country], approvals: ["اعتماد الوحدات", "Approvals", approvals], finance: ["العمولة والتراخيص", "Commission and licences", finance]
  };
  const ROLE_TABS = { patient: ["services", "records", "devices", "video", "payments", "offline", "country"], doctor: ["inbox", "rx", "video", "wallet", "services", "country"], super_admin: ["approvals", "finance", "services", "country"] };
  const tabs = () => ROLE_TABS[role()] || ["services", "country"];

  async function render() {
    const box = mount();
    if (!box || ui.room) return; // never redraw over a running call
    if (!connect()) { box.innerHTML = empty(L("سجّل دخولك الأول.", "Sign in first.")); return; }
    if (!tabs().includes(ui.tab)) ui.tab = tabs()[0];
    const seq = ++ui.seq;
    box.innerHTML = `<div class="hvx"><div class="hvx-tabs" role="tablist" aria-label="${L("أقسام الخدمات", "Sections")}">${tabs().map(t => `<button type="button" role="tab" id="hvx-tab-${t}" aria-controls="hvxPanel" aria-selected="${t === ui.tab}" tabindex="${t === ui.tab ? 0 : -1}" data-x="tab" data-id="${t}">${esc(L(TABS[t][0], TABS[t][1]))}</button>`).join("")}</div><div id="hvxPanel" role="tabpanel" aria-labelledby="hvx-tab-${ui.tab}"><p role="status">${L("بنحمّل...", "Loading...")}</p></div></div>`;
    let html;
    try {
      ui.signoffs = await ui.store.signoffs();
      html = await TABS[ui.tab][2]();
    } catch (err) {
      console.warn("[expansion]", err.code || err.message);
      html = card(L("ماقدرناش نحمّل", "Could not load"), `<p>${L("اتأكد من الإنترنت وجرّب تاني.", "Check your connection and try again.")}</p>${btn("reload", L("جرّب تاني", "Try again"))}`);
    }
    const panel = document.getElementById("hvxPanel");
    if (seq !== ui.seq || !panel) return;
    panel.innerHTML = html;
    if (ui.tab === "services" && ui.moduleId) loadDoctors();
  }
  function leave() {
    if (ui.room && ui.room.hangUp) ui.room.hangUp();
    ui.room = null;
    if (ui.stopSessions) { ui.stopSessions(); ui.stopSessions = null; }
    if (ui.device) { ui.device.stop(); ui.device = null; }
    ui.sessions = [];
  }
  function go(tab, extra = {}) {
    if (ui.tab !== tab) leave();
    Object.assign(ui, { tab, moduleId: null, openId: null, rx: null }, extra);
    render();
  }
  function print(id) {
    const src = document.getElementById(id);
    let area = document.getElementById("hvxPrintArea");
    if (!area) { area = document.createElement("div"); area.id = "hvxPrintArea"; document.body.append(area); }
    area.innerHTML = src.innerHTML;
    area.querySelectorAll("button, .hvx-actions").forEach(n => n.remove());
    area.querySelectorAll("details").forEach(n => { n.open = true; });
    document.documentElement.classList.add("hvx-printing");
    root.addEventListener("afterprint", () => { document.documentElement.classList.remove("hvx-printing"); area.innerHTML = ""; }, { once: true });
    root.print();
  }
  const val = id => { const n = document.getElementById(id); return n ? latin({ v: n.value.trim() }).v : ""; };
  const failed = err => toast(err && err.code === "permission-denied"
    ? L("العملية اترفضت. اتأكد إن إيميلك متأكد، وإن حساب الطبيب موثق.", "Not allowed. Check that your email is confirmed and the doctor's account is verified.")
    : L("ماقدرناش نكمّل. جرّب تاني.", "That did not work. Try again."), "error");

  // ── Actions ───────────────────────────────────────────────────────────────
  const act = {
    tab: d => go(d.id), reload: () => render(), back: () => { ui.moduleId = null; render(); },
    "open-module": d => { ui.moduleId = d.id; render(); }, "open-record": d => { ui.openId = d.id; ui.rx = null; render(); }, "close-record": () => { ui.openId = null; ui.rx = null; render(); },
    try: () => {
      const box = document.getElementById("hvxForm"), m = X.getModule(box.dataset.id), raw = latin(inputsOf(box, "f")), v = m.validate(raw);
      showErrors(box, "f", m.fields, v.errors);
      document.getElementById("hvxTry").innerHTML = draftView(m.draft(raw));
    },
    submit: async () => {
      const box = document.getElementById("hvxForm"), m = X.getModule(box.dataset.id), v = m.validate(latin(inputsOf(box, "f")));
      const flags = m.detectRedFlags(v.values), urgent = flags.some(f => f.tier === "urgent");
      document.getElementById("hvxAlert").innerHTML = emergency(flags);
      showErrors(box, "f", m.fields, v.errors);
      if (v.errors.length) return;
      const sel = document.getElementById("hvxDoctor");
      if (!sel.value) { toast(L("اختار الطبيب.", "Choose a doctor."), "warning"); sel.focus(); return; }
      if (!document.getElementById("hvxConsent").checked) { toast(L("لازم توافق على حفظ الإجابات.", "Agree to save the answers."), "warning"); return; }
      const id = await ui.store.submit(m, v.values, urgent, { id: sel.value, name: sel.selectedOptions[0].dataset.name });
      delete ui.draft[m.info.id];
      toast(L("اتبعت للطبيب.", "Sent to the doctor."), "success");
      go("records", { openId: id });
    },
    withdraw: async d => { if (!root.confirm(L("تسحب الطلب وتمسحه؟", "Withdraw and delete this request?"))) return; await ui.store.withdraw(d.id); go("records"); },
    listing: async () => {
      const v = inputsOf(document.getElementById("hvxListing"), "l"), on = document.getElementById("hvxOn").checked;
      if (on && !v.name.trim()) { toast(L("اكتب اسمك.", "Write your name."), "warning"); return; }
      await ui.store.listMe({ name: v.name.trim(), specialty: v.specialty.trim(), on });
      toast(L("اتحفظ.", "Saved."), "success");
    },
    approve: d => review(d.id, "approved"), "ask-info": d => review(d.id, "needs_info"),
    print: () => print("hvxPrint"), "rx-new": d => { ui.rx = d.id; render(); },
    "rx-issue": async d => {
      const r = ui.records.find(x => x.id === d.id);
      const items = [...document.querySelectorAll(".hvx-rxrow")].map(row => inputsOf(row, "rx"));
      const licenceNo = val("hvxLic"), res = T.validatePrescription({ licenceNo, items, notControlled: document.getElementById("hvxNoCtl").checked });
      if (res.errors.length) { toast({ LICENCE: L("رقم الترخيص مش صحيح.", "The licence number is not valid."), ITEMS: L("اكتب دواء واحد على الأقل.", "Add at least one medicine."), INCOMPLETE: L("كمّل الجرعة والمرات والمدة لكل دواء.", "Complete the dose, frequency and duration of each medicine."), CONTROLLED: L("أكد إنك راجعت الحساسية وأدوية الجداول.", "Confirm the allergy and controlled-medicine check.") }[res.errors[0]], "warning"); return; }
      const rx = { patientId: r.patientId, patientName: r.patientName, doctorId: r.doctorId, doctorName: r.doctorName, licenceNo, recordId: r.id, issuedOn: today(), items: res.items };
      rx.hash = await T.prescriptionHash(rx);
      await ui.store.issue(rx);
      toast(L("الروشتة اتصدرت.", "Prescription issued."), "success");
      go("rx");
    },
    "rx-print": d => print(`rx-${d.id}`),
    "rx-share": async d => {
      const n = document.getElementById(`rx-${d.id}`).cloneNode(true);
      n.querySelectorAll(".hvx-actions").forEach(x => x.remove());
      const text = [...n.querySelectorAll("p, li")].map(x => x.textContent.trim()).join("\n");
      if (!root.confirm(L("الروشتة فيها اسمك وأدويتك. تبعتها للتطبيق اللي هتختاره؟", "It contains your name and medicines. Share it with the app you choose?"))) return;
      if (navigator.share) { try { await navigator.share({ text }); } catch (e) { if (e.name !== "AbortError") throw e; } } else { await navigator.clipboard.writeText(text); toast(L("اتنسخت. الصقها في رسالة لصيدليتك.", "Copied. Paste it in a message to your pharmacy."), "success"); }
    },
    "rx-cancel": async d => { if (!root.confirm(L("تلغي الروشتة؟ مش هترجع.", "Cancel this prescription? This cannot be undone."))) return; await ui.store.cancelRx(d.id); render(); },
    ble: async () => {
      try {
        ui.device = await X.Import.connectDevice(r => {
          const at = new Date().toISOString();
          ui.readings = ui.readings || {};
          ["spo2Rest", "heartRate"].forEach(k => { if (r[k]) ui.readings[k] = { field: k, value: r[k], unit: k === "heartRate" ? "bpm" : "%", date: today(), at, source: r.device || "Bluetooth" }; });
          const n = document.getElementById("hvxLive");
          if (n) n.textContent = [r.spo2Rest ? `SpO2 ${r.spo2Rest}%` : "", r.heartRate ? `HR ${r.heartRate}` : ""].filter(Boolean).join(" · ") || "--";
        });
        render();
      } catch (e) { if (e.name !== "NotFoundError") toast(L("الجهاز ده مش مدعوم أو ماتوصلش.", "This device is not supported or did not connect."), "error"); }
    },
    "ble-stop": () => { ui.device.stop(); ui.device = null; render(); },
    "use-readings": () => {
      Object.values(ui.readings).forEach(r => { ui.imported[r.field] = r.value; });
      const newest = Object.values(ui.readings).map(r => r.date).sort().pop();
      ui.imported.testDate = newest;
      toast(L("اتملت في النماذج. اختار الخدمة وراجعها.", "Filled into the forms. Choose a service and check them."), "success");
      go("services");
    },
    "card-save": () => { try { X.Vault.saveCard(inputsOf(document.getElementById("hvxCard"), "c")); toast(L("اتحفظ على الجهاز.", "Saved on this device."), "success"); render(); } catch (_) { toast(L("اكتب معلومة واحدة على الأقل.", "Write at least one detail."), "warning"); } },
    "card-clear": () => { X.Vault.clearCard(); render(); },
    "reports-save": async () => {
      const pin = val("hvxPin");
      if (!X.Vault.validPin(pin)) { toast(L("الرقم لازم 6 لـ12 رقم، ومش متكرر ولا متسلسل.", "Use 6 to 12 digits, not repeated or in sequence."), "warning"); return; }
      const list = (await ui.store.myRecords()).filter(r => r.status === "approved");
      if (!list.length) { toast(L("مفيش تقارير معتمدة لسه.", "No approved reports yet."), "warning"); return; }
      await X.Vault.saveReports(list.map(r => { const m = X.getModule(r.moduleId); return { title: en() ? m.info.nameEn : m.info.nameAr, doctorName: r.doctorName, date: day(r.updatedAt), lines: [...(r.review.metrics || []).map(x => [name(x), `${x.value ?? "--"} ${x.unit}`]), ...m.reviewFields.map(f => [name(f), valueText(f, (r.review.values || {})[f.k])]), [L("كلام الطبيب", "From the doctor"), r.review.note]] }; }), pin);
      toast(L("اتحفظت مشفرة على الجهاز.", "Saved, encrypted, on this device."), "success");
      render();
    },
    "reports-clear": () => { X.Vault.clearReports(); render(); },
    call: d => startCall(ui.callable[Number(d.i)], "doctor"), answer: d => startCall(ui.sessions.find(s => s.id === d.id), "patient"),
    mic: (d, n) => ui.room && ui.room.toggleMic && n.setAttribute("aria-pressed", String(ui.room.toggleMic())), cam: (d, n) => ui.room && ui.room.toggleCamera && n.setAttribute("aria-pressed", String(ui.room.toggleCamera())), hang: () => ui.room && ui.room.hangUp && ui.room.hangUp(),
    transfer: async () => {
      const amountMinor = T.toMinor(val("hvxAmount")), reference = val("hvxRef"), to = document.getElementById("hvxTo");
      if (!amountMinor || reference.length < 3) { toast(L("اكتب المبلغ ورقم العملية.", "Write the amount and reference."), "warning"); return; }
      await ui.store.reportTransfer({ doctorId: to.value, doctorName: to.selectedOptions[0].dataset.name, amountMinor, method: val("hvxMethod"), reference });
      render();
    },
    income: async () => {
      const amountMinor = T.toMinor(val("hvxAmount")), date = val("hvxDate");
      if (!amountMinor || !date) { toast(L("اكتب مبلغ وتاريخ صحيحين.", "Write a valid amount and date."), "warning"); return; }
      await ui.store.addEntry({ kind: "income", amountMinor, method: val("hvxMethod"), note: val("hvxNote"), date });
      render();
    },
    reverse: async d => { const e = ui.entries.find(x => x.id === d.id); if (!root.confirm(L(`تلغي تحصيل ${money(e.amountMinor)}؟ الحركة الأصلية هتفضل ظاهرة.`, `Reverse ${money(e.amountMinor)}? The original entry stays visible.`))) return; await ui.store.addEntry({ kind: "reversal", amountMinor: e.amountMinor, method: e.method, date: today(), reversalOf: e.id }); render(); },
    receipt: d => print(`inv-${d.id}`),
    "t-ok": async d => { const t = ui.transfersList.find(x => x.id === d.id); await ui.store.settleTransfer(d.id, "confirmed"); await ui.store.addEntry({ kind: "income", amountMinor: t.amountMinor, method: t.method, note: `${t.patientName} - ${t.reference}`.slice(0, 200), date: today() }); render(); },
    "t-no": async d => { await ui.store.settleTransfer(d.id, "rejected"); render(); },
    licence: async () => { const number = val("hvxLicNo"); if (number.length < 3) { toast(L("اكتب رقم الترخيص.", "Write the licence number."), "warning"); return; } await ui.store.addLicence({ country: T.currentRegion(), number }); render(); },
    sign: async d => { const specialist = val(`s-${d.id}`), licence = val(`n-${d.id}`); if (specialist.length < 3 || licence.length < 3) { toast(L("اكتب اسم المتخصص ورقم ترخيصه.", "Write the specialist's name and licence."), "warning"); return; } if (!root.confirm(L(`${specialist} راجع الوحدة ووافق عليها فعلًا؟ هتتفتح للمرضى.`, `Has ${specialist} really reviewed and agreed? It opens to patients.`))) return; await ui.store.sign(X.getModule(d.id), { specialist, licence, signedOn: today() }); render(); },
    unsign: async d => { await ui.store.unsign(X.getModule(d.id)); render(); },
    policy: async () => { const commissionPercent = Number(val("hvxRate") || NaN), payoutDay = Number(val("hvxDay") || NaN); if (!(commissionPercent >= 0 && commissionPercent <= 50) || !Number.isInteger(payoutDay) || payoutDay < 1 || payoutDay > 28) { toast(L("العمولة من 0 لـ50، واليوم من 1 لـ28.", "Commission 0 to 50, day 1 to 28."), "warning"); return; } await ui.store.setPolicy({ commissionPercent, payoutDay }); toast(L("اتحفظ.", "Saved."), "success"); },
    payout: async () => { const amountMinor = T.toMinor(val("hvxAmount")), doctorId = val("hvxPayTo"); if (!amountMinor || !/^[\w-]{6,128}$/.test(doctorId)) { toast(L("اكتب كود الطبيب والمبلغ.", "Write the doctor's ID and amount."), "warning"); return; } await ui.store.addPayout({ doctorId, amountMinor, note: val("hvxNote"), date: today() }); toast(L("اتسجل.", "Recorded."), "success"); render(); },
    "lic-ok": async d => { await ui.store.setLicence(d.id, "verified"); render(); }, "lic-no": async d => { await ui.store.setLicence(d.id, "rejected"); render(); }
  };
  async function review(id, status) {
    const r = ui.records.find(x => x.id === id), m = X.getModule(r.moduleId), box = document.getElementById("hvxReview");
    const fields = [...(status === "approved" ? m.reviewFields : []), { k: "note", type: "text", max: 2000, req: true }];
    const v = X.readFields(fields, latin(inputsOf(box, "r")));
    showErrors(box, "r", fields, v.errors);
    if (v.errors.length) return;
    const { note, ...values } = v.values;
    await ui.store.review(id, status, status === "approved" ? { note, values, metrics: m.finalMetrics(r.inputs, values), tier: m.draft(r.inputs).tier } : { note, values: {}, metrics: [], tier: null });
    toast(status === "approved" ? L("اتعتمدت والمريض هيشوفها.", "Approved. The patient can see it.") : L("اتبعت للمريض.", "Sent to the patient."), "success");
    go("inbox");
  }

  async function onFile(file) {
    const msg = document.getElementById("hvxFileMsg");
    try {
      const res = await X.Import.readFile(file, p => { msg.textContent = `${Math.round(p * 100)}%`; });
      if (!res.readings.length) { msg.textContent = L("مالقيناش قراءات نقدر نستخدمها في الملف.", "No usable readings were found in the file."); return; }
      ui.readings = { ...ui.readings, ...X.Import.latest(res.readings) };
      await render();
      const n = document.getElementById("hvxFileMsg");
      if (n && res.skipped) n.textContent = L(`اتساب ${res.skipped} نتيجة مش مدعومة أو من غير وحدة أو تاريخ.`, `${res.skipped} results were skipped: not supported, or no unit or date.`);
    } catch (e) {
      msg.textContent = e.message === "MULTIPLE_PATIENTS" ? L("الملف فيه أكتر من مريض، فماقريناهوش.", "The file holds more than one patient, so it was not read.") : L("ماقدرناش نقرا الملف. اتأكد من نوعه.", "The file could not be read. Check its type.");
    }
  }

  document.addEventListener("click", async e => {
    const n = e.target.closest && e.target.closest("#expansionMount [data-x]");
    if (!n || n.disabled) return;
    n.disabled = true;
    try { await act[n.dataset.x](n.dataset, n); } catch (err) { console.warn("[expansion]", err.code || err.message); failed(err); } finally { n.disabled = false; }
  });
  document.addEventListener("change", e => {
    if (e.target.id === "hvxFile" && e.target.files[0]) onFile(e.target.files[0]);
    if (e.target.id === "hvxRegion") { T.setRegion(e.target.value); render(); }
  });
  document.addEventListener("input", e => {
    const box = e.target.closest && e.target.closest("#hvxForm");
    if (box) ui.draft[box.dataset.id] = latin(inputsOf(box, "f"));
  });
  document.addEventListener("keydown", e => {
    if (!e.target.closest || !e.target.closest(".hvx-tabs") || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const list = tabs(), step = (e.key === "ArrowRight") === (document.documentElement.dir !== "rtl") ? 1 : -1;
    const next = list[(list.indexOf(ui.tab) + step + list.length) % list.length];
    go(next);
    const n = document.getElementById(`hvx-tab-${next}`);
    if (n) n.focus();
  });
  // Follow the language button, but never redraw during a call.
  new MutationObserver(() => { if (root.activeScreen === "care-plus" && !ui.room) render(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  X.UI = { renderScreen: render, leave };
})(window);
