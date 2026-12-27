/**
 * Health Vibe AI - Doctor Assignment Client Module
 * Benchmark: One Medical Primary Care / Attending Physician Model
 * 
 * Provides:
 * 1. Fetching verified pulmonologists from the backend API.
 * 2. Assigning doctors via Patient Choice or Workload-Balanced Automatic Distribution.
 * 3. Checking and rendering the patient's assigned attending physician.
 */

(function (global) {
  "use strict";

  // Sample names that earlier versions saved on patients' profiles. They were never real doctors.
  const SAMPLE_DOCTORS = /طارق محمود|منى سامي|أحمد خليل|Tarek Mahmoud|Mona Sam[iy]|Ahmed Khalil|توزيع متوازن|Workload Balanced/;
  const isSample = (d) => SAMPLE_DOCTORS.test(String((d && (d.doctorName || d.fullName)) || ""));

  class DoctorAssignmentClient {
    constructor() {
      this._cachedDoctors = [];
      this._assignedDoctor = null;
    }

    async getAuthToken() {
      try {
        const auth = global.auth || (global.firebase && global.firebase.auth ? global.firebase.auth() : null);
        if (auth && auth.currentUser && typeof auth.currentUser.getIdToken === "function") {
          return await auth.currentUser.getIdToken();
        }
      } catch (e) {}
      return null;
    }

    async fetchAvailableDoctors(options = {}) {
      try {
        const token = await this.getAuthToken();
        const headers = { "Content-Type": "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const url = `/api/doctors/available-pulmonologists?specialty=${encodeURIComponent(options.specialty || "pulmonology")}`;
        const res = await (global.callBackend ? global.callBackend(url, { headers }) : fetch(url, { headers }));
        const data = res && typeof res.json === "function" ? await res.json() : res;

        if (data && data.success && Array.isArray(data.doctors) && data.doctors.length > 0) {
          this._cachedDoctors = data.doctors;
          return data.doctors;
        }
      } catch (err) {
        console.warn("[DoctorAssignmentClient] Failed to fetch live doctors, the list stays empty:", err);
      }

      this._cachedDoctors = [];
      return [];
    }

    async assignDoctor(params = {}) {
      const { doctorId, mode = "auto", reason, patientId } = params;
      const token = await this.getAuthToken();
      const headers = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const payload = { doctorId, mode, reason, patientId };
      const url = "/api/patient/assign-doctor";

      try {
        let data = null;
        if (typeof global.callBackend === "function") {
          data = await global.callBackend(url, {
            method: "POST",
            headers,
            body: JSON.stringify(payload)
          });
        } else {
          const res = await fetch(url, {
            method: "POST",
            headers,
            body: JSON.stringify(payload)
          });
          data = await res.json();
        }

        if (data && data.success && data.assignment) {
          this._assignedDoctor = data.assignment;
          return data.assignment;
        }
      } catch (err) {
        console.warn("[DoctorAssignmentClient] Doctor was not assigned:", err);
      }

      // Only the server assigns a doctor.
      return null;
    }

    async getAssignedDoctor(patientId = null) {
      if (this._assignedDoctor) return this._assignedDoctor;

      try {
        const token = await this.getAuthToken();
        const headers = { "Content-Type": "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const query = patientId ? `?patientId=${encodeURIComponent(patientId)}` : "";
        const url = `/api/patient/assigned-doctor${query}`;

        const res = await (global.callBackend ? global.callBackend(url, { headers }) : fetch(url, { headers }));
        const data = res && typeof res.json === "function" ? await res.json() : res;

        if (data && data.success && data.attendingPhysician && !isSample(data.attendingPhysician)) {
          this._assignedDoctor = data.attendingPhysician;
          return data.attendingPhysician;
        }
      } catch (e) {}

      // Check window._cachedUserDoc
      if (global._cachedUserDoc && (global._cachedUserDoc.attendingPhysician || global._cachedUserDoc.linkedDoctor)) {
        const saved = global._cachedUserDoc.attendingPhysician || {
          doctorName: global._cachedUserDoc.linkedDoctor,
          doctorId: global._cachedUserDoc.linkedDoctorId,
          clinicName: global._cachedUserDoc.clinicName,
          status: "active"
        };
        if (!isSample(saved)) return saved;
      }

      return null;
    }

    renderAttendingDoctorBadge(container, doctor, isEn = false) {
      if (!container || !doctor) return;

      const name = isEn ? (doctor.doctorNameEn || doctor.doctorName) : doctor.doctorName;
      const title = isEn ? "Attending Pulmonologist" : "طبيب الصدر المعالج المخصص";
      const syndicate = doctor.syndicateId ? `(${isEn ? 'Syndicate #' : 'نقابة #'} ${doctor.syndicateId})` : "";
      const clinic = doctor.clinicName ? `🏥 ${doctor.clinicName}` : "";
      const modeBadge = doctor.assignmentMode === "auto_workload_balanced"
        ? (isEn ? "⚖️ Workload Balanced" : "⚖️ توزيع متوازن معتمد")
        : (isEn ? "⭐ Patient Selected" : "⭐ اختيار المريض");

      container.innerHTML = `
        <div style="background: rgba(6, 151, 113, 0.08); border: 1px solid rgba(6, 151, 113, 0.3); border-radius: 12px; padding: 14px 16px; margin: 12px 0; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;">
          <div style="display: flex; align-items: center; gap: 12px;">
            <div style="width: 44px; height: 44px; border-radius: 50%; background: var(--teal); color: var(--hv-onteal, #fff); display: flex; align-items: center; justify-content: center; font-size: 20px; font-weight: bold;">
              🩺
            </div>
            <div>
              <div style="font-size: 11px; font-weight: 700; color: var(--teal); text-transform: uppercase; letter-spacing: 0.5px;">
                ${title}
              </div>
              <div style="font-size: 15px; font-weight: 700; color: var(--ink); margin-top: 2px;">
                ${name} <span style="font-size: 12px; font-weight: normal; color: var(--muted);">${syndicate}</span>
              </div>
              <div style="font-size: 12px; color: var(--muted); margin-top: 2px;">
                ${clinic}
              </div>
            </div>
          </div>
          <div>
            <span style="font-size: 11px; font-weight: 600; background: rgba(6, 151, 113, 0.15); color: var(--teal); padding: 4px 10px; border-radius: 20px; display: inline-flex; align-items: center; gap: 4px;">
              ${modeBadge}
            </span>
          </div>
        </div>
      `;
    }
  }

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.DoctorAssignment = new DoctorAssignmentClient();

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { DoctorAssignmentClient };
  }
})(typeof window !== "undefined" ? window : globalThis);
