/** Offline page: shows the emergency card and the PIN-protected reports. Text is set with textContent only. */
(function () {
  "use strict";
  const vault = window.HealthVibes.Expansion.Vault;
  const el = (tag, text) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; return n; };
  const labels = { name: "الاسم · Name", bloodGroup: "فصيلة الدم · Blood group", conditions: "أمراض مزمنة · Conditions", allergies: "حساسية · Allergies", medicines: "أدوية · Medicines", contactName: "شخص للطوارئ · Emergency contact", contactPhone: "تليفونه · Phone" };
  const day = iso => new Date(iso).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" });

  const card = vault.readCard(), cardBox = document.getElementById("card");
  if (!card) cardBox.append(el("p", "مفيش كارت محفوظ على الجهاز ده. · No card is saved on this device."));
  else {
    const dl = el("dl");
    vault.CARD_FIELDS.filter(k => card[k]).forEach(k => {
      const dd = el("dd");
      if (k === "contactPhone") { const a = el("a", card[k]); a.href = `tel:${card[k].replace(/[^\d+]/g, "")}`; dd.append(a); } else dd.textContent = card[k];
      dl.append(el("dt", labels[k]), dd);
    });
    dl.append(el("dt", `اتحدث ${day(card.savedAt)}`));
    cardBox.append(dl);
  }

  const out = document.getElementById("reports");
  document.getElementById("open").addEventListener("submit", async e => {
    e.preventDefault();
    out.replaceChildren(el("p", "بنفتح..."));
    try {
      const { savedAt, reports } = await vault.openReports(document.getElementById("pin").value);
      out.replaceChildren(el("p", `اتحفظت ${day(savedAt)}. ممكن يكون فيه أحدث على الموقع.`));
      reports.forEach(r => {
        const a = el("article");
        a.append(el("h3", r.title), el("p", `${r.doctorName || ""} · ${r.date || ""}`));
        const dl = el("dl");
        (r.lines || []).forEach(l => dl.append(el("dt", l[0]), el("dd", l[1])));
        a.append(dl);
        out.append(a);
      });
    } catch (err) {
      const text = { NOTHING_SAVED: "مفيش تقارير محفوظة على الجهاز ده.", WRONG_PIN: "الرقم السري غلط.", REPORTS_REMOVED: "اتمسحت التقارير من الجهاز بعد محاولات غلط كتير. هتلاقيها في حسابك." }[err.message] || "ماقدرناش نفتح التقارير.";
      out.replaceChildren(el("p", text));
    }
    document.getElementById("pin").value = "";
  });
})();
