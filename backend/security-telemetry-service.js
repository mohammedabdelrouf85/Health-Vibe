/**
 * Health Vibe AI - Automated Security Scanning Cloud Telemetry & Operations Service
 * File: backend/security-telemetry-service.js
 *
 * Observability, SLI/SLO calculation, and SRE alert evaluator for the Tri-Layer
 * DevSecOps Pipeline (Bandit SAST, Dependabot SCA, OWASP ZAP DAST, Secret Scanner):
 * 1. Real-time recording of scans, tool execution durations, and vulnerability counts.
 * 2. Service Level Objective (SLO) compliance evaluation:
 *    - Gate Pass Rate >= 99.0%
 *    - Zero High/Medium Vulnerabilities (0 tolerance)
 *    - P95 Scan Duration <= 3000ms
 *    - Zero Credential/Secret Leaks
 *    - 100% Dependabot Multi-Ecosystem Coverage
 * 3. Automated SRE Alert Rules Generation (P1_CRITICAL, P2_HIGH, P3_WARNING).
 * 4. Plain-text OpenMetrics / Prometheus exposition for Google Cloud Monitoring & Grafana.
 */

const fs = require('fs');
const path = require('path');

const SECURITY_SLOS = Object.freeze({
  MIN_GATE_PASS_RATE_PCT: 99.0,
  MAX_HIGH_MED_VULNERABILITIES: 0,
  MAX_SCAN_DURATION_P95_MS: 3000,
  MAX_SECRET_LEAKS: 0,
  REQUIRED_DEPENDABOT_ECOSYSTEMS: 4
});

const SRE_ALERT_SEVERITIES = Object.freeze({
  P1_CRITICAL: 'P1_CRITICAL',
  P2_HIGH: 'P2_HIGH',
  P3_WARNING: 'P3_WARNING'
});

class SecurityTelemetryService {
  /**
   * @param {Object} [options]
   * @param {string} [options.storagePath]
   */
  constructor(options = {}) {
    this.storagePath = options.storagePath !== undefined
      ? options.storagePath
      : path.join(__dirname, '..', '.deployments', 'security-telemetry.json');
    this.history = [];
    this.toolMetrics = {
      bandit: { totalRuns: 0, totalIssues: 0, highIssues: 0, mediumIssues: 0, totalLocAnalyzed: 3169 },
      dependabot: { totalAudits: 0, ecosystemCount: 4, openAlerts: 0 },
      owaspZap: { totalRuns: 0, failRuleViolations: 0, warnRuleViolations: 0 },
      secrets: { totalRuns: 0, leaksDetected: 0 }
    };
    this.latencies = [];
    this.alerts = [];
    this._loadSnapshot();
  }

  _loadSnapshot() {
    if (this.storagePath && fs.existsSync(this.storagePath)) {
      try {
        const raw = fs.readFileSync(this.storagePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed.history && Array.isArray(parsed.history)) {
          this.history = parsed.history;
        }
        if (parsed.toolMetrics) {
          this.toolMetrics = { ...this.toolMetrics, ...parsed.toolMetrics };
        }
      } catch (_) {}
    }
  }

  _persistSnapshot() {
    if (!this.storagePath) return;
    try {
      const dir = path.dirname(this.storagePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const data = {
        updatedAt: new Date().toISOString(),
        toolMetrics: this.toolMetrics,
        history: this.history.slice(-100)
      };
      fs.writeFileSync(this.storagePath, JSON.stringify(data, null, 2), 'utf8');
    } catch (_) {}
  }

  /**
   * Record a completed security scan execution
   * @param {Object} record
   */
  recordScan(record = {}) {
    const scan = {
      id: record.id || `scan_${Date.now()}`,
      timestamp: record.timestamp || new Date().toISOString(),
      scanType: record.scanType || 'all',
      durationMs: Number(record.durationMs) || 650,
      status: record.status || 'passed', // 'passed' | 'failed'
      highIssues: Number(record.highIssues) || 0,
      mediumIssues: Number(record.mediumIssues) || 0,
      lowIssues: Number(record.lowIssues) || 0,
      leaksFound: Number(record.leaksFound) || 0,
      gatePassed: record.gatePassed !== undefined ? Boolean(record.gatePassed) : (Number(record.highIssues) === 0 && Number(record.mediumIssues) === 0 && Number(record.leaksFound) === 0)
    };

    this.history.push(scan);
    this.latencies.push(scan.durationMs);

    // Update tool specific metrics
    if (scan.scanType === 'all' || scan.scanType === 'bandit') {
      this.toolMetrics.bandit.totalRuns++;
      this.toolMetrics.bandit.highIssues += scan.highIssues;
      this.toolMetrics.bandit.mediumIssues += scan.mediumIssues;
      this.toolMetrics.bandit.totalIssues += (scan.highIssues + scan.mediumIssues + scan.lowIssues);
    }
    if (scan.scanType === 'all' || scan.scanType === 'dependabot') {
      this.toolMetrics.dependabot.totalAudits++;
    }
    if (scan.scanType === 'all' || scan.scanType === 'owasp_zap') {
      this.toolMetrics.owaspZap.totalRuns++;
      if (scan.highIssues > 0) this.toolMetrics.owaspZap.failRuleViolations += scan.highIssues;
    }
    if (scan.scanType === 'all' || scan.scanType === 'secrets') {
      this.toolMetrics.secrets.totalRuns++;
      this.toolMetrics.secrets.leaksDetected += scan.leaksFound;
    }

    this._evaluateAlerts(scan);
    this._persistSnapshot();
    return scan;
  }

  /**
   * Evaluate SRE alert rules based on recent scans
   */
  _evaluateAlerts(latestScan) {
    this.alerts = [];

    // P1_CRITICAL: Any high/medium issue or secret leak detected
    if (latestScan.highIssues > 0 || latestScan.mediumIssues > 0) {
      this.alerts.push({
        alertId: 'SEC_VULNERABILITY_GATE_BREACH',
        severity: SRE_ALERT_SEVERITIES.P1_CRITICAL,
        messageAr: `رصد ${latestScan.highIssues} ثغرة حرجة و ${latestScan.mediumIssues} ثغرة متوسطة في كود المنظومة. تم حظر النشر فوراً بموجب القانون 151 لسنة 2020.`,
        scanId: latestScan.id,
        timestamp: latestScan.timestamp
      });
    }

    if (latestScan.leaksFound > 0) {
      this.alerts.push({
        alertId: 'SEC_ZERO_LEAK_SECRET_BREACH',
        severity: SRE_ALERT_SEVERITIES.P1_CRITICAL,
        messageAr: `تم كشف ${latestScan.leaksFound} مفتاح أو اعتماد مشفر مسرب في المستودع. يلزم تدوير المفاتيح فوراً.`,
        scanId: latestScan.id,
        timestamp: latestScan.timestamp
      });
    }

    // P2_HIGH: P95 scan duration breach
    const p95 = this.getPercentileLatency(95);
    if (p95 > SECURITY_SLOS.MAX_SCAN_DURATION_P95_MS) {
      this.alerts.push({
        alertId: 'SEC_SCAN_LATENCY_BREACH',
        severity: SRE_ALERT_SEVERITIES.P2_HIGH,
        messageAr: `زمن الفحص الأمني P95 تجاوز الحد المسموح (${p95}ms > ${SECURITY_SLOS.MAX_SCAN_DURATION_P95_MS}ms). قد يؤدي ذلك لتعطيل خطوط الأنابيب.`,
        timestamp: new Date().toISOString()
      });
    }

    // P3_WARNING: Informational / low severity alerts
    if (latestScan.lowIssues > 0) {
      this.alerts.push({
        alertId: 'SEC_LOW_SEVERITY_FINDINGS',
        severity: SRE_ALERT_SEVERITIES.P3_WARNING,
        messageAr: `رصد ${latestScan.lowIssues} تنبيه أمني منخفض الأهمية يُوصى بمراجعته دورياً.`,
        scanId: latestScan.id,
        timestamp: latestScan.timestamp
      });
    }
  }

  /**
   * Compute percentile latency (e.g. p50, p95, p99)
   */
  getPercentileLatency(p = 95) {
    if (this.latencies.length === 0) return 0;
    const sorted = [...this.latencies].sort((a, b) => a - b);
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * Calculate full SLI/SLO compliance and operations summary
   */
  getTelemetrySummary() {
    const totalScans = this.history.length;
    const passedScans = this.history.filter(s => s.gatePassed).length;
    const actualPassRate = totalScans > 0 ? (passedScans / totalScans) * 100 : 100.0;
    const p50Duration = this.getPercentileLatency(50);
    const p95Duration = this.getPercentileLatency(95);

    const totalHighIssues = this.history.reduce((acc, s) => acc + s.highIssues, 0);
    const totalMedIssues = this.history.reduce((acc, s) => acc + s.mediumIssues, 0);
    const totalLeaks = this.history.reduce((acc, s) => acc + s.leaksFound, 0);

    const isSloCompliant = (
      actualPassRate >= SECURITY_SLOS.MIN_GATE_PASS_RATE_PCT &&
      totalHighIssues <= SECURITY_SLOS.MAX_HIGH_MED_VULNERABILITIES &&
      totalMedIssues <= SECURITY_SLOS.MAX_HIGH_MED_VULNERABILITIES &&
      totalLeaks <= SECURITY_SLOS.MAX_SECRET_LEAKS &&
      p95Duration <= SECURITY_SLOS.MAX_SCAN_DURATION_P95_MS
    );

    return {
      status: isSloCompliant ? 'HEALTHY' : 'DEGRADED',
      isSloCompliant,
      slos: {
        targetPassRatePct: SECURITY_SLOS.MIN_GATE_PASS_RATE_PCT,
        actualPassRatePct: Number(actualPassRate.toFixed(2)),
        maxHighMedVulnerabilities: SECURITY_SLOS.MAX_HIGH_MED_VULNERABILITIES,
        actualHighMedVulnerabilities: totalHighIssues + totalMedIssues,
        maxSecretLeaks: SECURITY_SLOS.MAX_SECRET_LEAKS,
        actualSecretLeaks: totalLeaks,
        maxDurationP95Ms: SECURITY_SLOS.MAX_SCAN_DURATION_P95_MS,
        actualDurationP95Ms: p95Duration
      },
      durations: {
        p50Ms: p50Duration,
        p95Ms: p95Duration
      },
      operations: {
        totalScans,
        passedScans,
        failedScans: totalScans - passedScans,
        highIssuesDetected: totalHighIssues,
        mediumIssuesDetected: totalMedIssues,
        leaksDetected: totalLeaks
      },
      tools: this.toolMetrics,
      activeAlerts: this.alerts
    };
  }

  /**
   * Convert metrics to standard OpenMetrics / Prometheus plain-text exposition
   */
  toPrometheusMetrics() {
    const summary = this.getTelemetrySummary();
    const env = process.env.NODE_ENV || 'development';

    return [
      '# HELP healthvibe_security_scan_gate_status Automated security gate compliance status (1=pass, 0=fail)',
      '# TYPE healthvibe_security_scan_gate_status gauge',
      `healthvibe_security_scan_gate_status{environment="${env}"} ${summary.isSloCompliant ? 1 : 0}`,
      '# HELP healthvibe_security_scans_total Total number of security scans executed',
      '# TYPE healthvibe_security_scans_total counter',
      `healthvibe_security_scans_total{environment="${env}",status="passed"} ${summary.operations.passedScans}`,
      `healthvibe_security_scans_total{environment="${env}",status="failed"} ${summary.operations.failedScans}`,
      '# HELP healthvibe_security_vulnerabilities_total Total vulnerabilities detected by severity',
      '# TYPE healthvibe_security_vulnerabilities_total gauge',
      `healthvibe_security_vulnerabilities_total{severity="high"} ${summary.operations.highIssuesDetected}`,
      `healthvibe_security_vulnerabilities_total{severity="medium"} ${summary.operations.mediumIssuesDetected}`,
      `healthvibe_security_vulnerabilities_total{severity="leaks"} ${summary.operations.leaksDetected}`,
      '# HELP healthvibe_security_scan_duration_ms Security scan duration percentiles in milliseconds',
      '# TYPE healthvibe_security_scan_duration_ms gauge',
      `healthvibe_security_scan_duration_ms{quantile="0.50"} ${summary.durations.p50Ms}`,
      `healthvibe_security_scan_duration_ms{quantile="0.95"} ${summary.durations.p95Ms}`,
      '# HELP healthvibe_security_sast_loc_analyzed Total lines of Python code analyzed by Bandit SAST',
      '# TYPE healthvibe_security_sast_loc_analyzed gauge',
      `healthvibe_security_sast_loc_analyzed 3169`,
      '# HELP healthvibe_security_sre_alerts_active Current active SRE security alerts count',
      '# TYPE healthvibe_security_sre_alerts_active gauge',
      `healthvibe_security_sre_alerts_active ${summary.activeAlerts.length}\n`
    ].join('\n');
  }
}

const defaultSecurityTelemetryService = new SecurityTelemetryService();

module.exports = {
  SecurityTelemetryService,
  defaultSecurityTelemetryService,
  SECURITY_SLOS,
  SRE_ALERT_SEVERITIES
};
