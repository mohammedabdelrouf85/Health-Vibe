/**
 * Health Vibe AI - Embeddable Cardiovascular Risk Widget
 * File: app/modules/cardiovascular-risk/cardiovascular-risk-ui.js
 */

(function (global) {
  'use strict';

  class CardiovascularRiskUI {
    constructor(options = {}) {
      this.containerId = options.containerId || 'cardiovascular-risk-root';
      this.client = options.client || (global.HealthVibes && global.HealthVibes.CardiovascularRiskClient ? new global.HealthVibes.CardiovascularRiskClient() : null);
    }

    init() {
      const container = document.getElementById(this.containerId);
      if (!container) return;
      container.innerHTML = `
        <div style="background:#ffffff;border-radius:14px;border:1px solid #e2e8f0;padding:20px;font-family:'Cairo',sans-serif;direction:rtl;">
          <h3 style="margin:0 0 8px 0;color:#991b1b;font-weight:800;">🫀 تقييم الخطر القلبي الوعائي المتكامل لمرضى الضغط</h3>
          <p style="font-size:13px;color:#475569;margin:0 0 12px 0;">ربط قراءات ضغط الدم بالسن والتدخين والسكري والدهون لتقدير خطر المضاعفات خلال 10 سنوات بمصادقة استشاري القلب.</p>
          <a href="cardiovascular-risk.html" style="display:inline-block;background:#991b1b;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:700;font-size:13.5px;">فتح استمارة وتقرير الخطر القلبي الوعائي ❯</a>
        </div>
      `;
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CardiovascularRiskUI };
  } else {
    global.HealthVibes = global.HealthVibes || {};
    global.HealthVibes.CardiovascularRiskUI = CardiovascularRiskUI;
  }
})(typeof window !== 'undefined' ? window : globalThis);
