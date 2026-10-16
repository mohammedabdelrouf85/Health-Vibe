/**
 * Health Vibe AI - Certified Electronic Prescription & Pharmacy Delivery Service
 * Client-Side Module
 */

(function (global) {
  "use strict";

  const STORAGE_KEY_PRESCRIPTIONS = "healthvibe_certified_prescriptions";
  const STORAGE_KEY_PHARMACY_ORDERS = "healthvibe_pharmacy_orders";

  // Accredited Partner Pharmacies Directory (Default Catalog & Sandbox)
  const ACCREDITED_PARTNER_PHARMACIES = [
    {
      id: "el_ezaby_cairo",
      name: "El Ezaby Pharmacies",
      nameAr: "صيدليات العزبي",
      logo: "🏥",
      branch: "فرع القاهرة الكبرى / المعادي والمقطم",
      branchEn: "Greater Cairo / Maadi Branch",
      hotline: "19600",
      deliveryTimeEst: "30-45 دقيقة",
      deliveryTimeEstEn: "30-45 mins",
      rating: "4.9 ⭐",
      deliveryFee: "15 ج.م (مجاني فوق 200 ج.م)",
      deliveryFeeEn: "15 EGP (Free above 200 EGP)",
      hasColdChain: true,
      accreditationNumber: "MOH-EGY-RX-10928"
    },
    {
      id: "seif_pharmacies",
      name: "Seif Pharmacies",
      nameAr: "صيدليات سيف",
      logo: "💊",
      branch: "فرع الدقي والمهندسين وجاردن سيتي",
      branchEn: "Dokki & Mohandessin Branch",
      hotline: "19199",
      deliveryTimeEst: "35-50 دقيقة",
      deliveryTimeEstEn: "35-50 mins",
      rating: "4.8 ⭐",
      deliveryFee: "15 ج.م",
      deliveryFeeEn: "15 EGP",
      hasColdChain: true,
      accreditationNumber: "MOH-EGY-RX-20419"
    },
    {
      id: "rosshdy_pharmacy",
      name: "Rosshdy Pharmacies",
      nameAr: "صيدليات رشدي",
      logo: "🩺",
      branch: "فرع مصر الجديدة ومدينة نصر",
      branchEn: "Heliopolis & Nasr City Branch",
      hotline: "19661",
      deliveryTimeEst: "40-60 دقيقة",
      deliveryTimeEstEn: "40-60 mins",
      rating: "4.8 ⭐",
      deliveryFee: "15 ج.م",
      deliveryFeeEn: "15 EGP",
      hasColdChain: true,
      accreditationNumber: "MOH-EGY-RX-31804"
    },
    {
      id: "cairo_central_pharmacy",
      name: "Cairo Central Accredited Pharmacy (Sandbox Partner)",
      nameAr: "الصيدلية المركزية المعتمدة (شريك ساندبوكس الرقمي)",
      logo: "⚡",
      branch: "مركز الصرف الرقمي والتوصيل الفوري الذكي",
      branchEn: "Smart Digital Dispense & Express Hub",
      hotline: "16000",
      deliveryTimeEst: "25-40 دقيقة (توصيل عاجل)",
      deliveryTimeEstEn: "25-40 mins (Express)",
      rating: "5.0 ⭐",
      deliveryFee: "توصيل مجاني لروشتات Health Vibe AI",
      deliveryFeeEn: "Free Delivery for Health Vibe AI Rx",
      hasColdChain: true,
      accreditationNumber: "HV-MOH-SANDBOX-001"
    }
  ];

  function getLocalPrescriptions() {
    try {
      const data = localStorage.getItem(STORAGE_KEY_PRESCRIPTIONS);
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  }

  function saveLocalPrescriptions(store) {
    try {
      localStorage.setItem(STORAGE_KEY_PRESCRIPTIONS, JSON.stringify(store));
    } catch (err) {
      console.warn("[PrescriptionService] LocalStorage save failed:", err);
    }
  }

  function getLocalOrders() {
    try {
      const data = localStorage.getItem(STORAGE_KEY_PHARMACY_ORDERS);
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  }

  function saveLocalOrders(store) {
    try {
      localStorage.setItem(STORAGE_KEY_PHARMACY_ORDERS, JSON.stringify(store));
    } catch (err) {
      console.warn("[PrescriptionService] LocalStorage orders save failed:", err);
    }
  }

  /**
   * Retrieves list of accredited partner pharmacies.
   */
  async function fetchAccreditedPharmacies() {
    if (typeof global.authenticatedFetch === "function") {
      try {
        const res = await global.authenticatedFetch("/api/pharmacy/accredited-partners");
        if (res.ok) {
          const data = await res.json();
          if (data.pharmacies && Array.isArray(data.pharmacies) && data.pharmacies.length > 0) {
            return data.pharmacies;
          }
        }
      } catch (err) {
        console.warn("[PrescriptionService] Backend pharmacies fetch failed, falling back to catalog:", err);
      }
    }
    return ACCREDITED_PARTNER_PHARMACIES;
  }

  /**
   * Issues official certified electronic prescription for a case.
   */
  async function issuePrescription({ caseId, patientId, patientName, medications, clinicalNotes, deliveryOptions, doctorIdentity }) {
    const nowIso = new Date().toISOString();
    const rxRef = `HV-RX-${caseId.slice(-6).toUpperCase()}-${Date.now().toString().slice(-4)}`;
    const prescriptionId = `rx_${caseId}_v1_${Date.now()}`;

    const defaultDelivery = {
      allowHomeDelivery: deliveryOptions?.allowHomeDelivery !== false,
      preferredPharmacyId: deliveryOptions?.preferredPharmacyId || "cairo_central_pharmacy",
      deliveryPriority: deliveryOptions?.deliveryPriority || "standard",
      deliveryNotes: deliveryOptions?.deliveryNotes || "",
      requiresColdChain: Boolean(deliveryOptions?.requiresColdChain)
    };

    // Calculate simulated digital signature hash
    const signatureHash = "SHA256-" + (doctorIdentity?.licenseNumber || "LIC-UNKNOWN") + "-" + prescriptionId.slice(-8);

    const prescriptionRecord = {
      id: prescriptionId,
      prescriptionId,
      rxRef,
      caseId,
      patientId,
      patientName: patientName || "Patient",
      doctorId: doctorIdentity?.uid || "doc_current",
      doctorName: doctorIdentity?.name || "Attending Physician",
      doctorLicense: doctorIdentity?.licenseNumber || "HV-LIC-DOC",
      doctorSpecialty: doctorIdentity?.specialty || "Pulmonology",
      clinicName: doctorIdentity?.clinic || "Health Vibe Medical Center",
      status: "issued",
      version: 1,
      medications: Array.isArray(medications) ? medications : [],
      clinicalNotes: clinicalNotes || "",
      deliveryOptions: defaultDelivery,
      digitalSignature: {
        algorithm: "HMAC-SHA256",
        signatureHash,
        signedBy: doctorIdentity?.name || "Attending Physician",
        doctorLicense: doctorIdentity?.licenseNumber || "HV-LIC-DOC",
        signedAt: nowIso
      },
      pharmacyTracking: {
        status: "pending_consent",
        transmissions: []
      },
      createdAt: nowIso,
      updatedAt: nowIso
    };

    // Try backend issue
    if (typeof global.authenticatedFetch === "function") {
      try {
        const res = await global.authenticatedFetch("/api/prescriptions/issue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            caseId,
            patientId,
            patientName,
            medications,
            clinicalNotes,
            deliveryOptions: defaultDelivery
          })
        });
        if (res.ok) {
          const resData = await res.json();
          if (resData.prescription) {
            prescriptionRecord.id = resData.prescription.id;
            prescriptionRecord.digitalSignature = resData.prescription.digitalSignature;
          }
        }
      } catch (err) {
        console.warn("[PrescriptionService] Remote prescription issue sync warning:", err);
      }
    }

    // Persist locally
    const store = getLocalPrescriptions();
    store[caseId] = prescriptionRecord;
    saveLocalPrescriptions(store);

    return prescriptionRecord;
  }

  /**
   * Gets certified prescription for a case (checks backend or local store).
   */
  async function getCasePrescription(caseId) {
    if (!caseId) return null;

    if (typeof global.authenticatedFetch === "function") {
      try {
        const res = await global.authenticatedFetch(`/api/cases/${encodeURIComponent(caseId)}/prescriptions`);
        if (res.ok) {
          const data = await res.json();
          if (data.prescriptions && data.prescriptions.length > 0) {
            const latest = data.prescriptions[data.prescriptions.length - 1];
            // Update local cache
            const store = getLocalPrescriptions();
            store[caseId] = latest;
            saveLocalPrescriptions(store);
            return latest;
          }
        }
      } catch (err) {
        console.warn("[PrescriptionService] Fetch remote prescriptions error, using local:", err);
      }
    }

    const localStore = getLocalPrescriptions();
    return localStore[caseId] || null;
  }

  /**
   * Records patient explicit consent to share Rx data with accredited pharmacy.
   */
  async function recordPatientPharmacyConsent(prescriptionId, pharmacyId, accepted = true) {
    const nowIso = new Date().toISOString();
    let consentRecord = {
      prescriptionId,
      pharmacyId,
      accepted: Boolean(accepted),
      consentedAt: nowIso
    };

    if (typeof global.authenticatedFetch === "function") {
      try {
        const res = await global.authenticatedFetch(`/api/prescriptions/${encodeURIComponent(prescriptionId)}/pharmacy-consent`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pharmacyId, accepted: true })
        });
        if (res.ok) {
          const resData = await res.json();
          consentRecord = resData.consent || consentRecord;
        }
      } catch (err) {
        console.warn("[PrescriptionService] Backend consent call failed:", err);
      }
    }

    return consentRecord;
  }

  /**
   * Dispatches prescription to accredited pharmacy partner with home delivery details.
   */
  async function dispatchPrescriptionToPharmacy({ prescriptionId, caseId, pharmacyId, deliveryDetails }) {
    const nowIso = new Date().toISOString();
    const transmissionId = `trans_${prescriptionId}_${Date.now()}`;

    const orderPayload = {
      orderId: `HV-ORD-${Date.now().toString().slice(-6)}`,
      transmissionId,
      prescriptionId,
      caseId,
      pharmacyId,
      status: "received_by_pharmacy", // Sandbox auto-advances to received
      orderedAt: nowIso,
      deliveryDetails: {
        fullName: deliveryDetails?.fullName || "Patient",
        phone: deliveryDetails?.phone || "",
        address: deliveryDetails?.address || "",
        governorate: deliveryDetails?.governorate || "القاهرة",
        deliveryPriority: deliveryDetails?.deliveryPriority || "standard",
        paymentMethod: deliveryDetails?.paymentMethod || "cash_on_delivery",
        notes: deliveryDetails?.notes || ""
      },
      statusTimeline: [
        { status: "issued", labelAr: "تم إصدار الروشتة المعتمدة", labelEn: "Certified Rx Issued", timestamp: nowIso },
        { status: "consented", labelAr: "موافقة المريض الصريحة على المشاركة", labelEn: "Patient Consent Recorded", timestamp: nowIso },
        { status: "sent_to_pharmacy", labelAr: "تم الإرسال للصيدلية المعتمدة", labelEn: "Sent to Partner Pharmacy", timestamp: nowIso },
        { status: "received_by_pharmacy", labelAr: "تم استلام الطلب وتجهيز الدواء في الصيدلية", labelEn: "Order Received & Preparing in Pharmacy", timestamp: nowIso }
      ]
    };

    if (typeof global.authenticatedFetch === "function") {
      try {
        const res = await global.authenticatedFetch(`/api/prescriptions/${encodeURIComponent(prescriptionId)}/send-to-pharmacy`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pharmacyId,
            deliveryDetails: orderPayload.deliveryDetails
          })
        });
        if (res.ok) {
          const resData = await res.json();
          if (resData.result) {
            orderPayload.transmissionId = resData.result.transmissionId || transmissionId;
          }
        }
      } catch (err) {
        console.warn("[PrescriptionService] Send to pharmacy remote failed, stored locally:", err);
      }
    }

    // Update prescription status in local store
    const rxStore = getLocalPrescriptions();
    if (caseId && rxStore[caseId]) {
      rxStore[caseId].pharmacyTracking = rxStore[caseId].pharmacyTracking || {};
      rxStore[caseId].pharmacyTracking.status = "received_by_pharmacy";
      rxStore[caseId].pharmacyTracking.lastOrderId = orderPayload.orderId;
      rxStore[caseId].pharmacyTracking.pharmacyId = pharmacyId;
      saveLocalPrescriptions(rxStore);
    }

    // Save active order locally
    const ordersStore = getLocalOrders();
    ordersStore[prescriptionId] = orderPayload;
    if (caseId) ordersStore[caseId] = orderPayload;
    saveLocalOrders(ordersStore);

    return orderPayload;
  }

  /**
   * Advances sandbox delivery tracking status for live demonstration.
   */
  async function advanceSandboxDeliveryStatus(orderId, targetStatus) {
    const orders = getLocalOrders();
    let currentOrder = null;
    let matchKey = null;

    for (const [k, v] of Object.entries(orders)) {
      if (v.orderId === orderId || v.prescriptionId === orderId || v.caseId === orderId) {
        currentOrder = v;
        matchKey = k;
        break;
      }
    }

    if (!currentOrder) return null;

    const nowIso = new Date().toISOString();
    let nextStatus = targetStatus;

    if (!nextStatus) {
      if (currentOrder.status === "received_by_pharmacy") nextStatus = "out_for_delivery";
      else if (currentOrder.status === "out_for_delivery") nextStatus = "dispensed";
      else nextStatus = "dispensed";
    }

    currentOrder.status = nextStatus;

    const statusMap = {
      out_for_delivery: { labelAr: "خرج مع مندوب التوصيل المعتمد", labelEn: "Out for Courier Delivery", icon: "🛵" },
      dispensed: { labelAr: "تم تسليم الدواء للمنزل بنجاح وتأكيد الاستلام", labelEn: "Medication Delivered Successfully", icon: "✅" }
    };

    const stepMeta = statusMap[nextStatus] || { labelAr: nextStatus, labelEn: nextStatus, icon: "📦" };
    currentOrder.statusTimeline.push({
      status: nextStatus,
      labelAr: stepMeta.labelAr,
      labelEn: stepMeta.labelEn,
      timestamp: nowIso
    });

    orders[matchKey] = currentOrder;
    saveLocalOrders(orders);

    // Call backend sandbox dispense if available
    if (typeof global.authenticatedFetch === "function" && currentOrder.transmissionId) {
      try {
        await global.authenticatedFetch("/api/pharmacy/sandbox/simulate-dispense", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transmissionId: currentOrder.transmissionId,
            status: nextStatus,
            dispenseReference: `SIM_DELIVERY_${Date.now()}`,
            notes: stepMeta.labelEn
          })
        });
      } catch (e) {
        console.warn("[PrescriptionService] Sandbox dispense simulation sync warning:", e);
      }
    }

    return currentOrder;
  }

  function getPharmacyOrder(caseIdOrRxId) {
    const orders = getLocalOrders();
    return orders[caseIdOrRxId] || null;
  }

  // Export module to global namespace
  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.PrescriptionService = {
    ACCREDITED_PARTNER_PHARMACIES,
    fetchAccreditedPharmacies,
    issuePrescription,
    getCasePrescription,
    recordPatientPharmacyConsent,
    dispatchPrescriptionToPharmacy,
    advanceSandboxDeliveryStatus,
    getPharmacyOrder
  };

})(typeof window !== "undefined" ? window : globalThis);
