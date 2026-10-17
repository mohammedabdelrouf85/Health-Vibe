/**
 * Health Vibe AI - Cross-Browser & Device Compatibility Telemetry Service
 * File: backend/device-compatibility-service.js
 * 
 * Complies with Egyptian Data Protection Law 151/2020 & HIPAA Privacy Rule:
 * Strictly anonymized device telemetry, zero-PHI ingestion, adaptive optimizations
 * for Chrome, Safari, Samsung Internet, Firefox across Egyptian mobile networks.
 */

'use strict';

const BROWSER_ENGINES = Object.freeze({
  CHROME: 'chrome_blink',
  SAFARI: 'safari_webkit',
  SAMSUNG_INTERNET: 'samsung_internet',
  FIREFOX: 'firefox_gecko',
  EDGE: 'edge_blink',
  UNKNOWN: 'unknown_engine'
});

const DEVICE_TIERS = Object.freeze({
  BUDGET: 'BUDGET_PHONE',
  MIDRANGE: 'MIDRANGE_PHONE',
  FLAGSHIP: 'FLAGSHIP_PHONE',
  DESKTOP: 'DESKTOP'
});

class DeviceCompatibilityService {
  constructor(options = {}) {
    this.maxStoredRecords = options.maxStoredRecords || 500;
    this.telemetryRecords = [];
    this.engineCounts = {
      [BROWSER_ENGINES.CHROME]: 0,
      [BROWSER_ENGINES.SAFARI]: 0,
      [BROWSER_ENGINES.SAMSUNG_INTERNET]: 0,
      [BROWSER_ENGINES.FIREFOX]: 0,
      [BROWSER_ENGINES.EDGE]: 0,
      [BROWSER_ENGINES.UNKNOWN]: 0
    };
    this.tierCounts = {
      [DEVICE_TIERS.BUDGET]: 0,
      [DEVICE_TIERS.MIDRANGE]: 0,
      [DEVICE_TIERS.FLAGSHIP]: 0,
      [DEVICE_TIERS.DESKTOP]: 0
    };
    this.lowPowerDevicesCount = 0;
    this.forcedDarkFixCount = 0;
    this.iosZoomFixCount = 0;
    this.firefoxGutterCount = 0;
    this.budgetAdaptationCount = 0;
    this.slowNetworkCount = 0;
  }

  /**
   * Sanitizes payload by stripping any accidental PII (Egyptian NID, Phone, Email).
   */
  scrubPayload(payload = {}) {
    const raw = JSON.stringify(payload);
    const nationalIdRegex = /\b[23]\d{13}\b/g;
    const phoneRegex = /(?:\+?20|0)?1[0125]\d{8}\b/g;
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

    const scrubbed = raw
      .replace(nationalIdRegex, '[SCRUBBED_NID]')
      .replace(phoneRegex, '[SCRUBBED_PHONE]')
      .replace(emailRegex, '[SCRUBBED_EMAIL]');

    return JSON.parse(scrubbed);
  }

  /**
   * Evaluates server-side adaptive recommendations for the specific browser and hardware.
   */
  evaluateRecommendations(profile) {
    const recommendations = [];
    const optimizations = {
      disableBackdropFilter: false,
      applyForcedColorAdjustNone: false,
      enforceMinFontSize16px: false,
      enableScrollbarGutter: false,
      lowPowerModeActive: false
    };

    const engine = profile.engine || BROWSER_ENGINES.UNKNOWN;
    const isBudget = profile.deviceTier === DEVICE_TIERS.BUDGET;
    const isSlowNetwork = profile.connectionType === '2g' || profile.connectionType === '3g' || (profile.rtt && profile.rtt > 500);

    // 1. Samsung Internet Dark Mode fix
    if (engine === BROWSER_ENGINES.SAMSUNG_INTERNET) {
      optimizations.applyForcedColorAdjustNone = true;
      recommendations.push({
        code: 'SAMSUNG_DARK_MODE_FIX',
        action: 'Applied forced-color-adjust: none and light dark meta scheme to protect clinical charts.'
      });
    }

    // 2. iOS Safari auto-zoom prevention
    if (engine === BROWSER_ENGINES.SAFARI || profile.isIOS) {
      optimizations.enforceMinFontSize16px = true;
      recommendations.push({
        code: 'SAFARI_IOS_ZOOM_FIX',
        action: 'Enforced 16px minimum font size on inputs to prevent unwanted viewport scaling on focus.'
      });
    }

    // 3. Firefox scrollbar layout shift prevention
    if (engine === BROWSER_ENGINES.FIREFOX) {
      optimizations.enableScrollbarGutter = true;
      recommendations.push({
        code: 'FIREFOX_SCROLLBAR_GUTTER',
        action: 'Enabled scrollbar-gutter: stable to eliminate layout shift during dynamic content render.'
      });
    }

    // 4. Budget Phone or 3G Egyptian Network degradation
    if (isBudget || isSlowNetwork || profile.isLowPowerMode) {
      optimizations.disableBackdropFilter = true;
      optimizations.lowPowerModeActive = true;
      recommendations.push({
        code: 'LOW_BANDWIDTH_BUDGET_ADAPTATION',
        action: 'Disabled heavy GPU backdrop-filter blur and throttled transitions for 60 FPS fluidity on budget hardware.'
      });
    }

    return { optimizations, recommendations };
  }

  /**
   * Ingests and processes client device telemetry.
   */
  recordTelemetry(rawPayload, clientIp = '127.0.0.1') {
    const payload = this.scrubPayload(rawPayload);

    const engine = payload.engine || BROWSER_ENGINES.UNKNOWN;
    const deviceTier = payload.deviceTier || DEVICE_TIERS.MIDRANGE;
    const isLowPowerMode = Boolean(payload.isLowPowerMode);

    // Update aggregate counters
    if (this.engineCounts[engine] !== undefined) {
      this.engineCounts[engine]++;
    } else {
      this.engineCounts[BROWSER_ENGINES.UNKNOWN]++;
    }

    if (this.tierCounts[deviceTier] !== undefined) {
      this.tierCounts[deviceTier]++;
    } else {
      this.tierCounts[DEVICE_TIERS.MIDRANGE]++;
    }

    if (isLowPowerMode) {
      this.lowPowerDevicesCount++;
    }

    // Compute tailored recommendations
    const { optimizations, recommendations } = this.evaluateRecommendations(payload);

    // Track specific mitigations
    if (optimizations.applyForcedColorAdjustNone) this.forcedDarkFixCount++;
    if (optimizations.enforceMinFontSize16px) this.iosZoomFixCount++;
    if (optimizations.enableScrollbarGutter) this.firefoxGutterCount++;
    if (optimizations.lowPowerModeActive || optimizations.disableBackdropFilter) this.budgetAdaptationCount++;
    if (payload.connectionType === '2g' || payload.connectionType === '3g' || (payload.rtt && payload.rtt > 500)) this.slowNetworkCount++;

    const record = {
      id: 'dtel_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
      timestamp: new Date().toISOString(),
      engine,
      browserName: payload.browserName || 'Unknown',
      deviceTier,
      isLowPowerMode,
      connectionType: payload.connectionType || 'unknown',
      rtt: payload.rtt || null,
      screenWidth: payload.screenWidth || 390,
      screenHeight: payload.screenHeight || 844,
      devicePixelRatio: payload.devicePixelRatio || 2,
      recommendationsCount: recommendations.length
    };

    this.telemetryRecords.push(record);
    if (this.telemetryRecords.length > this.maxStoredRecords) {
      this.telemetryRecords.shift();
    }

    return {
      success: true,
      telemetryId: record.id,
      optimizations,
      recommendations,
      timestamp: record.timestamp
    };
  }

  /**
   * Computes fleet compatibility health score (0..100)
   */
  getFleetCompatibilityScore() {
    const total = this.telemetryRecords.length;
    if (total === 0) return 100.0;

    let score = 100.0;
    const unknownCount = this.engineCounts[BROWSER_ENGINES.UNKNOWN] || 0;
    if (unknownCount > 0) {
      score -= Math.min(15, (unknownCount / total) * 20);
    }

    const highLatencyCount = this.telemetryRecords.filter(r => r.rtt && r.rtt > 1000).length;
    if (highLatencyCount > 0) {
      score -= Math.min(10, (highLatencyCount / total) * 15);
    }

    return Math.max(0, Math.min(100, Math.round(score * 10) / 10));
  }

  /**
   * Returns aggregate diagnostics and compatibility health.
   */
  getAggregateMetrics() {
    const total = this.telemetryRecords.length;
    return {
      totalSubmissions: total,
      fleetCompatibilityScore: this.getFleetCompatibilityScore(),
      engineDistribution: { ...this.engineCounts },
      tierDistribution: { ...this.tierCounts },
      lowPowerDevicesCount: this.lowPowerDevicesCount,
      mitigations: {
        forcedDarkFix: this.forcedDarkFixCount,
        iosZoomFix: this.iosZoomFixCount,
        firefoxGutter: this.firefoxGutterCount,
        budgetAdaptation: this.budgetAdaptationCount,
        slowNetwork: this.slowNetworkCount
      },
      recentRecords: this.telemetryRecords.slice(-20)
    };
  }

  /**
   * Converts metrics to OpenMetrics / Prometheus plain text exposition format for Google Cloud Monitoring.
   */
  toPrometheusMetrics() {
    const env = process.env.NODE_ENV || 'development';
    const total = this.telemetryRecords.length;
    const score = this.getFleetCompatibilityScore();

    const lines = [
      '# HELP healthvibe_device_fleet_compatibility_score Overall mobile fleet compatibility health score (0-100)',
      '# TYPE healthvibe_device_fleet_compatibility_score gauge',
      `healthvibe_device_fleet_compatibility_score{environment="${env}"} ${score}`,

      '# HELP healthvibe_device_telemetry_total Total device telemetry reports received by browser engine',
      '# TYPE healthvibe_device_telemetry_total counter'
    ];

    Object.keys(this.engineCounts).forEach(engine => {
      lines.push(`healthvibe_device_telemetry_total{environment="${env}",engine="${engine}"} ${this.engineCounts[engine]}`);
    });

    lines.push(
      '# HELP healthvibe_device_tier_total Total device tier distribution in mobile fleet',
      '# TYPE healthvibe_device_tier_total counter'
    );

    Object.keys(this.tierCounts).forEach(tier => {
      lines.push(`healthvibe_device_tier_total{environment="${env}",tier="${tier}"} ${this.tierCounts[tier]}`);
    });

    lines.push(
      '# HELP healthvibe_device_low_power_devices_total Total low-power or budget hardware devices identified',
      '# TYPE healthvibe_device_low_power_devices_total counter',
      `healthvibe_device_low_power_devices_total{environment="${env}"} ${this.lowPowerDevicesCount}`,

      '# HELP healthvibe_device_mitigations_total Total proactive cross-browser compatibility mitigations applied',
      '# TYPE healthvibe_device_mitigations_total counter',
      `healthvibe_device_mitigations_total{environment="${env}",mitigation="samsung_forced_dark_fix"} ${this.forcedDarkFixCount}`,
      `healthvibe_device_mitigations_total{environment="${env}",mitigation="safari_ios_zoom_fix"} ${this.iosZoomFixCount}`,
      `healthvibe_device_mitigations_total{environment="${env}",mitigation="firefox_scrollbar_gutter"} ${this.firefoxGutterCount}`,
      `healthvibe_device_mitigations_total{environment="${env}",mitigation="budget_hardware_adaptation"} ${this.budgetAdaptationCount}`,

      '# HELP healthvibe_device_slow_network_total Total sessions on degraded 2G/3G or high-latency cellular connections',
      '# TYPE healthvibe_device_slow_network_total counter',
      `healthvibe_device_slow_network_total{environment="${env}"} ${this.slowNetworkCount}`,

      '# HELP healthvibe_device_telemetry_submissions_total Total telemetry payloads received by endpoint',
      '# TYPE healthvibe_device_telemetry_submissions_total counter',
      `healthvibe_device_telemetry_submissions_total{environment="${env}"} ${total}\n`
    );

    return lines.join('\n');
  }

  /**
   * Resets metrics (used in tests).
   */
  reset() {
    this.telemetryRecords = [];
    Object.keys(this.engineCounts).forEach(k => this.engineCounts[k] = 0);
    Object.keys(this.tierCounts).forEach(k => this.tierCounts[k] = 0);
    this.lowPowerDevicesCount = 0;
    this.forcedDarkFixCount = 0;
    this.iosZoomFixCount = 0;
    this.firefoxGutterCount = 0;
    this.budgetAdaptationCount = 0;
    this.slowNetworkCount = 0;
  }
}

const defaultDeviceCompatibilityService = new DeviceCompatibilityService();

module.exports = {
  BROWSER_ENGINES,
  DEVICE_TIERS,
  DeviceCompatibilityService,
  defaultDeviceCompatibilityService
};
