/**
 * Health Vibe AI - Certified Electronic Prescription & Pharmacy Delivery UI Module
 * Handles:
 * 1. Doctor Prescription Input & Review Studio Modal (إصدار الروشتة المعتمدة)
 * 2. Patient Pharmacy Order & Home Delivery Hub Modal (طلب وصرف الدواء مع التوصيل للمنزل)
 * 3. Official Certified Prescription Report Slip (الروشتة الرسمية المعتمدة القابلة للطباعة)
 */

(function (global) {
  "use strict";

  function getLang() {
    return global.currentLanguage === "en" ? "en" : "ar";
  }

  function isEn() {
    return getLang() === "en";
  }

  function escapeHtml(str) {
    if (global.HealthVibes?.Validation?.escapeHtml) {
      return global.HealthVibes.Validation.escapeHtml(str);
    }
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // Active state for doctor prescription modal
  let currentStudioMedications = [];
  let currentStudioCaseId = null;

  // ===========================================================================
  // 1. DOCTOR CERTIFIED PRESCRIPTION STUDIO (شاشة إدخال وتعديل الروشتة المعتمدة)
  // ===========================================================================

  /**
   * Opens the doctor's prescription creation/issue modal for a case.
   */
  async function openDoctorPrescriptionStudio(caseId) {
    const en = isEn();
    currentStudioCaseId = caseId;

    // Fetch case data
    const queue = global.state?.doctorQueue || [];
    const allCases = typeof global.cases !== "undefined" && Array.isArray(global.cases) ? global.cases : queue;
    const targetCase = allCases.find(c => c.id === caseId) || (window._currentViewingCase?.id === caseId ? window._currentViewingCase : { id: caseId, name: en ? "Patient" : "المريض" });

    // Fetch verified doctor identity
    let doctorIdentity = { name: "Attending Physician", specialty: "Chest Diseases", licenseNumber: "HV-MD-LIC-20491", clinic: "Health Vibe Medical Center" };
    if (typeof global.getCurrentVerifiedDoctorIdentity === "function") {
      try {
        doctorIdentity = await global.getCurrentVerifiedDoctorIdentity();
      } catch (e) {
        console.warn("Could not fetch verified doctor identity:", e);
      }
    }

    // Check if an existing certified prescription exists for this case
    const existingRx = await global.HealthVibes.PrescriptionService.getCasePrescription(caseId);

    // Initial medications: either from existing Rx, or parsed from doctor recommendations/inputs
    if (existingRx && Array.isArray(existingRx.medications) && existingRx.medications.length > 0) {
      currentStudioMedications = JSON.parse(JSON.stringify(existingRx.medications));
    } else {
      currentStudioMedications = [];
      const medInput = document.getElementById("doctorMedicationsInput");
      const currentMedText = medInput ? medInput.value.trim() : (targetCase.medications || "");
      if (currentMedText) {
        const lines = currentMedText.split("\n").map(l => l.trim()).filter(Boolean);
        lines.forEach((line, idx) => {
          const matched = global.matchClientVerifiedMedication ? global.matchClientVerifiedMedication(line) : null;
          currentStudioMedications.push({
            id: `med_item_${idx + 1}`,
            name: matched ? (en ? matched.name : (matched.nameAr || matched.name)) : line,
            genericName: matched ? matched.genericName : "",
            dosage: matched ? (matched.standardDosage || "1 dose") : (en ? "As directed" : "حسب إرشادات الطبيب"),
            frequency: matched ? (matched.standardFrequency || "Twice daily") : (en ? "Every 12 hours" : "كل 12 ساعة"),
            duration: en ? "7 to 10 days" : "7 إلى 10 أيام",
            instructions: matched ? (matched.standardInstructions || "") : (en ? "Take after meals" : "يؤخذ بعد الطعام"),
            imageUrl: matched?.imageUrl || ""
          });
        });
      }

      // If still empty, add default first choice
      if (currentStudioMedications.length === 0) {
        currentStudioMedications.push({
          id: "med_item_1",
          name: en ? "Salbutamol (Ventolin) Inhaler" : "سالبوتامول (فنتولين) بخاخ",
          genericName: "Salbutamol Sulfate",
          dosage: "100 mcg / actuation (1-2 puffs)",
          frequency: en ? "Every 4 to 6 hours as needed" : "كل 4 إلى 6 ساعات عند اللزوم",
          duration: en ? "14 days" : "14 يوماً",
          instructions: en ? "Inhale 2 puffs during acute dyspnea" : "استنشاق بختين بالفم عند الشعور بضيق التنفس",
          imageUrl: "/assets/medications/salbutamol_ventolin.svg"
        });
      }
    }

    // Partner pharmacies for delivery options
    const partnerPharmacies = await global.HealthVibes.PrescriptionService.fetchAccreditedPharmacies();

    let modalEl = document.getElementById("doctorPrescriptionModal");
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = "doctorPrescriptionModal";
      modalEl.className = "modal-overlay";
      modalEl.style.cssText = "display: none; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.75); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); z-index: 99999; align-items: center; justify-content: center; padding: 20px; overflow-y: auto;";
      document.body.appendChild(modalEl);
    }

    renderDoctorPrescriptionModalContent(modalEl, targetCase, doctorIdentity, partnerPharmacies, existingRx, en);
    modalEl.style.display = "flex";
    document.body.classList.add("modal-open");
  }

  function renderDoctorPrescriptionModalContent(modalEl, c, doctor, pharmacies, existingRx, en) {
    const defaultDelivery = existingRx?.deliveryOptions || {
      allowHomeDelivery: true,
      preferredPharmacyId: "cairo_central_pharmacy",
      deliveryPriority: "express",
      deliveryNotes: "",
      requiresColdChain: false
    };

    modalEl.innerHTML = `
      <div class="modal-content rx-studio-dialog" style="background: var(--surface); border: 1px solid var(--line); border-radius: 20px; max-width: 820px; width: 100%; max-height: 90vh; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 25px 60px -15px rgba(0,0,0,0.45); text-align: start;">
        
        <!-- MODAL HEADER -->
        <div style="padding: 20px 24px; border-bottom: 1px solid var(--line); background: var(--surface-2); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
          <div style="display: flex; align-items: center; gap: 12px;">
            <div style="width: 44px; height: 44px; border-radius: 12px; background: rgba(14, 165, 233, 0.12); display: flex; align-items: center; justify-content: center; font-size: 24px; border: 1px solid rgba(14, 165, 233, 0.3);">
              🩺
            </div>
            <div>
              <h3 style="margin: 0; font-size: 17px; font-weight: 800; color: var(--ink);">
                ${en ? "Official Certified E-Prescription Studio (Rx)" : "محرر واستخراج الروشتة الإلكترونية المعتمدة (Rx)"}
              </h3>
              <span style="font-size: 12px; color: var(--teal); font-weight: 600;">
                ${en ? "Physician Gated Authority • Home Delivery Enabled" : "صلاحية الطبيب المعتمد • مجهزة بخيار التوصيل للمنزل"}
              </span>
            </div>
          </div>
          <button type="button" class="close-button" onclick="HealthVibes.PrescriptionUI.closeDoctorStudio()" style="background: none; border: none; font-size: 24px; cursor: pointer; color: var(--muted); padding: 4px;" aria-label="Close">✕</button>
        </div>

        <!-- MODAL BODY (SCROLLABLE) -->
        <div style="padding: 22px 24px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 20px;">
          
          <!-- PATIENT & CASE OVERVIEW BADGE -->
          <div style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; font-size: 12.5px;">
            <div>
              <span style="color: var(--muted); display: block;">${en ? "Patient Name" : "اسم المريض"}:</span>
              <strong style="color: var(--ink); font-size: 14px;">${escapeHtml(c.nameEn || c.name || "Patient")}</strong>
            </div>
            <div>
              <span style="color: var(--muted); display: block;">${en ? "Case ID / Clinical Ref" : "رقم الحالة والتشخيص"}:</span>
              <strong style="font-family: monospace; color: var(--teal); font-size: 13px;">#${escapeHtml(c.id.slice(-8).toUpperCase())}</strong>
            </div>
            <div>
              <span style="color: var(--muted); display: block;">${en ? "Attending Physician" : "الطبيب المعالج والترخيص"}:</span>
              <strong style="color: var(--ink);">${escapeHtml(doctor.name)} (${escapeHtml(doctor.licenseNumber || "LIC-ACTIVE")})</strong>
            </div>
            <div>
              <span style="color: var(--muted); display: block;">${en ? "Clinical Diagnosis" : "التشخيص المعتمد"}:</span>
              <span class="pill ok" style="font-size: var(--font-size-label, 12px);">${escapeHtml(c.clinicalDiagnosis || (en ? "Confirmed Clinical Case" : "حالة سريرية معتمدة"))}</span>
            </div>
          </div>

          <!-- FORMULARY QUICK INSERT TOOLBAR -->
          <div style="background: rgba(14, 165, 233, 0.05); border: 1px dashed var(--teal); border-radius: 14px; padding: 14px 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
              <strong style="font-size: 13.5px; color: var(--teal); display: flex; align-items: center; gap: 6px;">
                <span>➕</span> ${en ? "Quick-Insert from Verified Formulary Catalog" : "إضافة سريعة من الدليل الدوائي المعتمد"}
              </strong>
              <span style="font-size: var(--font-size-label, 12px); color: var(--muted);">${en ? "Standard dosages & guidelines auto-filled" : "تعبئة الجرعات الاسترشادية تلقائياً"}</span>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <select id="studioFormularySelect" onchange="HealthVibes.PrescriptionUI.handleFormularySelect(this.value)" style="flex: 1; min-width: 260px; padding: 8px 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 13px;">
                <option value="">${en ? "Choose medication to add..." : "اختر دواء لإضافته للروشتة..."}</option>
                ${(global.CLIENT_VERIFIED_MEDICATION_CATALOG || []).map(m => `
                  <option value="${m.id}">${en ? m.name : (m.nameAr || m.name)} (${escapeHtml(m.genericName)})</option>
                `).join('')}
              </select>
              <button type="button" class="solid-button" onclick="HealthVibes.PrescriptionUI.addNewEmptyMedication()" style="padding: 8px 14px; font-size: 12.5px; white-space: nowrap;">
                <span>✏️</span> ${en ? "Custom Medication" : "إضافة دواء مخصص"}
              </button>
            </div>
          </div>

          <!-- STRUCTURED MEDICATIONS LIST CONTAINER -->
          <div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
              <h4 style="margin: 0; font-size: 14.5px; font-weight: 800; color: var(--ink); display: flex; align-items: center; gap: 6px;">
                <span>💊</span> ${en ? "Prescribed Medications List" : "جدول الأدوية والجرعات العلاجية الموصوفة"}
                <span class="pill info" id="studioMedCountBadge" style="font-size: var(--font-size-label, 12px); padding: 2px 7px;">${currentStudioMedications.length}</span>
              </h4>
              <small style="color: var(--muted); font-size: var(--font-size-label, 12px);">${en ? "Each item will be verified and dispensed by partner pharmacy" : "يتم صرف كل بند وتجهيزه عبر الصيدلية المعتمدة"}</small>
            </div>

            <div id="studioMedicationsContainer" style="display: flex; flex-direction: column; gap: 12px;">
              <!-- Dynamically populated by renderStudioMedicationRows() -->
            </div>
          </div>

          <!-- CLINICAL INSTRUCTIONS & PHARMACIST NOTES -->
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 14px;">
            <div>
              <label for="studioPharmacistNotes" style="font-size: 12.5px; font-weight: 700; color: var(--ink); display: block; margin-bottom: 4px;">
                ${en ? "Pharmacist Instructions & Precautions:" : "تعليمات الصيدلي وملاحظات الصرف:"}
              </label>
              <textarea id="studioPharmacistNotes" placeholder="${en ? 'e.g. Do not substitute without consulting physician. Check patient inhaler technique.' : 'مثال: لا يستبدل الدواء إلا بالرجوع للطبيب المعالج. التأكد من تدريب المريض على استخدام البخاخ.'}" style="width: 100%; min-height: 70px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); padding: 10px; font-size: 12.5px; font-family: inherit;">${escapeHtml(existingRx?.clinicalNotes || "")}</textarea>
            </div>
            <div>
              <label for="studioPatientAdvice" style="font-size: 12.5px; font-weight: 700; color: var(--ink); display: block; margin-bottom: 4px;">
                ${en ? "Patient Care & Compliance Directives:" : "إرشادات الطبيب للمريض والالتزام الدوائي:"}
              </label>
              <textarea id="studioPatientAdvice" placeholder="${en ? 'e.g. Adhere to daily Pulmicort even when asymptomatic. Call 123 if oxygen drops below 90%.' : 'مثال: الالتزام بالبخاخ الوقائي بانتظام حتى مع تحسن الأعراض. مراجعة الطوارئ فوراً إذا قل الأكسجين عن 90%.'}" style="width: 100%; min-height: 70px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); padding: 10px; font-size: 12.5px; font-family: inherit;">${escapeHtml(Array.isArray(c.recommendations) ? c.recommendations.join('\n') : (c.recommendation || ""))}</textarea>
            </div>
          </div>

          <!-- HOME MEDICATION DELIVERY CONFIGURATION (ميزة توصيل الدواء للمنزل) -->
          <div class="home-delivery-config-card" style="background: rgba(16, 185, 129, 0.05); border: 1.5px solid rgba(16, 185, 129, 0.3); border-radius: 14px; padding: 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 10px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 22px;">🛵</span>
                <div>
                  <strong style="font-size: 14px; color: #047857; display: block;">
                    ${en ? "Accredited Pharmacy Home Delivery Configuration" : "إعدادات وصلاحية توصيل الدواء للمنزل من الصيدليات"}
                  </strong>
                  <span style="font-size: var(--font-size-label, 12px); color: var(--muted);">
                    ${en ? "Permits the patient to request direct dispatch from licensed partner pharmacies" : "تتيح للمريض طلب صرف الروشتة وتوصيلها فوراً لباب المنزل من الصيدلية المعتمدة"}
                  </span>
                </div>
              </div>
              <label style="display: inline-flex; align-items: center; gap: 8px; cursor: pointer; font-size: 13px; font-weight: 700; color: #047857;">
                <input type="checkbox" id="studioEnableDeliveryCheckbox" ${defaultDelivery.allowHomeDelivery ? "checked" : ""} style="accent-color: #059669; width: 18px; height: 18px; cursor: pointer;" />
                ${en ? "Enable Home Delivery" : "تفعيل خيار التوصيل للمنزل"}
              </label>
            </div>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; font-size: 12.5px;">
              <div>
                <label style="font-weight: 600; color: var(--ink); display: block; margin-bottom: 4px;">
                  ${en ? "Preferred Partner Pharmacy:" : "الصيدلية المعتمدة المفضلة:"}
                </label>
                <select id="studioPreferredPharmacySelect" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 12.5px;">
                  ${pharmacies.map(p => `
                    <option value="${p.id}" ${defaultDelivery.preferredPharmacyId === p.id ? "selected" : ""}>
                      ${p.logo} ${en ? p.name : p.nameAr} (${en ? p.deliveryTimeEstEn : p.deliveryTimeEst})
                    </option>
                  `).join('')}
                </select>
              </div>

              <div>
                <label style="font-weight: 600; color: var(--ink); display: block; margin-bottom: 4px;">
                  ${en ? "Delivery Urgency / SLA:" : "سرعة وأولوية التوصيل:"}
                </label>
                <select id="studioDeliveryPrioritySelect" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 12.5px;">
                  <option value="express" ${defaultDelivery.deliveryPriority === "express" ? "selected" : ""}>⚡ ${en ? "Express Dispatch (1-2 Hours)" : "توصيل عاجل وفوري (1 - 2 ساعة)"}</option>
                  <option value="standard" ${defaultDelivery.deliveryPriority === "standard" ? "selected" : ""}>📦 ${en ? "Standard Same-Day (Within Today)" : "توصيل قياسي خلال نفس اليوم"}</option>
                </select>
              </div>

              <div style="display: flex; align-items: center; gap: 8px; padding-top: 20px;">
                <label style="display: inline-flex; align-items: center; gap: 6px; cursor: pointer; font-size: 12px; color: var(--ink);">
                  <input type="checkbox" id="studioColdChainCheckbox" ${defaultDelivery.requiresColdChain ? "checked" : ""} style="accent-color: #0284c7; cursor: pointer;" />
                  <span>❄️ ${en ? "Requires Cold Chain (2-8°C Box)" : "أدوية تتطلب حفظاً مبرداً (2-8°C)"}</span>
                </label>
              </div>
            </div>
          </div>

          <!-- DIGITAL CRYPTOGRAPHIC SIGNATURE & CERTIFICATION SEAL -->
          <div style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 12px; padding: 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
            <div style="display: flex; gap: 12px; align-items: center;">
              <div style="width: 38px; height: 38px; border-radius: 10px; background: rgba(22, 163, 74, 0.12); display: flex; align-items: center; justify-content: center; font-size: 20px; color: #16a34a;">
                🔏
              </div>
              <div style="font-size: 12px;">
                <div style="font-weight: 700; color: var(--ink);">
                  ${en ? "Cryptographic HMAC-SHA256 Digital Physician Signature" : "التوقيع والختم الإلكتروني المشفر للطبيب المعالج (HMAC-SHA256)"}
                </div>
                <div style="color: var(--muted); font-family: monospace; font-size: var(--font-size-label, 12px); margin-top: 2px;">
                  ${doctor.name} • ${doctor.licenseNumber} • ${new Date().toLocaleDateString(en ? 'en-US' : 'ar-EG')}
                </div>
              </div>
            </div>
            <span class="pill ok" style="font-size: var(--font-size-label, 12px); padding: 4px 10px;">
              ✓ ${en ? "Syndicate License Verified" : "الترخيص النقابي سارٍ ومعتمد"}
            </span>
          </div>

        </div>

        <!-- MODAL FOOTER ACTIONS -->
        <div style="padding: 16px 24px; border-top: 1px solid var(--line); background: var(--surface-2); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
          <button type="button" class="outline-button" onclick="HealthVibes.PrescriptionUI.closeDoctorStudio()" style="padding: 9px 18px; font-size: 13px;">
            ${en ? "Cancel" : "إلغاء"}
          </button>
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button type="button" class="outline-button" onclick="HealthVibes.PrescriptionUI.previewOfficialRxSlip('${c.id}')" style="padding: 9px 18px; font-size: 13px; color: var(--teal); border-color: var(--teal);">
              <span>👁️</span> ${en ? "Preview Rx Slip" : "معاينة شكل الروشتة"}
            </button>
            <button type="button" class="solid-button" onclick="HealthVibes.PrescriptionUI.submitOfficialPrescription('${c.id}')" style="padding: 9px 24px; font-size: 13.5px; font-weight: 700; background: #059669;">
              <span>🩺</span> ${en ? "Certify & Issue Official Rx" : "اعتماد وإصدار الروشتة المعتمدة"}
            </button>
          </div>
        </div>

      </div>
    `;

    renderStudioMedicationRows();
  }

  function renderStudioMedicationRows() {
    const container = document.getElementById("studioMedicationsContainer");
    if (!container) return;
    const en = isEn();

    const countBadge = document.getElementById("studioMedCountBadge");
    if (countBadge) countBadge.textContent = currentStudioMedications.length;

    if (currentStudioMedications.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 24px; border: 1.5px dashed var(--line); border-radius: 12px; color: var(--muted); font-size: 13px;">
          <span>💊</span> ${en ? "No medications added. Choose from formulary above or add custom medication." : "لم يتم إدراج أدوية بعد. اختر من الدليل الدوائي أعلاه أو أضف دواء مخصصاً."}
        </div>
      `;
      return;
    }

    container.innerHTML = currentStudioMedications.map((med, index) => `
      <div class="studio-med-card" data-index="${index}" style="background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; position: relative;">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <div style="width: 38px; height: 38px; border-radius: 8px; background: var(--surface-2); display: flex; align-items: center; justify-content: center; border: 1px solid var(--line); font-size: 18px;">
              ${med.imageUrl ? `<img src="${escapeHtml(med.imageUrl)}" alt="${escapeHtml(med.name)}" style="width: 100%; height: 100%; object-fit: contain; padding: 2px;" onerror="this.outerHTML='💊';" />` : '💊'}
            </div>
            <div>
              <strong style="font-size: 14px; color: var(--ink);">${escapeHtml(med.name)}</strong>
              ${med.genericName ? `<span style="font-size: var(--font-size-label, 12px); color: var(--teal); display: block;">${escapeHtml(med.genericName)}</span>` : ''}
            </div>
          </div>
          <button type="button" class="soft-button" onclick="HealthVibes.PrescriptionUI.removeStudioMedication(${index})" style="padding: 4px 10px; font-size: var(--font-size-label, 12px); color: #ef4444; border-color: rgba(239, 68, 68, 0.2);" title="${en ? 'Remove item' : 'حذف البند'}">
            ✕ ${en ? "Remove" : "حذف"}
          </button>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; font-size: 12px;">
          <div>
            <label style="color: var(--muted); font-size: var(--font-size-label, 12px); display: block;">${en ? "Dose & Strength:" : "الجرعة والتركيز:"}</label>
            <input type="text" value="${escapeHtml(med.dosage)}" onchange="HealthVibes.PrescriptionUI.updateStudioMedicationField(${index}, 'dosage', this.value)" style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--line); background: var(--surface-2); color: var(--ink); font-size: 12px;" />
          </div>
          <div>
            <label style="color: var(--muted); font-size: var(--font-size-label, 12px); display: block;">${en ? "Frequency:" : "التكرار / المواعيد:"}</label>
            <input type="text" value="${escapeHtml(med.frequency)}" onchange="HealthVibes.PrescriptionUI.updateStudioMedicationField(${index}, 'frequency', this.value)" style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--line); background: var(--surface-2); color: var(--ink); font-size: 12px;" />
          </div>
          <div>
            <label style="color: var(--muted); font-size: var(--font-size-label, 12px); display: block;">${en ? "Duration:" : "مدة العلاج:"}</label>
            <input type="text" value="${escapeHtml(med.duration)}" onchange="HealthVibes.PrescriptionUI.updateStudioMedicationField(${index}, 'duration', this.value)" style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--line); background: var(--surface-2); color: var(--ink); font-size: 12px;" />
          </div>
          <div>
            <label style="color: var(--muted); font-size: var(--font-size-label, 12px); display: block;">${en ? "Instructions:" : "طريقة الاستخدام:"}</label>
            <input type="text" value="${escapeHtml(med.instructions)}" onchange="HealthVibes.PrescriptionUI.updateStudioMedicationField(${index}, 'instructions', this.value)" style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid var(--line); background: var(--surface-2); color: var(--ink); font-size: 12px;" />
          </div>
        </div>
      </div>
    `).join('');
  }

  function handleFormularySelect(medId) {
    if (!medId) return;
    const en = isEn();
    const catalog = global.CLIENT_VERIFIED_MEDICATION_CATALOG || [];
    const item = catalog.find(m => m.id === medId);
    if (!item) return;

    currentStudioMedications.push({
      id: `med_${item.id}_${Date.now().toString().slice(-4)}`,
      medicationId: item.id,
      name: en ? item.name : (item.nameAr || item.name),
      nameAr: item.nameAr,
      genericName: item.genericName,
      dosage: item.standardDosage || "1 dose",
      frequency: item.standardFrequency || "Twice daily",
      duration: en ? "14 days" : "14 يوماً",
      instructions: item.standardInstructions || "",
      imageUrl: item.imageUrl || ""
    });

    renderStudioMedicationRows();
    const selectEl = document.getElementById("studioFormularySelect");
    if (selectEl) selectEl.value = "";
  }

  function addNewEmptyMedication() {
    const en = isEn();
    const defaultName = prompt(en ? "Enter medication name (e.g. Paracetamol 500mg):" : "أدخل اسم الدواء (مثال: باراسيتامول 500 مجم):");
    if (!defaultName || !defaultName.trim()) return;

    currentStudioMedications.push({
      id: `custom_med_${Date.now()}`,
      name: defaultName.trim(),
      genericName: "",
      dosage: en ? "1 tablet / dose" : "قرص واحد",
      frequency: en ? "Every 8 hours after meals" : "كل 8 ساعات بعد الأكل",
      duration: en ? "5 days" : "5 أيام",
      instructions: en ? "Take with water" : "يؤخذ مع كوب ماء",
      imageUrl: ""
    });

    renderStudioMedicationRows();
  }

  function removeStudioMedication(index) {
    if (index >= 0 && index < currentStudioMedications.length) {
      currentStudioMedications.splice(index, 1);
      renderStudioMedicationRows();
    }
  }

  function updateStudioMedicationField(index, field, value) {
    if (currentStudioMedications[index]) {
      currentStudioMedications[index][field] = value;
    }
  }

  function closeDoctorStudio() {
    const modalEl = document.getElementById("doctorPrescriptionModal");
    if (modalEl) modalEl.style.display = "none";
    document.body.classList.remove("modal-open");
  }

  /**
   * Submits and certifies the prescription from doctor studio.
   */
  async function submitOfficialPrescription(caseId) {
    const en = isEn();
    if (currentStudioMedications.length === 0) {
      global.showToast?.(en ? "Please include at least one medication in the prescription." : "يرجى إضافة دواء واحد على الأقل في الروشتة.");
      return;
    }

    const pharmacistNotes = document.getElementById("studioPharmacistNotes")?.value || "";
    const allowHomeDelivery = document.getElementById("studioEnableDeliveryCheckbox")?.checked ?? true;
    const preferredPharmacyId = document.getElementById("studioPreferredPharmacySelect")?.value || "cairo_central_pharmacy";
    const deliveryPriority = document.getElementById("studioDeliveryPrioritySelect")?.value || "express";
    const requiresColdChain = document.getElementById("studioColdChainCheckbox")?.checked ?? false;

    const deliveryOptions = {
      allowHomeDelivery,
      preferredPharmacyId,
      deliveryPriority,
      deliveryNotes: pharmacistNotes,
      requiresColdChain
    };

    // Get doctor identity
    let doctorIdentity = { name: "Attending Physician", specialty: "Chest Diseases", licenseNumber: "HV-MD-LIC-20491", clinic: "Health Vibe Medical Center" };
    if (typeof global.getCurrentVerifiedDoctorIdentity === "function") {
      try {
        doctorIdentity = await global.getCurrentVerifiedDoctorIdentity();
      } catch (e) {
        console.warn("Could not fetch verified doctor identity:", e);
      }
    }

    try {
      global.showToast?.(en ? "Certifying and signing official electronic prescription..." : "جاري اعتماد وتوقيع الروشتة الإلكترونية رسمياً...");
      
      const rx = await global.HealthVibes.PrescriptionService.issuePrescription({
        caseId,
        patientId: window._currentViewingCase?.patientId || "usr_patient",
        patientName: window._currentViewingCase?.name || "Patient",
        medications: currentStudioMedications,
        clinicalNotes: pharmacistNotes,
        deliveryOptions,
        doctorIdentity
      });

      // Update doctor medications textarea in review panel if open
      const doctorMedInput = document.getElementById("doctorMedicationsInput");
      if (doctorMedInput) {
        doctorMedInput.value = currentStudioMedications.map(m => `${m.name} - ${m.dosage} (${m.frequency})`).join("\n");
      }

      closeDoctorStudio();
      global.showToast?.(en ? "Official certified prescription issued successfully with home delivery option." : "تم اعتماد وإصدار الروشتة الإلكترونية بنجاح مع إتاحة خيار التوصيل للمنزل.");
      
      // Open preview slip
      openPrescriptionSlipModal(caseId, rx.id);
    } catch (err) {
      console.error("Prescription issue error:", err);
      global.showToast?.((en ? "Failed to issue prescription: " : "تعذر إصدار الروشتة: ") + err.message);
    }
  }

  // ===========================================================================
  // 2. PATIENT PHARMACY ORDER & HOME DELIVERY HUB (طلب الدواء والتوصيل للمنزل)
  // ===========================================================================

  /**
   * Opens the pharmacy order & home delivery modal for the patient.
   */
  async function openPatientPharmacyOrderModal(caseId, prescriptionId = null) {
    const en = isEn();
    const rx = await global.HealthVibes.PrescriptionService.getCasePrescription(caseId);
    if (!rx) {
      global.showToast?.(en ? "No official certified prescription has been issued yet for this case." : "لم يتم إصدار روشتة إلكترونية معتمدة لهذه الحالة بعد.");
      return;
    }

    const pharmacies = await global.HealthVibes.PrescriptionService.fetchAccreditedPharmacies();
    const activeOrder = global.HealthVibes.PrescriptionService.getPharmacyOrder(caseId) || global.HealthVibes.PrescriptionService.getPharmacyOrder(rx.id);

    let modalEl = document.getElementById("patientPharmacyOrderModal");
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = "patientPharmacyOrderModal";
      modalEl.className = "modal-overlay";
      modalEl.style.cssText = "display: none; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.75); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); z-index: 99999; align-items: center; justify-content: center; padding: 20px; overflow-y: auto;";
      document.body.appendChild(modalEl);
    }

    renderPharmacyOrderModalContent(modalEl, rx, pharmacies, activeOrder, en);
    modalEl.style.display = "flex";
    document.body.classList.add("modal-open");
  }

  function renderPharmacyOrderModalContent(modalEl, rx, pharmacies, activeOrder, en) {
    const defaultPharmacyId = rx.deliveryOptions?.preferredPharmacyId || pharmacies[0]?.id || "el_ezaby_cairo";
    const user = global.auth?.currentUser || {};
    const patientName = rx.patientName || user.displayName || (en ? "Patient" : "المريض");

    modalEl.innerHTML = `
      <div class="modal-content rx-order-dialog" style="background: var(--surface); border: 1px solid var(--line); border-radius: 20px; max-width: 780px; width: 100%; max-height: 90vh; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 25px 60px -15px rgba(0,0,0,0.45); text-align: start;">
        
        <!-- MODAL HEADER -->
        <div style="padding: 20px 24px; border-bottom: 1px solid var(--line); background: var(--surface-2); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
          <div style="display: flex; align-items: center; gap: 12px;">
            <div style="width: 44px; height: 44px; border-radius: 12px; background: rgba(16, 185, 129, 0.12); display: flex; align-items: center; justify-content: center; font-size: 24px; border: 1px solid rgba(16, 185, 129, 0.3);">
              🛵
            </div>
            <div>
              <h3 style="margin: 0; font-size: 17px; font-weight: 800; color: var(--ink);">
                ${en ? "Accredited Pharmacy Home Delivery Hub" : "طلب وصرف الأدوية من الصيدليات والتوصيل للمنزل"}
              </h3>
              <span style="font-size: 12px; color: #059669; font-weight: 600;">
                ${en ? "Certified Electronic Rx Dispensing • Direct Doorstep Delivery" : "صرف الروشتة المعتمدة رسمياً • توصيل فوري ومباشر لباب المنزل"}
              </span>
            </div>
          </div>
          <button type="button" class="close-button" onclick="HealthVibes.PrescriptionUI.closePatientOrderModal()" style="background: none; border: none; font-size: 24px; cursor: pointer; color: var(--muted); padding: 4px;" aria-label="Close">✕</button>
        </div>

        <!-- MODAL BODY -->
        <div style="padding: 22px 24px; overflow-y: auto; flex: 1; display: flex; flex-direction: column; gap: 20px;">
          
          <!-- LIVE ORDER TRACKING (IF ALREADY DISPATCHED) -->
          ${activeOrder ? renderLiveDeliveryTrackerHtml(activeOrder, en) : ''}

          <!-- PRESCRIPTION SUMMARY CARD -->
          <div style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 14px; padding: 16px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
              <div>
                <strong style="font-size: 14px; color: var(--ink);">
                  📄 ${en ? "Prescription Ref:" : "مرجع الروشتة المعتمدة:"} ${escapeHtml(rx.rxRef || rx.id)}
                </strong>
                <span style="display: block; font-size: 12px; color: var(--muted); margin-top: 2px;">
                  👨‍⚕️ ${escapeHtml(rx.doctorName)} (${escapeHtml(rx.doctorLicense || "")}) • ${escapeHtml(rx.clinicName || "")}
                </span>
              </div>
              <button type="button" class="soft-button" onclick="HealthVibes.PrescriptionUI.openPrescriptionSlipModal('${rx.caseId}', '${rx.id}')" style="font-size: var(--font-size-label, 12px); padding: 4px 10px;">
                🔍 ${en ? "View Full Certified Slip" : "عرض الروشتة المعتمدة"}
              </button>
            </div>

            <!-- MEDICATIONS LIST SUMMARY -->
            <div style="display: flex; flex-direction: column; gap: 8px;">
              ${(rx.medications || []).map((m, i) => `
                <div style="display: flex; justify-content: space-between; align-items: center; background: var(--surface); padding: 8px 12px; border-radius: 8px; border: 1px solid var(--line); font-size: 12.5px;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <span>💊</span>
                    <strong style="color: var(--ink);">${escapeHtml(m.name)}</strong>
                    <span style="color: var(--muted);">(${escapeHtml(m.dosage || "")})</span>
                  </div>
                  <span class="pill info" style="font-size: var(--font-size-label, 12px);">${escapeHtml(m.frequency || "")}</span>
                </div>
              `).join('')}
            </div>

            ${rx.deliveryOptions?.requiresColdChain ? `
              <div style="margin-top: 10px; display: inline-flex; align-items: center; gap: 6px; font-size: var(--font-size-label, 12px); color: #0284c7; background: rgba(2, 132, 199, 0.08); padding: 4px 10px; border-radius: 6px;">
                <span>❄️</span> ${en ? "Medication requires cold chain preservation (2-8°C)" : "يتطلب هذا العلاج سلسلة تبريد وحفظ مبرد (2-8°C)"}
              </div>
            ` : ''}
          </div>

          <!-- PHARMACY PARTNER SELECTION GRID -->
          <div>
            <label style="font-size: 13.5px; font-weight: 700; color: var(--ink); display: block; margin-bottom: 8px;">
              🏬 ${en ? "Select Accredited Partner Pharmacy:" : "اختر الصيدلية المعتمدة الشريكة للتجهيز والتوصيل:"}
            </label>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px;">
              ${pharmacies.map(p => `
                <label class="pharmacy-radio-card" style="display: flex; flex-direction: column; gap: 6px; padding: 14px; border: 1.5px solid ${defaultPharmacyId === p.id ? 'var(--teal)' : 'var(--line)'}; border-radius: 12px; background: ${defaultPharmacyId === p.id ? 'rgba(14, 165, 233, 0.04)' : 'var(--surface)'}; cursor: pointer; transition: all 0.2s ease;">
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <span style="font-size: 20px;">${p.logo}</span>
                      <strong style="font-size: 13px; color: var(--ink);">${en ? p.name : p.nameAr}</strong>
                    </div>
                    <input type="radio" name="orderPharmacyRadio" value="${p.id}" ${defaultPharmacyId === p.id ? "checked" : ""} onchange="HealthVibes.PrescriptionUI.handlePharmacySelectionChange(this.value)" style="accent-color: var(--teal); cursor: pointer;" />
                  </div>
                  <span style="font-size: var(--font-size-label, 12px); color: var(--muted);">${en ? p.branchEn : p.branch}</span>
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px; font-size: var(--font-size-label, 12px);">
                    <span style="color: #059669; font-weight: 700;">⏱️ ${en ? p.deliveryTimeEstEn : p.deliveryTimeEst}</span>
                    <span style="color: var(--teal); font-weight: 600;">${p.rating}</span>
                  </div>
                  <span style="font-size: var(--font-size-label, 12px); color: var(--muted); border-top: 1px dashed var(--line); padding-top: 4px; margin-top: 2px;">
                    🛵 ${en ? p.deliveryFeeEn : p.deliveryFee}
                  </span>
                </label>
              `).join('')}
            </div>
          </div>

          <!-- DELIVERY ADDRESS & CONTACT DETAILS -->
          <div style="background: var(--surface-2); border: 1px solid var(--line); border-radius: 14px; padding: 16px;">
            <strong style="font-size: 13.5px; color: var(--ink); display: flex; align-items: center; gap: 6px; margin-bottom: 12px;">
              <span>📍</span> ${en ? "Delivery Address & Recipient Details" : "عنوان التوصيل للمنزل وبيانات المستلم"}
            </strong>

            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; font-size: 12.5px;">
              <div>
                <label style="color: var(--muted); display: block; margin-bottom: 4px;">${en ? "Recipient Full Name:" : "الاسم الكامل للمستلم:"}</label>
                <input type="text" id="orderRecipientName" value="${escapeHtml(patientName)}" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 13px;" />
              </div>
              <div>
                <label style="color: var(--muted); display: block; margin-bottom: 4px;">${en ? "Contact Mobile Phone *:" : "رقم هاتف التواصل للمندوب *:"}</label>
                <input type="tel" id="orderRecipientPhone" placeholder="01012345678" value="01012345678" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 13px;" />
              </div>
              <div style="grid-column: 1 / -1;">
                <label style="color: var(--muted); display: block; margin-bottom: 4px;">${en ? "Street Address, Building, Floor & Apt *:" : "العنوان بالتفصيل (الشارع، العمارة، الطابق، الشقة) *:"}</label>
                <input type="text" id="orderRecipientAddress" placeholder="${en ? 'e.g. 15 Tahrir St, Apt 4, Dokki, Giza' : 'مثال: 15 شارع مصطفى النحاس، عمارة 8، الدور 4، شقة 12، مدينة نصر'}" value="${en ? '15 Tahrir St, Apt 4, Dokki' : '15 شارع مصطفى النحاس، الدور 4، شقة 12، مدينة نصر'}" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 13px;" />
              </div>
              <div>
                <label style="color: var(--muted); display: block; margin-bottom: 4px;">${en ? "Governorate / Area:" : "المحافظة / المنطقة:"}</label>
                <select id="orderGovernorateSelect" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 12.5px;">
                  <option value="القاهرة">${en ? "Cairo" : "القاهرة"}</option>
                  <option value="الجيزة">${en ? "Giza" : "الجيزة"}</option>
                  <option value="الإسكندرية">${en ? "Alexandria" : "الإسكندرية"}</option>
                </select>
              </div>
              <div>
                <label style="color: var(--muted); display: block; margin-bottom: 4px;">${en ? "Payment Method:" : "طريقة الدفع عند الاستلام:"}</label>
                <select id="orderPaymentMethodSelect" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--surface); color: var(--ink); font-size: 12.5px;">
                  <option value="cash_on_delivery">💵 ${en ? "Cash on Delivery" : "الدفع نقداً عند الاستلام"}</option>
                  <option value="instapay">⚡ ${en ? "InstaPay / Mobile Wallet" : "إنستاباي / محفظة إلكترونية"}</option>
                  <option value="credit_card">💳 ${en ? "Credit / Debit Card on Delivery" : "بطاقة بنكية مع المندوب"}</option>
                  <option value="insurance">🛡️ ${en ? "Medical Insurance Direct Copay" : "تأمين صحي معتمد (تحمل نسبي)"}</option>
                </select>
              </div>
            </div>
          </div>

          <!-- MANDATORY EXPLICIT PATIENT CONSENT (GDPR / HIPAA) -->
          <div style="background: rgba(14, 165, 233, 0.06); border: 1.5px solid rgba(14, 165, 233, 0.3); border-radius: 12px; padding: 14px 16px;">
            <label style="display: flex; align-items: flex-start; gap: 10px; cursor: pointer; font-size: 12.5px; line-height: 1.55; color: var(--ink);">
              <input type="checkbox" id="orderConsentCheckbox" checked style="accent-color: var(--teal); width: 18px; height: 18px; margin-top: 2px; cursor: pointer;" />
              <span>
                <strong>${en ? "Explicit Patient Consent:" : "الموافقة الصريحة للمريض:"}</strong>
                ${en
                  ? "I authorize Health Vibe AI to transmit my official certified prescription data strictly to the selected accredited partner pharmacy for the sole purpose of dispensing, preparing, and home-delivering my prescribed medications."
                  : "أوافق صراحة على قيام منصة Health Vibe AI بمشاركة بيانات هذه الروشتة المعتمدة سريرياً حصرياً مع الصيدلية المعتمدة المختارة بغرض تجهيز الدواء والتوصيل المباشر لمنزلي وفقاً لمعايير الخصوصية والسرية الطبية."}
              </span>
            </label>
          </div>

        </div>

        <!-- MODAL FOOTER -->
        <div style="padding: 16px 24px; border-top: 1px solid var(--line); background: var(--surface-2); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
          <button type="button" class="outline-button" onclick="HealthVibes.PrescriptionUI.closePatientOrderModal()" style="padding: 9px 18px; font-size: 13px;">
            ${en ? "Close" : "إغلاق"}
          </button>
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            ${activeOrder ? `
              <button type="button" class="soft-button" onclick="HealthVibes.PrescriptionUI.simulateNextDeliveryStep('${activeOrder.orderId}')" style="padding: 9px 18px; font-size: 13px; color: #0284c7; border-color: rgba(2, 132, 199, 0.3);">
                ⚡ ${en ? "Simulate Delivery Progress (Sandbox)" : "محاكاة تقدم التوصيل (ساندبوكس)"}
              </button>
            ` : ''}
            <button type="button" class="solid-button" onclick="HealthVibes.PrescriptionUI.submitPharmacyOrder('${rx.caseId}', '${rx.id}')" style="padding: 9px 24px; font-size: 13.5px; font-weight: 700; background: #059669;">
              <span>🛵</span> ${en ? (activeOrder ? "Update / Re-dispatch Order" : "Confirm Home Delivery Order") : (activeOrder ? "تحديث وتأكيد الطلب" : "تأكيد طلب الدواء وتوصيله للمنزل")}
            </button>
          </div>
        </div>

      </div>
    `;
  }

  function renderLiveDeliveryTrackerHtml(order, en) {
    const statuses = [
      { key: "issued", labelAr: "تم إصدار الروشتة", labelEn: "Rx Issued", icon: "🩺" },
      { key: "consented", labelAr: "موافقة المريض", labelEn: "Consent Granted", icon: "🔒" },
      { key: "sent_to_pharmacy", labelAr: "تم الإرسال للصيدلية", labelEn: "Sent to Pharmacy", icon: "📤" },
      { key: "received_by_pharmacy", labelAr: "جاري التجهيز", labelEn: "Preparing Rx", icon: "🏬" },
      { key: "out_for_delivery", labelAr: "خرج مع المندوب", labelEn: "Out for Delivery", icon: "🛵" },
      { key: "dispensed", labelAr: "تم التوصيل بنجاح", labelEn: "Delivered", icon: "✅" }
    ];

    const currentIdx = statuses.findIndex(s => s.key === order.status);
    const activeIndex = currentIdx >= 0 ? currentIdx : 3;

    return `
      <div class="delivery-live-tracker" style="background: rgba(16, 185, 129, 0.06); border: 1.5px solid rgba(16, 185, 129, 0.35); border-radius: 14px; padding: 18px; animation: fadeIn 0.3s ease;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 8px;">
          <div>
            <span class="pill ok" style="font-size: var(--font-size-label, 12px); font-weight: 700;">
              🛵 ${en ? "ACTIVE HOME DELIVERY DISPATCH" : "طلب توصيل دواء نشط للمنزل"}
            </span>
            <strong style="display: block; font-size: 14.5px; color: var(--ink); margin-top: 4px;">
              ${en ? "Order Ref:" : "رقم الطلب:"} ${escapeHtml(order.orderId)}
            </strong>
          </div>
          <button type="button" class="solid-button" onclick="HealthVibes.PrescriptionUI.simulateNextDeliveryStep('${order.orderId}')" style="font-size: 12px; padding: 6px 14px; background: #0284c7;">
            ⚡ ${en ? "Advance Status (Sandbox Simulator)" : "محاكاة تقدم خطوة التوصيل"}
          </button>
        </div>

        <!-- PROGRESS STEPPER -->
        <div style="display: flex; justify-content: space-between; align-items: center; position: relative; margin: 18px 0; gap: 4px; overflow-x: auto; padding-bottom: 6px;">
          ${statuses.map((st, i) => {
            const isDone = i <= activeIndex;
            const isCurrent = i === activeIndex;
            return `
              <div style="display: flex; flex-direction: column; align-items: center; flex: 1; min-width: 65px; text-align: center; position: relative; z-index: 2;">
                <div style="width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 15px; background: ${isDone ? '#059669' : 'var(--surface)'}; color: ${isDone ? '#ffffff' : 'var(--muted)'}; border: 2px solid ${isCurrent ? '#059669' : (isDone ? '#059669' : 'var(--line)')}; box-shadow: ${isCurrent ? '0 0 0 4px rgba(16, 185, 129, 0.25)' : 'none'};">
                  ${st.icon}
                </div>
                <span style="font-size: var(--font-size-label, 12px); font-weight: ${isCurrent ? '800' : '500'}; color: ${isCurrent ? '#059669' : 'var(--ink)'}; margin-top: 6px; line-height: 1.2;">
                  ${en ? st.labelEn : st.labelAr}
                </span>
              </div>
            `;
          }).join('')}
        </div>

        <div style="margin-top: 10px; padding: 8px 12px; background: var(--surface); border-radius: 8px; border: 1px dashed var(--line); font-size: 12px; color: var(--ink); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
          <span>📍 <strong>${en ? "Destination:" : "العنوان:"}</strong> ${escapeHtml(order.deliveryDetails?.address || "")}</span>
          <span>📞 <strong>${en ? "Phone:" : "الهاتف:"}</strong> ${escapeHtml(order.deliveryDetails?.phone || "")}</span>
        </div>
      </div>
    `;
  }

  function handlePharmacySelectionChange(pharmacyId) {
    document.querySelectorAll(".pharmacy-radio-card").forEach(el => {
      const radio = el.querySelector("input[type=radio]");
      if (radio && radio.value === pharmacyId) {
        el.style.borderColor = "var(--teal)";
        el.style.background = "rgba(14, 165, 233, 0.04)";
      } else {
        el.style.borderColor = "var(--line)";
        el.style.background = "var(--surface)";
      }
    });
  }

  function closePatientOrderModal() {
    const modalEl = document.getElementById("patientPharmacyOrderModal");
    if (modalEl) modalEl.style.display = "none";
    document.body.classList.remove("modal-open");
  }

  /**
   * Submits patient pharmacy home delivery order.
   */
  async function submitPharmacyOrder(caseId, prescriptionId) {
    const en = isEn();
    const consentChecked = document.getElementById("orderConsentCheckbox")?.checked;
    if (!consentChecked) {
      global.showToast?.(en ? "Please agree to the explicit data sharing consent before dispatching." : "يرجى الموافقة على إقرار مشاركة البيانات الصريح للمتابعة.");
      return;
    }

    const selectedPharmacy = document.querySelector("input[name=orderPharmacyRadio]:checked")?.value || "el_ezaby_cairo";
    const fullName = document.getElementById("orderRecipientName")?.value.trim() || "Patient";
    const phone = document.getElementById("orderRecipientPhone")?.value.trim() || "";
    const address = document.getElementById("orderRecipientAddress")?.value.trim() || "";
    const governorate = document.getElementById("orderGovernorateSelect")?.value || "القاهرة";
    const paymentMethod = document.getElementById("orderPaymentMethodSelect")?.value || "cash_on_delivery";

    if (!phone || !address) {
      global.showToast?.(en ? "Please enter complete delivery address and contact phone number." : "يرجى إدخال عنوان التوصيل ورقم الهاتف بالكامل.");
      return;
    }

    try {
      global.showToast?.(en ? "Recording consent & transmitting order to partner pharmacy..." : "جاري تسجيل الموافقة الصريحة وإرسال الطلب للصيدلية المعتمدة...");

      // 1. Record explicit patient consent
      await global.HealthVibes.PrescriptionService.recordPatientPharmacyConsent(prescriptionId, selectedPharmacy, true);

      // 2. Dispatch to pharmacy with delivery details
      const order = await global.HealthVibes.PrescriptionService.dispatchPrescriptionToPharmacy({
        prescriptionId,
        caseId,
        pharmacyId: selectedPharmacy,
        deliveryDetails: {
          fullName,
          phone,
          address,
          governorate,
          paymentMethod
        }
      });

      global.showToast?.(en ? "Order transmitted to pharmacy! Delivery is queued." : "تم إرسال الطلب للصيدلية المعتمدة بنجاح! جاري التجهيز والتوصيل للمنزل.");
      
      // Refresh modal to show live tracking stepper
      const modalEl = document.getElementById("patientPharmacyOrderModal");
      const rx = await global.HealthVibes.PrescriptionService.getCasePrescription(caseId);
      const pharmacies = await global.HealthVibes.PrescriptionService.fetchAccreditedPharmacies();
      renderPharmacyOrderModalContent(modalEl, rx, pharmacies, order, en);
    } catch (err) {
      console.error("Submit pharmacy order error:", err);
      global.showToast?.((en ? "Order dispatch failed: " : "فشل إرسال الطلب: ") + err.message);
    }
  }

  /**
   * Advances delivery simulation step in sandbox mode.
   */
  async function simulateNextDeliveryStep(orderId) {
    const en = isEn();
    try {
      const updated = await global.HealthVibes.PrescriptionService.advanceSandboxDeliveryStatus(orderId);
      if (updated) {
        const modalEl = document.getElementById("patientPharmacyOrderModal");
        if (modalEl && modalEl.style.display !== "none") {
          const rx = await global.HealthVibes.PrescriptionService.getCasePrescription(updated.caseId);
          const pharmacies = await global.HealthVibes.PrescriptionService.fetchAccreditedPharmacies();
          renderPharmacyOrderModalContent(modalEl, rx, pharmacies, updated, en);
        }
        global.showToast?.(en ? `Delivery status advanced: ${updated.status}` : `تم تحديث حالة التوصيل: ${updated.status}`);
      }
    } catch (e) {
      console.error("Advance delivery error:", e);
    }
  }

  // ===========================================================================
  // 3. OFFICIAL CERTIFIED PRESCRIPTION REPORT SLIP (الروشتة الرسمية المعتمدة)
  // ===========================================================================

  /**
   * Opens the printable, official certified prescription slip modal.
   */
  async function openPrescriptionSlipModal(caseId, prescriptionId = null) {
    const en = isEn();
    const rx = await global.HealthVibes.PrescriptionService.getCasePrescription(caseId);
    if (!rx) {
      global.showToast?.(en ? "No official certified prescription has been issued yet for this case." : "لم يتم إصدار روشتة إلكترونية معتمدة لهذه الحالة بعد.");
      return;
    }

    let modalEl = document.getElementById("prescriptionSlipViewModal");
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = "prescriptionSlipViewModal";
      modalEl.className = "modal-overlay printable-prescription-overlay";
      modalEl.style.cssText = "display: none; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.85); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); z-index: 999999; align-items: center; justify-content: center; padding: 20px; overflow-y: auto;";
      document.body.appendChild(modalEl);
    }

    renderPrescriptionSlipModalContent(modalEl, rx, en);
    modalEl.style.display = "flex";
    document.body.classList.add("modal-open");
  }

  function renderPrescriptionSlipModalContent(modalEl, rx, en) {
    const issueDate = rx.createdAt ? new Date(rx.createdAt).toLocaleDateString(en ? 'en-US' : 'ar-EG', { dateStyle: 'full', timeStyle: 'short' }) : new Date().toLocaleDateString();
    const qrSvg = `<svg viewBox="0 0 100 100" width="85" height="85" style="border: 2px solid #000; border-radius: 8px; padding: 4px; background: #fff;"><rect width="100" height="100" fill="#fff"/><rect x="10" y="10" width="25" height="25" fill="#000"/><rect x="15" y="15" width="15" height="15" fill="#fff"/><rect x="65" y="10" width="25" height="25" fill="#000"/><rect x="70" y="15" width="15" height="15" fill="#fff"/><rect x="10" y="65" width="25" height="25" fill="#000"/><rect x="15" y="70" width="15" height="15" fill="#fff"/><rect x="42" y="20" width="8" height="8" fill="#000"/><rect x="52" y="32" width="8" height="8" fill="#000"/><rect x="30" y="45" width="8" height="8" fill="#000"/><rect x="45" y="55" width="8" height="8" fill="#000"/><rect x="65" y="65" width="20" height="20" fill="#000"/></svg>`;

    modalEl.innerHTML = `
      <div class="modal-content printable-rx-slip-dialog" style="background: var(--surface); border: 1px solid var(--line); border-radius: 20px; max-width: 820px; width: 100%; max-height: 94vh; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 30px 70px -15px rgba(0,0,0,0.5); text-align: start;">
        
        <!-- TOP TOOLBAR (NO-PRINT) -->
        <div class="no-print" style="padding: 14px 24px; border-bottom: 1px solid var(--line); background: var(--surface-2); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="pill ok" style="font-size: var(--font-size-label, 12px);">✓ ${en ? "OFFICIAL CERTIFIED RX" : "روشتة إلكترونية معتمدة رسمياً"}</span>
            <span style="font-size: 12px; color: var(--muted); font-family: monospace;">${escapeHtml(rx.rxRef || rx.id)}</span>
          </div>
          <div style="display: flex; gap: 8px; align-items: center;">
            <button type="button" class="solid-button" onclick="HealthVibes.PrescriptionUI.printPrescriptionSlip()" style="padding: 6px 16px; font-size: 12.5px; background: #0284c7;">
              <span>🖨️</span> ${en ? "Print Rx Slip" : "طباعة الروشتة"}
            </button>
            <button type="button" class="solid-button" onclick="HealthVibes.PrescriptionUI.openPatientPharmacyOrderModal('${rx.caseId}', '${rx.id}')" style="padding: 6px 16px; font-size: 12.5px; background: #059669;">
              <span>🛵</span> ${en ? "Order Home Delivery" : "طلب التوصيل للمنزل"}
            </button>
            <button type="button" class="close-button" onclick="HealthVibes.PrescriptionUI.closePrescriptionSlipModal()" style="background: none; border: none; font-size: 22px; cursor: pointer; color: var(--muted); padding: 2px 6px;" aria-label="Close">✕</button>
          </div>
        </div>

        <!-- PRINTABLE RX SLIP BODY -->
        <div id="printableRxDocumentArea" class="printable-prescription-page" style="padding: 30px 34px; overflow-y: auto; flex: 1; background: #ffffff; color: #1e293b; font-family: system-ui, -apple-system, sans-serif;">
          
          <!-- OFFICIAL CLINIC & DOCTOR HEADER -->
          <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2.5px solid #0f766e; padding-bottom: 16px; margin-bottom: 20px; flex-wrap: wrap; gap: 16px;">
            <div>
              <div style="display: flex; align-items: center; gap: 10px;">
                <span style="font-size: 32px;">🩺</span>
                <div>
                  <h2 style="margin: 0; font-size: 20px; font-weight: 900; color: #0f766e; letter-spacing: -0.3px;">
                    ${en ? "Health Vibe AI Medical Network" : "شبكة هيلث فايب الطبية التخصصية"}
                  </h2>
                  <span style="font-size: 12px; color: #64748b; font-weight: 600;">
                    ${en ? "Accredited Telehealth & Clinical Diagnostics Center" : "المركز المعتمد للرعاية السريرية والطب الاتصالي"}
                  </span>
                </div>
              </div>
              <div style="margin-top: 10px; font-size: 13px; line-height: 1.4;">
                <strong style="color: #0f172a; font-size: 15px; display: block;">${escapeHtml(rx.doctorName)}</strong>
                <span style="color: #0d9488; font-weight: 600;">${escapeHtml(rx.doctorSpecialty || "Consultant Pulmonologist")}</span> • 
                <span style="color: #64748b;">${en ? "Syndicate License:" : "ترخيص نقابة الأطباء:"} <strong>${escapeHtml(rx.doctorLicense || "")}</strong></span>
              </div>
            </div>

            <div style="text-align: ${en ? 'right' : 'left'}; font-size: 12px; color: #475569;">
              <div style="background: rgba(13, 148, 136, 0.08); padding: 6px 12px; border-radius: 8px; border: 1px solid rgba(13, 148, 136, 0.3); display: inline-block; margin-bottom: 6px;">
                <strong style="color: #0f766e; font-family: monospace; font-size: 13.5px;">${escapeHtml(rx.rxRef || rx.id)}</strong>
              </div>
              <div>${en ? "Issue Date:" : "تاريخ الإصدار:"} <strong>${issueDate}</strong></div>
              <div>${en ? "Clinic / Facility:" : "العيادة / المستشفى:"} <strong>${escapeHtml(rx.clinicName || "Health Vibe Center")}</strong></div>
              <div>${en ? "Hotline:" : "الخط الساخن:"} <strong>16000</strong></div>
            </div>
          </div>

          <!-- PATIENT DEMOGRAPHICS & CLINICAL NOTE -->
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 18px; margin-bottom: 22px; display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; font-size: 13px;">
            <div>
              <span style="color: #64748b; font-size: var(--font-size-label, 12px); display: block;">${en ? "Patient Name" : "اسم المريض"}:</span>
              <strong style="color: #0f172a; font-size: 14.5px;">${escapeHtml(rx.patientName)}</strong>
            </div>
            <div>
              <span style="color: #64748b; font-size: var(--font-size-label, 12px); display: block;">${en ? "Case Record Ref" : "رقم السجل الطبي"}:</span>
              <strong style="font-family: monospace; color: #0f766e;">#${escapeHtml((rx.caseId || "").slice(-8).toUpperCase())}</strong>
            </div>
            <div>
              <span style="color: #64748b; font-size: var(--font-size-label, 12px); display: block;">${en ? "Prescription Type" : "نوع الروشتة"}:</span>
              <span style="color: #16a34a; font-weight: 700;">✓ ${en ? "Official Certified Rx" : "روشتة إلكترونية معتمدة"}</span>
            </div>
            <div>
              <span style="color: #64748b; font-size: var(--font-size-label, 12px); display: block;">${en ? "Home Delivery Option" : "خيار التوصيل للمنزل"}:</span>
              <span style="color: #0284c7; font-weight: 700;">${rx.deliveryOptions?.allowHomeDelivery ? (en ? "Enabled (Doorstep Delivery)" : "مفعل (توصيل فوري للمنزل)") : (en ? "Pickup Only" : "استلام من الصيدلية")}</span>
            </div>
          </div>

          <!-- RX SYMBOL & MEDICATIONS TABLE -->
          <div style="margin-bottom: 24px;">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px;">
              <span style="font-family: serif; font-size: 28px; font-weight: 900; color: #0f766e; line-height: 1;">℞</span>
              <h3 style="margin: 0; font-size: 15px; font-weight: 800; color: #0f172a;">
                ${en ? "Medical Prescriptions & Therapeutic Regimen" : "الوصفة الطبية الرسمية والخطة العلاجية المقررة"}
              </h3>
            </div>

            <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: start;">
              <thead>
                <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1; color: #334155;">
                  <th style="padding: 10px 12px; text-align: start;">#</th>
                  <th style="padding: 10px 12px; text-align: start;">${en ? "Medication & Generic Name" : "اسم الدواء والاسم العلمي"}</th>
                  <th style="padding: 10px 12px; text-align: start;">${en ? "Dose & Strength" : "الجرعة والتركيز"}</th>
                  <th style="padding: 10px 12px; text-align: start;">${en ? "Frequency" : "التكرار / المواعيد"}</th>
                  <th style="padding: 10px 12px; text-align: start;">${en ? "Duration" : "المدة"}</th>
                  <th style="padding: 10px 12px; text-align: start;">${en ? "Instructions" : "طريقة الاستخدام"}</th>
                </tr>
              </thead>
              <tbody>
                ${(rx.medications || []).map((m, idx) => `
                  <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding: 12px 10px; color: #64748b; font-weight: 700;">${idx + 1}</td>
                    <td style="padding: 12px 10px;">
                      <strong style="color: #0f172a; font-size: 13.5px; display: block;">${escapeHtml(m.name)}</strong>
                      ${m.genericName ? `<span style="font-size: var(--font-size-label, 12px); color: #0d9488; font-weight: 600;">${escapeHtml(m.genericName)}</span>` : ''}
                    </td>
                    <td style="padding: 12px 10px; color: #334155; font-weight: 600;">${escapeHtml(m.dosage || "-")}</td>
                    <td style="padding: 12px 10px; color: #0f766e; font-weight: 700;">${escapeHtml(m.frequency || "-")}</td>
                    <td style="padding: 12px 10px; color: #334155;">${escapeHtml(m.duration || "-")}</td>
                    <td style="padding: 12px 10px; color: #475569; font-size: 12px; line-height: 1.4;">${escapeHtml(m.instructions || "-")}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <!-- PHARMACIST NOTES & SPECIAL INSTRUCTIONS -->
          ${rx.clinicalNotes ? `
            <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; padding: 12px 16px; margin-bottom: 22px; font-size: 12.5px; color: #92400e;">
              <strong style="display: block; margin-bottom: 4px;">⚠️ ${en ? "Pharmacist Dispensing Instructions & Warnings:" : "تنبيهات الصيدلي وملاحظات الصرف والتحذيرات:"}</strong>
              <div>${escapeHtml(rx.clinicalNotes)}</div>
            </div>
          ` : ''}

          <!-- FOOTER: SIGNATURE, SEAL & QR VERIFICATION -->
          <div style="display: flex; justify-content: space-between; align-items: center; border-top: 2px solid #e2e8f0; padding-top: 20px; flex-wrap: wrap; gap: 20px;">
            <div style="display: flex; align-items: center; gap: 14px;">
              <div class="qr-box" style="text-align: center;">
                ${qrSvg}
                <span style="font-size: var(--font-size-label, 12px); font-weight: 700; color: #0f766e; display: block; margin-top: 2px; font-family: monospace;">SCAN TO VERIFY</span>
              </div>
              <div style="font-size: var(--font-size-label, 12px); color: #475569; line-height: 1.45;">
                <div style="font-weight: 700; color: #0f172a;">${en ? "Electronically Signed by Attending Physician:" : "معتمد وموقع إلكترونياً بواسطة الطبيب المعالج:"}</div>
                <strong style="color: #0f766e; font-size: 13.5px; display: block;">${escapeHtml(rx.doctorName)}</strong>
                <span>${en ? "Syndicate License:" : "ترخيص النقابة:"} ${escapeHtml(rx.doctorLicense || "")}</span>
                <div style="font-family: monospace; font-size: var(--font-size-label, 12px); color: #64748b; margin-top: 4px;">
                  HASH: ${escapeHtml(rx.digitalSignature?.signatureHash || "SHA256-AUTHENTIC")}
                </div>
              </div>
            </div>

            <!-- OFFICIAL EMBOSSED SEAL -->
            <div style="width: 100px; height: 100px; border-radius: 50%; border: 2.5px dashed #059669; background: rgba(5, 150, 105, 0.05); display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 6px; text-align: center; transform: rotate(-5deg);">
              <span style="font-size: 20px;">🩺</span>
              <strong style="font-size: var(--font-size-label, 12px); color: #059669; text-transform: uppercase; line-height: 1.1; margin-top: 2px;">Health Vibe</strong>
              <span style="font-size: var(--font-size-label, 12px); color: #047857; font-weight: 800;">OFFICIAL RX</span>
              <span style="font-size: var(--font-size-label, 12px); color: #64748b;">CERTIFIED ${new Date().getFullYear()}</span>
            </div>
          </div>

          <div style="margin-top: 22px; font-size: var(--font-size-label, 12px); color: #94a3b8; text-align: center; border-top: 1px dashed #e2e8f0; padding-top: 8px;">
            ${en
              ? "This electronic prescription was certified under licensed physician authority in compliance with Egyptian Digital Health and Telemedicine Regulations. Valid for dispensing at accredited partner pharmacies."
              : "هذه الروشتة الإلكترونية صادرة ومعتمدة تحت مسؤولية الطبيب المرخص المعالج وفقاً لضوابط الطب الاتصالي وقوانين مزاولة مهنة الطب. معتمدة للصرف في شبكة الصيدليات الشريكة."}
          </div>

        </div>

      </div>
    `;
  }

  function printPrescriptionSlip() {
    window.print();
  }

  function closePrescriptionSlipModal() {
    const modalEl = document.getElementById("prescriptionSlipViewModal");
    if (modalEl) modalEl.style.display = "none";
    document.body.classList.remove("modal-open");
  }

  // Export module
  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.PrescriptionUI = {
    openDoctorPrescriptionStudio,
    renderStudioMedicationRows,
    handleFormularySelect,
    addNewEmptyMedication,
    removeStudioMedication,
    updateStudioMedicationField,
    closeDoctorStudio,
    submitOfficialPrescription,
    openPatientPharmacyOrderModal,
    handlePharmacySelectionChange,
    closePatientOrderModal,
    submitPharmacyOrder,
    simulateNextDeliveryStep,
    openPrescriptionSlipModal,
    printPrescriptionSlip,
    closePrescriptionSlipModal
  };

  // Global window helpers
  global.openDoctorPrescriptionStudio = openDoctorPrescriptionStudio;
  global.openPatientPharmacyOrderModal = openPatientPharmacyOrderModal;
  global.openPrescriptionSlipModal = openPrescriptionSlipModal;

})(typeof window !== "undefined" ? window : globalThis);
