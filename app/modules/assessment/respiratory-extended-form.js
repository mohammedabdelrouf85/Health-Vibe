/**
 * Health Vibe AI - Extended respiratory questions (tasks #117-#130, #156, #157, #167, #175, #186)
 *
 * Renders the optional questions into #respiratoryExtendedFields and exposes
 * read / apply / validate / summary to app.js. Clinical logic stays in
 * respiratory-core.js. Unanswered questions stay "unknown", never "no".
 *
 * ACT and CAT wording below is a plain-language paraphrase. The original
 * instruments are licensed; obtain permission before using official wording.
 */
(function (root) {
  "use strict";

  const YES_NO = [["yes", "نعم", "Yes"], ["no", "لا", "No"], ["unknown", "غير متأكد", "Not sure"]];

  const CHOICES = [
    { key: "orthopnea", group: "heart", ar: "هل يزيد ضيق النفس لما تنام على ظهرك؟", en: "Does breathlessness get worse when you lie flat?", helpAr: "مثلاً: تحتاج أكثر من مخدة علشان تتنفس براحة.", helpEn: "For example, you need extra pillows to breathe comfortably.", options: YES_NO },
    { key: "pnd", group: "heart", ar: "هل تصحى من النوم فجأة مخنوق؟", en: "Do you wake up suddenly at night short of breath?", helpAr: "وتحتاج تقعد أو تقف علشان النفس يرجع.", helpEn: "And need to sit or stand up to recover.", options: YES_NO },
    { key: "legEdema", group: "heart", ar: "هل عندك تورم في الكاحل أو الساق؟", en: "Do you have swelling in your ankles or legs?", helpAr: "اضغط بإصبعك على الكاحل 5 ثواني: لو ساب علامة، ده تورم. تورم ساق واحدة مع ضيق نفس محتاج طوارئ.", helpEn: "Press the ankle for 5 seconds; a lasting dent means swelling. One swollen leg with breathlessness needs emergency care.", options: [["none", "لا يوجد", "None"], ["one_leg", "ساق واحدة", "One leg"], ["both_legs", "الساقان", "Both legs"], ["unknown", "غير متأكد", "Not sure"]] },
    { key: "weightLoss", group: "general", ar: "هل نزل وزنك من غير ما تقصد؟", en: "Have you lost weight without trying?", helpAr: "نزول واضح خلال آخر 6 شهور بدون رجيم.", helpEn: "Noticeable loss in the last 6 months without dieting.", options: YES_NO },
    { key: "appetiteLoss", group: "general", ar: "هل فقدت شهيتك للأكل؟", en: "Have you lost your appetite?", helpAr: "بشكل مستمر لأكثر من أسبوعين.", helpEn: "Continuously for more than two weeks.", options: YES_NO },
    { key: "severeFatigue", group: "general", ar: "هل عندك إرهاق شديد مستمر؟", en: "Do you have severe, persistent fatigue?", helpAr: "إرهاق لا يتحسن بالراحة ويعطل يومك.", helpEn: "Tiredness that rest does not relieve and that disrupts your day.", options: YES_NO },
    { key: "speechAbility", group: "severity", ar: "كيف تتكلم الآن مع ضيق النفس؟", en: "How well can you speak right now?", helpAr: "جرّب تقول جملة طويلة. لو مش قادر تكمّل، اطلب الإسعاف 123.", helpEn: "Try a long sentence. If you cannot finish it, call 123.", options: [["sentences", "جمل كاملة", "Full sentences"], ["phrases", "جمل قصيرة", "Short phrases"], ["words", "كلمات فقط", "Single words"], ["unable", "لا أستطيع الكلام", "Unable to speak"], ["unknown", "غير متأكد", "Not sure"]] },
    { key: "confusion", group: "severity", ar: "هل ظهر ارتباك أو عدم تركيز مفاجئ؟", en: "Is there new confusion or disorientation?", helpAr: "مثلاً: لا يعرف المكان أو اليوم. يمكن لأحد أفراد الأسرة الإجابة.", helpEn: "For example, not knowing the place or day. A relative may answer.", options: YES_NO }
  ];

  const NUMBERS = [
    { key: "heightCm", group: "body", ar: "الطول (سم)", en: "Height (cm)", min: 50, max: 250, step: "0.1" },
    { key: "weightKg", group: "body", ar: "الوزن (كجم)", en: "Weight (kg)", min: 2, max: 400, step: "0.1" },
    { key: "heartRate", group: "body", ar: "النبض في الدقيقة", en: "Heart rate (per minute)", min: 20, max: 250, step: "1" },
    { key: "pefMeasured", group: "lung", ar: "قياس تدفق الزفير PEF (لتر/دقيقة)", en: "Peak flow PEF (L/min)", min: 30, max: 900, step: "1" },
    { key: "fev1Percent", group: "lung", ar: "FEV1 (% من المتوقع)", en: "FEV1 (% predicted)", min: 10, max: 180, step: "0.1" },
    { key: "fvcPercent", group: "lung", ar: "FVC (% من المتوقع)", en: "FVC (% predicted)", min: 10, max: 180, step: "0.1" },
    { key: "ratioPercent", group: "lung", ar: "نسبة FEV1/FVC (%)", en: "FEV1/FVC ratio (%)", min: 10, max: 100, step: "0.1" }
  ];

  const ACT_ITEMS = [
    { ar: "خلال 4 أسابيع، كم مرة عطّلك الربو عن شغلك أو دراستك؟", en: "In the past 4 weeks, how often did asthma limit your work or study?", options: [["1", "طول الوقت", "All the time"], ["2", "معظم الوقت", "Most of the time"], ["3", "أحياناً", "Sometimes"], ["4", "نادراً", "Rarely"], ["5", "أبداً", "Never"]] },
    { ar: "كم مرة حسيت بضيق نفس؟", en: "How often were you short of breath?", options: [["1", "أكثر من مرة يومياً", "More than once a day"], ["2", "مرة يومياً", "Once a day"], ["3", "3 إلى 6 مرات أسبوعياً", "3 to 6 times a week"], ["4", "مرة أو مرتين أسبوعياً", "Once or twice a week"], ["5", "أبداً", "Never"]] },
    { ar: "كم مرة صحّتك أعراض الصدر من النوم؟", en: "How often did chest symptoms wake you?", options: [["1", "4 ليالٍ أسبوعياً أو أكثر", "4 or more nights a week"], ["2", "ليلتين أو 3 أسبوعياً", "2 or 3 nights a week"], ["3", "مرة أسبوعياً", "Once a week"], ["4", "مرة أو مرتين في الشهر", "Once or twice"], ["5", "أبداً", "Never"]] },
    { ar: "كم مرة استخدمت بخاخ الطوارئ؟", en: "How often did you use a rescue inhaler?", options: [["1", "3 مرات يومياً أو أكثر", "3 or more times a day"], ["2", "مرة أو مرتين يومياً", "1 or 2 times a day"], ["3", "مرتين أو 3 أسبوعياً", "2 or 3 times a week"], ["4", "مرة أسبوعياً أو أقل", "Once a week or less"], ["5", "أبداً", "Never"]] },
    { ar: "كيف تقيّم سيطرتك على الربو؟", en: "How would you rate your asthma control?", options: [["1", "خارج السيطرة", "Not controlled"], ["2", "ضعيفة", "Poor"], ["3", "متوسطة", "Fair"], ["4", "جيدة", "Good"], ["5", "كاملة", "Complete"]] }
  ];

  const CAT_ITEMS = [
    ["الكحة: من لا توجد (0) إلى طول الوقت (5)", "Cough: never (0) to all the time (5)"],
    ["البلغم في الصدر: لا يوجد (0) إلى ممتلئ (5)", "Phlegm: none (0) to completely full (5)"],
    ["ضيق أو كتمة الصدر: لا يوجد (0) إلى شديد (5)", "Chest tightness: none (0) to severe (5)"],
    ["النهجان مع طلوع دور سلم: لا يوجد (0) إلى شديد (5)", "Breathless on one flight of stairs: not at all (0) to very (5)"],
    ["تأثر أعمال البيت: لا يوجد (0) إلى شديد (5)", "Limits at home: none (0) to severe (5)"],
    ["الثقة في الخروج من البيت: كاملة (0) إلى معدومة (5)", "Confidence leaving home: full (0) to none (5)"],
    ["النوم: عميق (0) إلى سيئ بسبب الصدر (5)", "Sleep: sound (0) to poor because of lungs (5)"],
    ["الطاقة: كثيرة (0) إلى معدومة (5)", "Energy: plenty (0) to none (5)"]
  ];

  const GROUPS = [
    ["severity", "شدة الحالة الآن", "Severity right now"],
    ["heart", "النوم وتورم الساقين", "Lying flat and leg swelling"],
    ["general", "أعراض عامة", "General symptoms"],
    ["body", "قياسات الجسم (اختياري)", "Body measurements (optional)"],
    ["lung", "قياسات وظائف التنفس السابقة (اختياري)", "Lung function results (optional)"]
  ];

  const LEVELS = {
    act: { well_controlled: ["سيطرة جيدة", "Well controlled"], not_well_controlled: ["سيطرة غير كافية", "Not well controlled"], very_poorly_controlled: ["سيطرة ضعيفة جداً", "Very poorly controlled"] },
    cat: { low: ["تأثير منخفض", "Low impact"], medium: ["تأثير متوسط", "Medium impact"], high: ["تأثير مرتفع", "High impact"], very_high: ["تأثير مرتفع جداً", "Very high impact"] }
  };

  const core = () => root.HealthVibes.RespiratoryCore;
  const isEn = () => (root.i18n?.currentLanguage || root.document?.documentElement?.lang || "ar").toLowerCase().startsWith("en");
  const t = (ar, en) => (isEn() ? en : ar);
  const el = id => root.document.getElementById(id);
  const inputId = key => `respExt_${key}`;

  function helpHtml(id, ar, en) {
    return `<details class="resp-help"><summary aria-label="${t("شرح السؤال", "Explain this question")}">؟</summary><small id="${id}">${t(ar, en)}</small></details>`;
  }

  function choiceHtml(f) {
    return `<div class="resp-field"><div class="resp-label"><span id="${inputId(f.key)}_label">${t(f.ar, f.en)}</span>${helpHtml(`${inputId(f.key)}_help`, f.helpAr, f.helpEn)}</div>
      <div id="${inputId(f.key)}" class="choice-row three" role="group" aria-labelledby="${inputId(f.key)}_label" aria-describedby="${inputId(f.key)}_help">
        ${f.options.map(([v, ar, en]) => `<button type="button" class="choice" data-resp-field="${f.key}" data-resp-value="${v}" aria-pressed="false">${t(ar, en)}</button>`).join("")}
      </div></div>`;
  }

  function selectHtml(kind, index, label, options) {
    const id = `respExt_${kind}_${index}`;
    return `<label for="${id}">${index + 1}. ${label}</label><select id="${id}" data-resp-${kind}="${index}"><option value="">${t("اختر", "Choose")}</option>${options.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select>`;
  }

  function render() {
    const host = el("respiratoryExtendedFields");
    if (!host) return;
    const saved = host.dataset.ready ? read() : null;
    host.innerHTML = GROUPS.map(([group, ar, en]) => `
      <fieldset class="resp-group"><legend>${t(ar, en)}</legend>
        ${CHOICES.filter(f => f.group === group).map(choiceHtml).join("")}
        <div class="resp-grid">${NUMBERS.filter(f => f.group === group).map(f => `<div><label for="${inputId(f.key)}">${t(f.ar, f.en)}</label><input id="${inputId(f.key)}" type="number" inputmode="decimal" min="${f.min}" max="${f.max}" step="${f.step}"></div>`).join("")}</div>
        ${group === "body" ? '<div id="respExtBmi" class="field-hint" role="status" aria-live="polite"></div>' : ""}
        ${group === "lung" ? '<div id="respExtPef" class="field-hint" role="status" aria-live="polite"></div>' : ""}
      </fieldset>`).join("") + `
      <details id="respExtActPanel" class="resp-group"><summary>${t("اختبار السيطرة على الربو (5 أسئلة)", "Asthma control questions (5)")}</summary>
        ${ACT_ITEMS.map((q, i) => selectHtml("act", i, t(q.ar, q.en), q.options.map(([v, a, e]) => [v, t(a, e)]))).join("")}
        <div id="respExtActResult" class="field-hint" role="status" aria-live="polite"></div></details>
      <details id="respExtCatPanel" class="resp-group"><summary>${t("تأثير السدة الرئوية (8 أسئلة)", "COPD impact questions (8)")}</summary>
        ${CAT_ITEMS.map((q, i) => selectHtml("cat", i, t(q[0], q[1]), [0, 1, 2, 3, 4, 5].map(n => [String(n), String(n)]))).join("")}
        <div id="respExtCatResult" class="field-hint" role="status" aria-live="polite"></div></details>`;
    host.dataset.ready = "true";
    apply(saved || {});
  }

  function profile() {
    const dob = el("profileDob")?.value;
    let age = null;
    if (dob) {
      const born = new Date(dob);
      const now = new Date();
      age = now.getFullYear() - born.getFullYear() - (now < new Date(now.getFullYear(), born.getMonth(), born.getDate()) ? 1 : 0);
    }
    const sex = String(el("profileSex")?.value || "").toLowerCase();
    return { age: Number.isFinite(age) && age >= 0 ? age : null, sex: ["male", "female"].includes(sex) ? sex : null, smokingStatus: root.document.querySelector("#cigaretteSmokingStatusChoices .choice.active")?.dataset.smokingStatus || "unknown" };
  }

  function read() {
    const raw = {};
    CHOICES.forEach(f => { raw[f.key] = el(inputId(f.key))?.querySelector(".choice.active")?.dataset.respValue || "unknown"; });
    NUMBERS.forEach(f => { raw[f.key] = el(inputId(f.key))?.value.trim() || ""; });
    const answers = (kind, count) => {
      const values = Array.from({ length: count }, (_, i) => el(`respExt_${kind}_${i}`)?.value || "");
      return values.some(Boolean) ? values : [];
    };
    raw.actAnswers = answers("act", 5);
    raw.catAnswers = answers("cat", 8);
    return raw;
  }

  function apply(raw = {}) {
    CHOICES.forEach(f => {
      el(inputId(f.key))?.querySelectorAll(".choice").forEach(b => {
        const on = b.dataset.respValue === (raw[f.key] || "unknown");
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", String(on));
      });
    });
    NUMBERS.forEach(f => { if (el(inputId(f.key))) el(inputId(f.key)).value = raw[f.key] ?? ""; });
    [["act", 5, raw.actAnswers], ["cat", 8, raw.catAnswers]].forEach(([kind, count, values]) => {
      for (let i = 0; i < count; i++) if (el(`respExt_${kind}_${i}`)) el(`respExt_${kind}_${i}`).value = values?.[i] ?? "";
    });
    refresh();
  }

  function normalize() {
    return core().normalizeExtendedInputs(read(), profile());
  }

  function validate(en = isEn()) {
    return normalize().errors.map(e => {
      if (e.field === "actAnswers") return { field: "respExtActPanel", message: en ? "Answer all 5 asthma questions or leave them all empty." : "أجب عن أسئلة الربو الخمسة كلها أو اتركها كلها فارغة." };
      if (e.field === "catAnswers") return { field: "respExtCatPanel", message: en ? "Answer all 8 COPD questions or leave them all empty." : "أجب عن أسئلة السدة الرئوية الثمانية كلها أو اتركها كلها فارغة." };
      const f = NUMBERS.find(n => n.key === e.field);
      return { field: inputId(e.field), message: en ? `${f.en}: enter a value from ${e.min} to ${e.max}, or leave it empty.` : `${f.ar}: أدخل قيمة من ${e.min} إلى ${e.max} أو اتركها فارغة.` };
    });
  }

  function band(kind, value) {
    return value ? LEVELS[kind][value][isEn() ? 1 : 0] : "";
  }

  function refresh() {
    if (!el("respExtBmi")) return;
    const { value } = normalize();
    const p = profile();
    el("respExtBmi").textContent = value.bmi ? `${t("مؤشر كتلة الجسم", "BMI")}: ${value.bmi.value}` : "";
    el("respExtPef").textContent = !value.pef ? "" : value.pef.percent === null
      ? t("سجّل السن والنوع والطول لحساب النسبة المتوقعة.", "Add age, sex and height to compare with the predicted value.")
      : `PEF: ${value.pef.percent}% ${t("من المتوقع", "of predicted")} (${value.pef.predicted})`;
    el("respExtActResult").textContent = value.act.score === null ? "" : `${value.act.score}/25 - ${band("act", value.act.band)}`;
    el("respExtCatResult").textContent = value.cat.score === null ? "" : `${value.cat.score}/40 - ${band("cat", value.cat.band)}`;
    const asthmaChoice = root.document.querySelector("#asthmaCopdChoices .choice.active");
    const asthma = /^(نعم|yes)$/i.test(asthmaChoice?.dataset?.hvSource || asthmaChoice?.textContent.trim() || "") || value.act.score !== null;
    el("respExtActPanel").hidden = !asthma;
    el("respExtCatPanel").hidden = !(core().isCatEligible(p) || value.cat.score !== null);
  }

  /** Fill empty fields from the medical profile; never overwrite an answer (#186). */
  function prefillFromProfile() {
    [["heightCm", "profileHeight"], ["weightKg", "profileWeight"]].forEach(([key, source]) => {
      const target = el(inputId(key));
      if (target && !target.value && el(source)?.value) target.value = el(source).value;
    });
    // The profile select shows "never" by default, so only a saved answer counts.
    const saved = root._cachedUserDoc || {};
    const smoking = String(saved.smokingStatus || saved.smoking_status || "").toLowerCase();
    const mapped = { never: "never", current: "current", former: "former" }[smoking];
    const active = root.document.querySelector("#cigaretteSmokingStatusChoices .choice.active");
    if (mapped && active?.dataset.smokingStatus === "unknown") root.document.querySelector(`#cigaretteSmokingStatusChoices [data-smoking-status="${mapped}"]`)?.click();
    refresh();
  }

  function isOxygenUnmeasured() {
    return Boolean(el("oxygenNotMeasured")?.checked);
  }

  function syncOxygen() {
    const input = el("oxygenInput");
    if (!input) return;
    input.disabled = isOxygenUnmeasured();
    if (input.disabled) input.value = "";
    input.dispatchEvent(new root.Event("input", { bubbles: true }));
  }

  function summary(en = isEn()) {
    const { value } = normalize();
    const parts = CHOICES.filter(f => !["unknown", "no", "none", "sentences"].includes(value[f.key]))
      .map(f => `${en ? f.en : f.ar} ${f.options.find(o => o[0] === value[f.key])[en ? 2 : 1]}`);
    if (value.act.score !== null) parts.push(`ACT ${value.act.score}/25`);
    if (value.cat.score !== null) parts.push(`CAT ${value.cat.score}/40`);
    if (value.pef) parts.push(`PEF ${value.pef.measured}`);
    if (value.bmi) parts.push(`BMI ${value.bmi.value}`);
    return parts.join(" • ") || (en ? "No additional findings recorded" : "لا توجد إضافات مسجلة");
  }

  let openedAt = null;
  function startTimer() { if (openedAt === null) openedAt = Date.now(); }
  function completionSeconds() { return openedAt === null ? null : Math.round((Date.now() - openedAt) / 1000); }
  function resetTimer() { openedAt = null; }

  function init() {
    if (!el("respiratoryExtendedFields")) return;
    render();
    const screen = el("screen-assessment") || el("respiratoryExtendedFields");
    screen.addEventListener("focusin", startTimer);
    screen.addEventListener("click", event => {
      startTimer();
      const button = event.target.closest?.("[data-resp-field]");
      if (button) {
        button.parentElement.querySelectorAll(".choice").forEach(b => {
          b.classList.toggle("active", b === button);
          b.setAttribute("aria-pressed", String(b === button));
        });
      }
      root.setTimeout(refresh, 0);
    });
    el("respiratoryExtendedFields").addEventListener("input", refresh);
    el("oxygenNotMeasured")?.addEventListener("change", syncOxygen);
    root.document.addEventListener("hv:languageChanged", render);
  }

  root.HealthVibes = root.HealthVibes || {};
  root.HealthVibes.RespiratoryForm = { init, render, read, apply, normalize, validate, summary, refresh, prefillFromProfile, isOxygenUnmeasured, syncOxygen, completionSeconds, resetTimer, CHOICES, NUMBERS, ACT_ITEMS, CAT_ITEMS };
  if (root.document) {
    if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(window);
