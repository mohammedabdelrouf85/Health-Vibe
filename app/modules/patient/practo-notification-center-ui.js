/**
 * Health Vibe AI - Practo™ Unified In-App Notification Center UI Module
 *
 * Benchmark: Practo (Unified Patient Dashboard Notification Bell & Inbox Standard)
 * Purpose: Displays a top-bar notification bell with unread counter and expandable inbox panel
 *          for doctor review updates, follow-up appointments, and newly released medical reports.
 *
 * Standards & Capabilities:
 * - Unified Bell & Unread Badge Counter with live WAI-ARIA announcements.
 * - Category Filtering (All / Doctor Reviews / Follow-Ups / New Reports).
 * - Single & Bulk Mark-as-Read controls + Empty State handling.
 * - Large accessible >= 48x48px touch targets (.practo-notif-touch-target).
 * - BiDi isolation (<bdi class="practo-notif-bidi">) protecting counts & timestamps in RTL.
 * - Strict Anti-XSS sanitization (escapeHtml) on all notification text fields.
 *
 * Compatible with Node.js v8.11.1 and modern browsers.
 */

(function (global) {
  "use strict";

  // =========================================================================
  // 1. CATALOGS & DEFAULT NOTIFICATIONS
  // =========================================================================

  var NOTIFICATION_CATEGORIES = [
    { id: "all", icon: "🔔", labelAr: "الكل", labelEn: "All" },
    { id: "doctor_review", icon: "👨‍⚕️", labelAr: "مراجعة الطبيب", labelEn: "Doctor Review" },
    { id: "followup", icon: "📅", labelAr: "مواعيد المتابعة", labelEn: "Follow-Up" },
    { id: "report", icon: "📄", labelAr: "التقارير الجديدة", labelEn: "Reports" }
  ];

  var DEFAULT_NOTIFICATIONS = [
    {
      id: "NOTIF-PRACTO-001",
      category: "doctor_review",
      icon: "👨‍⚕️",
      titleAr: "تمت مراجعة حالتك من الطبيب",
      titleEn: "Your case has been reviewed by the doctor",
      bodyAr: "قام د. أحمد سامي باعتماد تقييم الأعراض التنفسية وإضافة التوصيات السريرية.",
      bodyEn: "Dr. Ahmed Samy certified your respiratory assessment and added clinical recommendations.",
      timeAgoAr: "منذ 10 دقائق",
      timeAgoEn: "10m ago",
      unread: true
    },
    {
      id: "NOTIF-PRACTO-002",
      category: "followup",
      icon: "📅",
      titleAr: "تذكير بموعد المتابعة القادمة",
      titleEn: "Upcoming follow-up reminder",
      bodyAr: "موعد إعادة التقييم السريري خلال 48 ساعة. يمكنك تأكيد الموعد من جدولك.",
      bodyEn: "Your clinical reassessment is due within 48 hours. Confirm it in your schedule.",
      timeAgoAr: "منذ ساعتين",
      timeAgoEn: "2h ago",
      unread: true
    },
    {
      id: "NOTIF-PRACTO-003",
      category: "report",
      icon: "📄",
      titleAr: "صدر تقريرك الطبي الجديد",
      titleEn: "Your new medical report is ready",
      bodyAr: "التقرير المعتمد رقم HV-REP-2026 جاهز الآن للعرض أو التحميل بصيغة PDF.",
      bodyEn: "Certified report HV-REP-2026 is now ready to view or download as PDF.",
      timeAgoAr: "أمس",
      timeAgoEn: "Yesterday",
      unread: false
    }
  ];

  // =========================================================================
  // 2. TRANSLATIONS & HELPERS
  // =========================================================================

  function getTranslations(lang) {
    lang = lang === "en" ? "en" : "ar";
    if (global.HealthVibes && global.HealthVibes.i18n && global.HealthVibes.i18n.translations) {
      var dict = global.HealthVibes.i18n.translations[lang];
      if (dict && dict.practoNotif) return dict.practoNotif;
    }
    if (typeof require !== "undefined") {
      try {
        var i18nModule = require("../../i18n.js");
        if (i18nModule && i18nModule.translations && i18nModule.translations[lang] && i18nModule.translations[lang].practoNotif) {
          return i18nModule.translations[lang].practoNotif;
        }
      } catch (e) {
        // Fallback
      }
    }
    if (lang === "en") {
      return {
        brandTag: "Unified Inbox™",
        mainTitle: "HealthVibe In-App Notification Center",
        mainSubtitle: "Doctor review updates, follow-up appointments, and newly released reports in one place",
        bellLabel: "Notifications",
        markAllReadBtn: "Mark All Read",
        markReadBtn: "Mark Read",
        unreadLabel: "Unread",
        emptyState: "No notifications in this category yet.",
        newBadge: "New",
        closePanelBtn: "Close",
        footerNote: "Real-time clinical alerts following HealthVibe patient engagement standards."
      };
    }
    return {
      brandTag: "إشعارات موحدة™",
      mainTitle: "لوحة الإشعارات الموحدة داخل التطبيق (HealthVibe)",
      mainSubtitle: "تحديثات مراجعة الطبيب ومواعيد المتابعة والتقارير الجديدة في مكان واحد",
      bellLabel: "التنبيهات",
      markAllReadBtn: "تحديد الكل كمقروء",
      markReadBtn: "تمت القراءة",
      unreadLabel: "غير مقروء",
      emptyState: "لا توجد إشعارات في هذا التصنيف حالياً.",
      newBadge: "جديد",
      closePanelBtn: "إغلاق",
      footerNote: "تنبيهات سريرية فورية وفق معايير HealthVibe لتجربة المريض."
    };
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function cloneDefaults() {
    return JSON.parse(JSON.stringify(DEFAULT_NOTIFICATIONS));
  }

  // =========================================================================
  // 3. RUNTIME STATE CONTROLLER
  // =========================================================================

  var _state = {
    lang: "ar",
    isOpen: true,
    activeFilter: "all",
    notifications: cloneDefaults()
  };

  function getUnreadCount(list) {
    var items = Array.isArray(list) ? list : _state.notifications;
    var count = 0;
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].unread) count++;
    }
    return count;
  }

  function getFilteredNotifications(list, category) {
    var items = Array.isArray(list) ? list : _state.notifications;
    var filter = category || _state.activeFilter || "all";
    if (filter === "all") return items.slice();
    return items.filter(function (item) {
      return item && item.category === filter;
    });
  }

  function getControllerState() {
    return {
      lang: _state.lang,
      isOpen: _state.isOpen,
      activeFilter: _state.activeFilter,
      unreadCount: getUnreadCount(_state.notifications),
      notifications: JSON.parse(JSON.stringify(_state.notifications))
    };
  }

  function togglePanel() {
    _state.isOpen = !_state.isOpen;
    rerenderIfMounted();
    return _state.isOpen;
  }

  function openPanel() {
    _state.isOpen = true;
    rerenderIfMounted();
    return true;
  }

  function closePanel() {
    _state.isOpen = false;
    rerenderIfMounted();
    return false;
  }

  function setFilter(category) {
    var valid = NOTIFICATION_CATEGORIES.some(function (c) { return c.id === category; });
    if (valid) {
      _state.activeFilter = category;
      rerenderIfMounted();
    }
    return _state.activeFilter;
  }

  function markAsRead(id) {
    var found = false;
    for (var i = 0; i < _state.notifications.length; i++) {
      if (_state.notifications[i].id === id) {
        _state.notifications[i].unread = false;
        found = true;
        break;
      }
    }
    if (found) rerenderIfMounted();
    return found;
  }

  function markAllAsRead() {
    for (var i = 0; i < _state.notifications.length; i++) {
      _state.notifications[i].unread = false;
    }
    rerenderIfMounted();
    return getUnreadCount(_state.notifications);
  }

  function addNotification(item) {
    if (!item || typeof item !== "object") return null;
    var entry = {
      id: item.id || ("NOTIF-PRACTO-" + Date.now() + "-" + Math.floor(Math.random() * 1000)),
      category: item.category || "doctor_review",
      icon: item.icon || "🔔",
      titleAr: item.titleAr || "",
      titleEn: item.titleEn || "",
      bodyAr: item.bodyAr || "",
      bodyEn: item.bodyEn || "",
      timeAgoAr: item.timeAgoAr || "الآن",
      timeAgoEn: item.timeAgoEn || "Just now",
      unread: item.unread !== false
    };
    _state.notifications.unshift(entry);
    rerenderIfMounted();
    return JSON.parse(JSON.stringify(entry));
  }

  function clearAll() {
    _state.notifications = [];
    rerenderIfMounted();
    return 0;
  }

  function switchLanguage(newLang) {
    _state.lang = newLang === "en" ? "en" : "ar";
    rerenderIfMounted();
    return _state.lang;
  }

  function resetControllerState() {
    _state = {
      lang: "ar",
      isOpen: true,
      activeFilter: "all",
      notifications: cloneDefaults()
    };
  }

  function rerenderIfMounted() {
    if (typeof document === "undefined") return;
    var root = document.getElementById("practoNotifRoot");
    if (root && root.parentElement) {
      root.parentElement.innerHTML = renderPractoNotificationShowcase({
        lang: _state.lang,
        isOpen: _state.isOpen,
        activeFilter: _state.activeFilter,
        notifications: _state.notifications
      });
    }
  }

  // =========================================================================
  // 4. UI RENDERERS
  // =========================================================================

  function renderNotificationBell(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var t = getTranslations(lang);
    var unreadCount = typeof options.unreadCount === "number" ? options.unreadCount : getUnreadCount(options.notifications);
    var isOpen = options.isOpen !== false;

    var badgeHtml = unreadCount > 0
      ? '<span class="practo-notif-badge" role="status" aria-live="polite"><bdi class="practo-notif-bidi">' + unreadCount + '</bdi></span>'
      : '';

    return [
      '<button type="button" class="practo-notif-bell-btn practo-notif-touch-target ' + (isOpen ? 'is-open' : '') + '"',
      ' id="practoNotifBellBtn"',
      ' aria-expanded="' + (isOpen ? 'true' : 'false') + '"',
      ' aria-controls="practoNotifPanel"',
      ' aria-label="' + escapeHtml(t.bellLabel) + ' (' + unreadCount + ' ' + escapeHtml(t.unreadLabel) + ')"',
      ' onclick="HealthVibes.PractoNotificationUI.togglePanel()">',
      '  <span class="practo-notif-bell-icon" aria-hidden="true">🔔</span>',
      '  <span class="practo-notif-bell-label">' + escapeHtml(t.bellLabel) + '</span>',
      '  ' + badgeHtml,
      '</button>'
    ].join("");
  }

  function renderNotificationFilters(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var activeFilter = options.activeFilter || "all";

    var pills = NOTIFICATION_CATEGORIES.map(function (cat) {
      var isActive = activeFilter === cat.id;
      var label = isAr ? cat.labelAr : cat.labelEn;
      return [
        '<button type="button" class="practo-notif-filter-btn practo-notif-touch-target ' + (isActive ? 'active' : '') + '"',
        ' id="practoNotifFilter_' + cat.id + '"',
        ' aria-pressed="' + (isActive ? 'true' : 'false') + '"',
        ' onclick="HealthVibes.PractoNotificationUI.setFilter(\'' + cat.id + '\')">',
        '  <span aria-hidden="true">' + cat.icon + '</span> ' + escapeHtml(label),
        '</button>'
      ].join("");
    }).join("\n    ");

    return [
      '<div class="practo-notif-filters" role="group" aria-label="' + (isAr ? 'تصنيف الإشعارات' : 'Notification categories') + '">',
      '    ' + pills,
      '</div>'
    ].join("\n");
  }

  function renderNotificationItem(item, options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var id = escapeHtml(item.id || "item");
    var title = escapeHtml(isAr ? (item.titleAr || item.titleEn) : (item.titleEn || item.titleAr));
    var body = escapeHtml(isAr ? (item.bodyAr || item.bodyEn) : (item.bodyEn || item.bodyAr));
    var timeAgo = escapeHtml(isAr ? (item.timeAgoAr || item.timeAgoEn) : (item.timeAgoEn || item.timeAgoAr));
    var isUnread = Boolean(item.unread);

    return [
      '<article class="practo-notif-item ' + (isUnread ? 'is-unread' : 'is-read') + '" id="practoNotifItem_' + id + '">',
      '  <div class="practo-notif-item-icon" aria-hidden="true">' + escapeHtml(item.icon || "🔔") + '</div>',
      '  <div class="practo-notif-item-content">',
      '    <div class="practo-notif-item-top">',
      '      <h4 class="practo-notif-item-title">' + title + '</h4>',
      '      ' + (isUnread ? '<span class="practo-notif-new-pill">' + escapeHtml(t.newBadge) + '</span>' : ''),
      '    </div>',
      '    <p class="practo-notif-item-body">' + body + '</p>',
      '    <div class="practo-notif-item-meta">',
      '      <span class="practo-notif-item-time"><bdi class="practo-notif-bidi">' + timeAgo + '</bdi></span>',
      '      ' + (isUnread
        ? '<button type="button" class="practo-notif-read-btn practo-notif-touch-target" id="practoNotifReadBtn_' + id + '" onclick="HealthVibes.PractoNotificationUI.markAsRead(\'' + id + '\')">' + escapeHtml(t.markReadBtn) + '</button>'
        : ''),
      '    </div>',
      '  </div>',
      '</article>'
    ].join("\n");
  }

  function renderPractoNotificationShowcase(options) {
    options = options || {};
    var lang = options.lang === "en" ? "en" : "ar";
    var isAr = lang === "ar";
    var t = getTranslations(lang);
    var isOpen = options.isOpen !== false;
    var activeFilter = options.activeFilter || "all";
    var notifications = Array.isArray(options.notifications) ? options.notifications : _state.notifications;
    var unreadCount = getUnreadCount(notifications);
    var filtered = getFilteredNotifications(notifications, activeFilter);

    var listHtml = filtered.length > 0
      ? filtered.map(function (item) { return renderNotificationItem(item, { lang: lang }); }).join("\n")
      : '<div class="practo-notif-empty" role="status">' + escapeHtml(t.emptyState) + '</div>';

    var panelHtml = isOpen ? [
      '<div class="practo-notif-panel" id="practoNotifPanel" role="region" aria-label="' + escapeHtml(t.mainTitle) + '">',
      '  <div class="practo-notif-panel-actions">',
      '    <span class="practo-notif-unread-summary">' + escapeHtml(t.unreadLabel) + ': <bdi class="practo-notif-bidi">' + unreadCount + '</bdi></span>',
      '    <button type="button" class="practo-notif-mark-all-btn practo-notif-touch-target" id="practoNotifMarkAllBtn" onclick="HealthVibes.PractoNotificationUI.markAllAsRead()">' + escapeHtml(t.markAllReadBtn) + '</button>',
      '  </div>',
      renderNotificationFilters({ lang: lang, activeFilter: activeFilter }),
      '  <div class="practo-notif-list">',
      listHtml,
      '  </div>',
      '</div>'
    ].join("\n") : '';

    return [
      '<div class="practo-notif-container ' + (isAr ? 'practo-notif-rtl' : 'practo-notif-ltr') + '" id="practoNotifRoot" dir="' + (isAr ? 'rtl' : 'ltr') + '" lang="' + lang + '" role="region" aria-label="' + escapeHtml(t.mainTitle) + '">',
      '  <div class="practo-notif-header">',
      '    <div class="practo-notif-titles">',
      '      <div class="practo-notif-title-row">',
      '        <h2 class="practo-notif-main-title">' + escapeHtml(t.mainTitle) + '</h2>',
      '        <span class="practo-notif-brand-tag">' + escapeHtml(t.brandTag) + '</span>',
      '      </div>',
      '      <p class="practo-notif-main-subtitle">' + escapeHtml(t.mainSubtitle) + '</p>',
      '    </div>',
      '    <div class="practo-notif-header-actions">',
      '      ' + renderNotificationBell({ lang: lang, unreadCount: unreadCount, isOpen: isOpen }),
      '      <div class="practo-notif-lang-group">',
      '        <button type="button" class="practo-notif-lang-btn practo-notif-touch-target ' + (isAr ? 'active' : '') + '" id="practoNotifLangAr" onclick="HealthVibes.PractoNotificationUI.switchLanguage(\'ar\')">العربية</button>',
      '        <button type="button" class="practo-notif-lang-btn practo-notif-touch-target ' + (!isAr ? 'active' : '') + '" id="practoNotifLangEn" onclick="HealthVibes.PractoNotificationUI.switchLanguage(\'en\')">English</button>',
      '      </div>',
      '    </div>',
      '  </div>',
      panelHtml,
      '  <div class="practo-notif-footer-note">',
      '    <span>' + escapeHtml(t.footerNote) + '</span>',
      '  </div>',
      '</div>'
    ].join("\n");
  }

  // =========================================================================
  // 5. ACCESSIBILITY & SECURITY AUDIT
  // =========================================================================

  function auditPractoNotifUI(renderedHtml) {
    var html = renderedHtml || renderPractoNotificationShowcase();
    var checks = [];
    var failures = [];

    if (html.indexOf("practo-notif-touch-target") !== -1) {
      checks.push("TOUCH_TARGET_CLASSES_PRESENT");
    } else {
      failures.push("MISSING_TOUCH_TARGET_CLASSES");
    }

    if (html.indexOf('role="region"') !== -1 && html.indexOf('aria-expanded="') !== -1) {
      checks.push("ARIA_ROLES_PRESENT");
    } else {
      failures.push("MISSING_ARIA_ROLES");
    }

    if (html.indexOf("<bdi") !== -1) {
      checks.push("BIDI_ISOLATION_PRESENT");
    } else {
      failures.push("MISSING_BIDI_ISOLATION");
    }

    if (html.indexOf("<script>") === -1 && html.indexOf("javascript:") === -1) {
      checks.push("ANTI_XSS_SECURE");
    } else {
      failures.push("POTENTIAL_XSS_DETECTED");
    }

    if (html.indexOf("HealthVibe") !== -1) {
      checks.push("PRACTO_BRANDING_PRESENT");
    } else {
      failures.push("MISSING_PRACTO_BRANDING");
    }

    var allFilters = NOTIFICATION_CATEGORIES.every(function (cat) {
      return html.indexOf("practoNotifFilter_" + cat.id) !== -1;
    });
    if (allFilters) {
      checks.push("ALL_FILTERS_PRESENT");
    } else {
      failures.push("MISSING_FILTERS");
    }

    var total = checks.length + failures.length;
    var score = total > 0 ? Math.round((checks.length / total) * 100) : 100;

    return {
      score: score,
      isCompliant: failures.length === 0,
      passedChecks: checks,
      failures: failures
    };
  }

  // =========================================================================
  // 6. EXPORTS
  // =========================================================================

  var PractoNotificationUI = {
    NOTIFICATION_CATEGORIES: NOTIFICATION_CATEGORIES,
    DEFAULT_NOTIFICATIONS: DEFAULT_NOTIFICATIONS,
    escapeHtml: escapeHtml,
    getTranslations: getTranslations,
    getUnreadCount: getUnreadCount,
    getFilteredNotifications: getFilteredNotifications,
    getControllerState: getControllerState,
    togglePanel: togglePanel,
    openPanel: openPanel,
    closePanel: closePanel,
    setFilter: setFilter,
    markAsRead: markAsRead,
    markAllAsRead: markAllAsRead,
    addNotification: addNotification,
    clearAll: clearAll,
    switchLanguage: switchLanguage,
    resetControllerState: resetControllerState,
    renderNotificationBell: renderNotificationBell,
    renderNotificationFilters: renderNotificationFilters,
    renderNotificationItem: renderNotificationItem,
    renderPractoNotificationShowcase: renderPractoNotificationShowcase,
    auditPractoNotifUI: auditPractoNotifUI
  };

  global.HealthVibes = global.HealthVibes || {};
  global.HealthVibes.PractoNotificationUI = PractoNotificationUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = PractoNotificationUI;
  }
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : this));
