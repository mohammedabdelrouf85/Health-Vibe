// Shared state, language, icons, routing helpers and small utilities.
window.HV = (function () {
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };

  const HV = {
    store,
    lang: root.lang === 'en' ? 'en' : 'ar',
    mode: root.dataset.mode,
    still: matchMedia('(prefers-reduced-motion: reduce)').matches,
    embedded: self !== top || /claude/.test(location.hostname),
    pages: {},
    after: {}
  };

  /** Picks the string for the current language. */
  HV.L = (en, ar) => (HV.lang === 'ar' ? ar : en);
  HV.locale = () => (HV.lang === 'ar' ? 'ar-EG' : 'en-GB');
  HV.n = (x, o) => new Intl.NumberFormat(HV.lang === 'ar' ? 'ar-EG' : 'en-US', o || undefined).format(x);
  HV.date = (d, o) => new Intl.DateTimeFormat(HV.locale(), o || { day: 'numeric', month: 'short' }).format(d);
  HV.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  HV.$ = (s, el) => (el || document).querySelector(s);
  HV.$$ = (s, el) => [...(el || document).querySelectorAll(s)];

  const P = {
    lungs: '<path d="M12 3v8M12 11c-1 2-3 2-3 4M12 11c1 2 3 2 3 4"/><path d="M9 7C6 7 3 13 3 18c0 3 6 3 6-1V9M15 7c3 0 6 6 6 11 0 3-6 3-6-1V9"/>',
    heart: '<path d="M12 20S3.5 14.5 3.5 8.8A4.6 4.6 0 0 1 12 6.5a4.6 4.6 0 0 1 8.5 2.300C20.5 14.5 12 20 12 20Z"/><path d="M6.5 11.5h3l1.5-2.5 2 4.5 1.5-2h3"/>',
    drop: '<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3Z"/><path d="M9 14.5a3 3 0 0 0 3 3"/>',
    scale: '<rect x="3.5" y="4" width="17" height="16" rx="4"/><path d="M8 11a4.5 4.5 0 0 1 8 0ZM12 11l1.5-2.5"/>',
    sugar: '<rect x="6" y="3" width="12" height="18" rx="4"/><rect x="9" y="6.5" width="6" height="4.5" rx="1"/><path d="M10 15h.01M14 15h.01M12 18h.01"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    menu: '<path d="M4 8h16M4 16h16"/>',
    phone: '<path d="M6 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 6 6l1.5-2 4.5 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 5.700a2 2 0 0 1 2-2.2Z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    doctor: '<path d="M6 3v5a4.5 4.5 0 0 0 9 0V3M10.5 12.5V16a5 5 0 0 0 9 2.5"/><circle cx="19.5" cy="15" r="2"/>',
    clinic: '<path d="M4 21V8l8-5 8 5v13M9.5 21v-5h5v5M12 8v5M9.5 10.5h5"/>',
    file: '<path d="M6 3h8l4 4v14H6ZM14 3v4h4M9 12h6M9 16h6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    print: '<path d="M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7Z"/>',
    down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2 6.5M20 5v6h-6"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    alert: '<path d="M12 3.5 22 20.5H2ZM12 10v5M12 18h.01"/>'
  };
  HV.icon = (k, size) => `<svg class="ic" viewBox="0 0 24 24" width="${size || 22}" height="${size || 22}" aria-hidden="true">${P[k]}</svg>`;

  let toastTimer;
  HV.toast = msg => {
    const el = HV.$('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), 4200);
  };

  /** What the visitor typed in the assessment. It leaves this page only when the visitor continues to the app. */
  HV.visit = {
    step: 0, flags: [], breath: null, cough: null, days: null,
    spo2: null, rr: null, temp: null, name: '', age: '', done: null
  };
  /** Address of a screen in the patient and doctor app. */
  HV.app = query => '/index.html' + (query ? '?' + query : '');

  /** Same red lines as the app: SpO2 below 92, or 30+ breaths a minute in an adult. */
  HV.isEmergency = v => v.flags.length > 0 || (v.spo2 !== null && v.spo2 < 92) || (v.rr !== null && v.rr >= 30);

  return HV;
})();
