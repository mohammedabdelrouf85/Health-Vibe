/**
 * Health Vibe AI - Technical SEO Cloud Monitoring & Performance Operations Service
 * File: backend/seo-monitoring-service.js
 * 
 * Implements SRE observability, Core Web Vitals telemetry, Crawler inspection,
 * Zero-PHI compliance tripwires, and Prometheus / Cloud Monitoring exposition:
 * 1. Tracks Googlebot, Bingbot, Applebot crawl distribution and crawl response latency.
 * 2. Ingests client Core Web Vitals (LCP, INP, CLS, TTFB) across Egyptian networks.
 * 3. Enforces Zero-PHI invariance across all public metadata & structured data tags.
 * 4. Tracks Edge Cache hit/miss ratio for sitemap.xml, robots.txt, and metadata APIs.
 * 5. Generates OpenMetrics / Prometheus metrics and evaluates active SRE alerts.
 * 6. Persists telemetry snapshot to .deployments/seo-telemetry.json.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const SEO_SLOS = Object.freeze({
  LCP_P75_MAX_MS: 2500,
  INP_P75_MAX_MS: 200,
  CLS_P75_MAX: 0.1,
  TTFB_P75_MAX_MS: 600,
  MIN_CACHE_HIT_RATIO: 0.90,
  ZERO_PHI_TOLERANCE: 0,
  MIN_AUDIT_SCORE: 90
});

const CRAWLER_TYPES = Object.freeze({
  GOOGLEBOT: 'Googlebot',
  BINGBOT: 'Bingbot',
  APPLEBOT: 'Applebot',
  YANDEXBOT: 'YandexBot',
  GENERIC_CRAWLER: 'GenericCrawler',
  HUMAN_VISITOR: 'HumanVisitor'
});

class SeoMonitoringService {
  /**
   * @param {Object} [options]
   * @param {string} [options.storagePath]
   */
  constructor(options = {}) {
    this.storagePath = options.storagePath !== undefined
      ? options.storagePath
      : path.join(__dirname, '..', '.deployments', 'seo-telemetry.json');

    this.maxVitalsHistory = options.maxVitalsHistory || 500;
    this.maxCrawlerHistory = options.maxCrawlerHistory || 1000;

    this.crawlerStats = {
      [CRAWLER_TYPES.GOOGLEBOT]: 0,
      [CRAWLER_TYPES.BINGBOT]: 0,
      [CRAWLER_TYPES.APPLEBOT]: 0,
      [CRAWLER_TYPES.YANDEXBOT]: 0,
      [CRAWLER_TYPES.GENERIC_CRAWLER]: 0,
      [CRAWLER_TYPES.HUMAN_VISITOR]: 0
    };

    this.statusCounts = {
      '200': 0,
      '304': 0,
      '404': 0,
      '429': 0,
      '500': 0
    };

    this.edgeCache = {
      hits: 0,
      misses: 0
    };

    this.webVitalsRecords = {
      LCP: [],
      INP: [],
      CLS: [],
      TTFB: []
    };

    this.auditResults = [];
    this.zeroPhiViolationsTotal = 0;
    this.sitemapErrorsTotal = 0;
    this.schemaErrorsTotal = 0;

    this.loadPersistedTelemetry();
  }

  /**
   * Identifies search engine crawler from user agent.
   */
  detectCrawler(userAgent = '') {
    const ua = String(userAgent).toLowerCase();
    if (ua.includes('googlebot') || ua.includes('mediapartners-google')) return CRAWLER_TYPES.GOOGLEBOT;
    if (ua.includes('bingbot') || ua.includes('msnbot')) return CRAWLER_TYPES.BINGBOT;
    if (ua.includes('applebot')) return CRAWLER_TYPES.APPLEBOT;
    if (ua.includes('yandexbot')) return CRAWLER_TYPES.YANDEXBOT;
    if (ua.includes('bot') || ua.includes('crawler') || ua.includes('spider') || ua.includes('crawl')) {
      return CRAWLER_TYPES.GENERIC_CRAWLER;
    }
    return CRAWLER_TYPES.HUMAN_VISITOR;
  }

  /**
   * Sanitizes payload by stripping any accidental PII (Egyptian NID, Phone, Email).
   */
  scrubPayload(payload = {}) {
    const raw = JSON.stringify(payload);
    const nationalIdRegex = /\b[23]\d{13}\b/g;
    const phoneRegex = /\b(?:\+?20|0)?1[0125]\d{8}\b/g;
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

    const scrubbed = raw
      .replace(nationalIdRegex, '[NID_REDACTED]')
      .replace(phoneRegex, '[PHONE_REDACTED]')
      .replace(emailRegex, '[EMAIL_REDACTED]');

    return JSON.parse(scrubbed);
  }

  /**
   * Records a crawler or client visit to an SEO asset or page.
   */
  recordCrawlerVisit(data = {}) {
    const crawler = data.crawler || this.detectCrawler(data.userAgent);
    const statusCode = String(data.statusCode || 200);
    const isCacheHit = Boolean(data.cacheHit);

    if (this.crawlerStats[crawler] !== undefined) {
      this.crawlerStats[crawler]++;
    } else {
      this.crawlerStats[CRAWLER_TYPES.GENERIC_CRAWLER]++;
    }

    if (this.statusCounts[statusCode] !== undefined) {
      this.statusCounts[statusCode]++;
    } else {
      this.statusCounts[statusCode] = 1;
    }

    if (isCacheHit) {
      this.edgeCache.hits++;
    } else {
      this.edgeCache.misses++;
    }

    if (data.path && data.path.includes('sitemap.xml') && (statusCode === '404' || statusCode.startsWith('5'))) {
      this.sitemapErrorsTotal++;
    }

    this.persistTelemetryThrottled();

    return {
      crawler,
      statusCode,
      cacheHit: isCacheHit
    };
  }

  /**
   * Ingests client Core Web Vitals telemetry (LCP, INP, CLS, TTFB).
   */
  recordWebVital(rawEvent = {}) {
    const event = this.scrubPayload(rawEvent);
    const metric = String(event.metric || '').toUpperCase();

    if (!['LCP', 'INP', 'CLS', 'TTFB'].includes(metric)) {
      return { success: false, error: 'INVALID_METRIC' };
    }

    const value = parseFloat(event.value);
    if (isNaN(value) || value < 0) {
      return { success: false, error: 'INVALID_VALUE' };
    }

    const entry = {
      value,
      rating: event.rating || (metric === 'CLS' ? (value <= 0.1 ? 'good' : 'poor') : (value <= 2500 ? 'good' : 'poor')),
      page: event.page || 'home',
      country: event.country || 'EG',
      connectionType: event.connectionType || '4g',
      timestamp: new Date().toISOString()
    };

    this.webVitalsRecords[metric].push(entry);
    if (this.webVitalsRecords[metric].length > this.maxVitalsHistory) {
      this.webVitalsRecords[metric].shift();
    }

    this.persistTelemetryThrottled();

    return { success: true, metric, entry };
  }

  /**
   * Records an automated SEO audit evaluation result.
   */
  recordAuditResult(result = {}) {
    const clean = this.scrubPayload(result);
    const entry = {
      page: clean.page || 'index.html',
      score: clean.score !== undefined ? clean.score : 100,
      issuesCount: clean.issuesCount || 0,
      isCompliant: clean.isCompliant !== undefined ? clean.isCompliant : true,
      timestamp: new Date().toISOString()
    };

    if (clean.schemaValid === false) {
      this.schemaErrorsTotal++;
    }

    this.auditResults.push(entry);
    if (this.auditResults.length > 50) this.auditResults.shift();

    this.persistTelemetryThrottled();
    return entry;
  }

  /**
   * Records an automated Zero-PHI surveillance inspection.
   */
  recordZeroPhiScan(data = {}) {
    const textToCheck = String(data.sample || '');
    const nationalIdRegex = /\b[23]\d{13}\b/;
    const phoneRegex = /\b(?:\+?20|0)?1[0125]\d{8}\b/;

    const hasNid = nationalIdRegex.test(textToCheck);
    const hasPhone = phoneRegex.test(textToCheck);

    const violations = (hasNid ? 1 : 0) + (hasPhone ? 1 : 0);
    if (violations > 0) {
      this.zeroPhiViolationsTotal += violations;
    }

    this.persistTelemetryThrottled();

    return {
      passed: violations === 0,
      violationsDetected: violations,
      zeroPhiViolationsTotal: this.zeroPhiViolationsTotal
    };
  }

  /**
   * Computes P75 and P95 percentiles for a metric array.
   */
  calculatePercentile(values, percentile) {
    if (!values || values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * Returns a comprehensive telemetry summary and SLO evaluation.
   */
  getTelemetrySummary() {
    const totalCacheReqs = this.edgeCache.hits + this.edgeCache.misses;
    const cacheHitRatio = totalCacheReqs > 0 ? (this.edgeCache.hits / totalCacheReqs) : 1.0;

    const lcpValues = this.webVitalsRecords.LCP.map(r => r.value);
    const inpValues = this.webVitalsRecords.INP.map(r => r.value);
    const clsValues = this.webVitalsRecords.CLS.map(r => r.value);
    const ttfbValues = this.webVitalsRecords.TTFB.map(r => r.value);

    const lcpP75 = this.calculatePercentile(lcpValues, 75);
    const inpP75 = this.calculatePercentile(inpValues, 75);
    const clsP75 = this.calculatePercentile(clsValues, 75);
    const ttfbP75 = this.calculatePercentile(ttfbValues, 75);

    const latestAudit = this.auditResults.length > 0 ? this.auditResults[this.auditResults.length - 1] : { score: 100, isCompliant: true };

    const sloStatus = {
      lcpCompliant: lcpP75 <= SEO_SLOS.LCP_P75_MAX_MS,
      inpCompliant: inpP75 <= SEO_SLOS.INP_P75_MAX_MS,
      clsCompliant: clsP75 <= SEO_SLOS.CLS_P75_MAX,
      edgeCacheCompliant: cacheHitRatio >= SEO_SLOS.MIN_CACHE_HIT_RATIO,
      zeroPhiCompliant: this.zeroPhiViolationsTotal === 0,
      auditCompliant: latestAudit.score >= SEO_SLOS.MIN_AUDIT_SCORE
    };

    const isHealthy = Object.values(sloStatus).every(v => v === true);

    const activeAlerts = [];
    if (!sloStatus.zeroPhiCompliant) {
      activeAlerts.push({
        alert: 'SeoZeroPhiViolationBreach',
        severity: 'P1_CRITICAL',
        summary: 'Zero-PHI Invariance breached in public metadata'
      });
    }
    if (this.sitemapErrorsTotal > 0) {
      activeAlerts.push({
        alert: 'SeoSitemapCrawlErrorSpike',
        severity: 'P1_CRITICAL',
        summary: 'sitemap.xml returning errors or malformed XML'
      });
    }
    if (!sloStatus.lcpCompliant && lcpValues.length >= 3) {
      activeAlerts.push({
        alert: 'SeoCoreWebVitalsLcpDegradation',
        severity: 'P1_CRITICAL',
        summary: `P75 LCP (${lcpP75}ms) exceeds 2500ms threshold`
      });
    }
    if (!sloStatus.clsCompliant && clsValues.length >= 3) {
      activeAlerts.push({
        alert: 'SeoCoreWebVitalsClsShiftSurge',
        severity: 'P2_HIGH',
        summary: `P75 CLS (${clsP75}) exceeds 0.1 threshold`
      });
    }
    if (!sloStatus.edgeCacheCompliant && totalCacheReqs >= 20) {
      activeAlerts.push({
        alert: 'SeoEdgeCacheMissRatioHigh',
        severity: 'P2_HIGH',
        summary: `Edge Cache Hit Ratio (${(cacheHitRatio * 100).toFixed(1)}%) below 90%`
      });
    }

    return {
      healthy: isHealthy,
      crawlerDistribution: { ...this.crawlerStats },
      statusCounts: { ...this.statusCounts },
      edgeCache: {
        hits: this.edgeCache.hits,
        misses: this.edgeCache.misses,
        hitRatio: parseFloat(cacheHitRatio.toFixed(3))
      },
      coreWebVitalsP75: {
        LCP: lcpP75,
        INP: inpP75,
        CLS: parseFloat(clsP75.toFixed(3)),
        TTFB: ttfbP75
      },
      sampleCounts: {
        LCP: lcpValues.length,
        INP: inpValues.length,
        CLS: clsValues.length,
        TTFB: ttfbValues.length
      },
      latestAudit,
      zeroPhiViolationsTotal: this.zeroPhiViolationsTotal,
      sitemapErrorsTotal: this.sitemapErrorsTotal,
      schemaErrorsTotal: this.schemaErrorsTotal,
      sloStatus,
      activeAlerts
    };
  }

  /**
   * Generates OpenMetrics / Prometheus plaintext metrics exposition.
   */
  toPrometheusMetrics() {
    const summary = this.getTelemetrySummary();
    const lines = [];

    lines.push('# HELP healthvibe_seo_crawler_requests_total Total crawl requests by bot type');
    lines.push('# TYPE healthvibe_seo_crawler_requests_total counter');
    for (const [crawler, count] of Object.entries(summary.crawlerDistribution)) {
      lines.push(`healthvibe_seo_crawler_requests_total{crawler="${crawler}"} ${count}`);
    }

    lines.push('# HELP healthvibe_seo_edge_cache_hits_total Total Edge Cache Hits');
    lines.push('# TYPE healthvibe_seo_edge_cache_hits_total counter');
    lines.push(`healthvibe_seo_edge_cache_hits_total ${summary.edgeCache.hits}`);

    lines.push('# HELP healthvibe_seo_edge_cache_requests_total Total Edge Cache Requests');
    lines.push('# TYPE healthvibe_seo_edge_cache_requests_total counter');
    lines.push(`healthvibe_seo_edge_cache_requests_total ${summary.edgeCache.hits + summary.edgeCache.misses}`);

    lines.push('# HELP healthvibe_seo_web_vitals_p75 75th percentile Core Web Vitals');
    lines.push('# TYPE healthvibe_seo_web_vitals_p75 gauge');
    lines.push(`healthvibe_seo_web_vitals_p75{metric="LCP"} ${summary.coreWebVitalsP75.LCP}`);
    lines.push(`healthvibe_seo_web_vitals_p75{metric="INP"} ${summary.coreWebVitalsP75.INP}`);
    lines.push(`healthvibe_seo_web_vitals_p75{metric="CLS"} ${summary.coreWebVitalsP75.CLS}`);
    lines.push(`healthvibe_seo_web_vitals_p75{metric="TTFB"} ${summary.coreWebVitalsP75.TTFB}`);

    lines.push('# HELP healthvibe_seo_zero_phi_violations_total Total Zero-PHI compliance violations');
    lines.push('# TYPE healthvibe_seo_zero_phi_violations_total counter');
    lines.push(`healthvibe_seo_zero_phi_violations_total ${summary.zeroPhiViolationsTotal}`);

    lines.push('# HELP healthvibe_seo_sitemap_errors_total Total sitemap.xml fetch errors');
    lines.push('# TYPE healthvibe_seo_sitemap_errors_total counter');
    lines.push(`healthvibe_seo_sitemap_errors_total ${summary.sitemapErrorsTotal}`);

    lines.push('# HELP healthvibe_seo_schema_errors_total Total Schema.org validation failures');
    lines.push('# TYPE healthvibe_seo_schema_errors_total counter');
    lines.push(`healthvibe_seo_schema_errors_total ${summary.schemaErrorsTotal}`);

    return lines.join('\n') + '\n';
  }

  /**
   * Persists current state to disk.
   */
  persistTelemetry() {
    try {
      const dir = path.dirname(this.storagePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const snapshot = {
        crawlerStats: this.crawlerStats,
        statusCounts: this.statusCounts,
        edgeCache: this.edgeCache,
        webVitalsRecords: this.webVitalsRecords,
        auditResults: this.auditResults,
        zeroPhiViolationsTotal: this.zeroPhiViolationsTotal,
        sitemapErrorsTotal: this.sitemapErrorsTotal,
        schemaErrorsTotal: this.schemaErrorsTotal,
        lastSaved: new Date().toISOString()
      };

      fs.writeFileSync(this.storagePath, JSON.stringify(snapshot, null, 2), 'utf8');
      return true;
    } catch (err) {
      console.warn('[SEO TELEMETRY PERSISTENCE WARNING]:', err.message);
      return false;
    }
  }

  /**
   * Throttled persistence helper.
   */
  persistTelemetryThrottled() {
    if (this._persistTimer) return;
    this._persistTimer = setTimeout(() => {
      this._persistTimer = null;
      this.persistTelemetry();
    }, 500);
  }

  /**
   * Loads state from disk if available.
   */
  loadPersistedTelemetry() {
    try {
      if (fs.existsSync(this.storagePath)) {
        const raw = fs.readFileSync(this.storagePath, 'utf8');
        const data = JSON.parse(raw);
        if (data.crawlerStats) this.crawlerStats = { ...this.crawlerStats, ...data.crawlerStats };
        if (data.statusCounts) this.statusCounts = { ...this.statusCounts, ...data.statusCounts };
        if (data.edgeCache) this.edgeCache = { ...this.edgeCache, ...data.edgeCache };
        if (data.webVitalsRecords) this.webVitalsRecords = { ...this.webVitalsRecords, ...data.webVitalsRecords };
        if (Array.isArray(data.auditResults)) this.auditResults = data.auditResults;
        if (typeof data.zeroPhiViolationsTotal === 'number') this.zeroPhiViolationsTotal = data.zeroPhiViolationsTotal;
        if (typeof data.sitemapErrorsTotal === 'number') this.sitemapErrorsTotal = data.sitemapErrorsTotal;
        if (typeof data.schemaErrorsTotal === 'number') this.schemaErrorsTotal = data.schemaErrorsTotal;
      }
    } catch (err) {
      console.warn('[SEO TELEMETRY LOAD WARNING]:', err.message);
    }
  }
}

module.exports = SeoMonitoringService;
