/**
 * Health Vibe AI - CI/CD Cloud Telemetry & DORA Metrics Service
 *
 * Implements:
 * 1. DORA Metrics Computation:
 *    - Deployment Frequency (DF): Number of successful deployments per time window.
 *    - Lead Time for Changes (LT): Time between commit timestamp and production deployment.
 *    - Change Failure Rate (CFR): Proportion of deployments requiring rollback or hotfix (< 15% target).
 *    - Mean Time to Restore (MTTR): Elapsed time between failure detection and stable rollback completion (< 5m target).
 * 2. Stage Profiling: Preflight, Attestation, Deployment, Smoke Testing latencies.
 * 3. Service Level Objectives (SLOs) & Error Budget tracking.
 * 4. Automated Alert Rules for threshold breaches (CFR > 15%, Probe Latency > 1500ms, MTTR > 300s).
 * 5. Prometheus / OpenMetrics Exposition format for Google Cloud Monitoring & Grafana.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_METRICS_PATH = path.resolve(__dirname, '..', '.deployments', 'cicd-telemetry.json');

const SLO_TARGETS = Object.freeze({
  PIPELINE_AVAILABILITY_PCT: 99.9,
  MAX_CHANGE_FAILURE_RATE_PCT: 15.0,
  MAX_MTTR_SECONDS: 300,            // 5 minutes
  MAX_SMOKE_PROBE_LATENCY_MS: 1500,  // 1.5 seconds
  MAX_DEPLOYMENT_DURATION_SECONDS: 600 // 10 minutes
});

class CicdTelemetryService {
  constructor(options = {}) {
    this.storagePath = options.storagePath || DEFAULT_METRICS_PATH;
    this.data = this._loadData();
  }

  _loadData() {
    try {
      if (fs.existsSync(this.storagePath)) {
        const raw = fs.readFileSync(this.storagePath, 'utf8');
        return JSON.parse(raw);
      }
    } catch (_) {}

    return {
      version: '1.0.0',
      lastUpdated: new Date().toISOString(),
      events: [],
      smokeProbesHistory: [],
      alerts: []
    };
  }

  _saveData() {
    try {
      const dir = path.dirname(this.storagePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      this.data.lastUpdated = new Date().toISOString();
      fs.writeFileSync(this.storagePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (err) {
      console.warn('[CI/CD Telemetry] Failed to save telemetry data:', err.message);
    }
  }

  /**
   * Record a deployment run (success or failure)
   */
  recordDeployment({
    environment = 'staging',
    releaseId,
    commitSha,
    commitTimestamp = null,
    status = 'success', // 'success', 'failed', 'rolled_back'
    durationMs = 0,
    stageDurations = {},
    errorMessage = null
  }) {
    const timestamp = new Date().toISOString();
    const event = {
      id: `dep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'deployment',
      environment,
      releaseId: releaseId || `rel_${Date.now()}`,
      commitSha: commitSha || 'HEAD',
      commitTimestamp: commitTimestamp || timestamp,
      status,
      durationMs,
      stageDurations: {
        preflightMs: stageDurations.preflightMs || 0,
        attestationMs: stageDurations.attestationMs || 0,
        deployMs: stageDurations.deployMs || 0,
        smokeTestMs: stageDurations.smokeTestMs || 0
      },
      errorMessage,
      timestamp
    };

    this.data.events.push(event);
    if (this.data.events.length > 500) {
      this.data.events = this.data.events.slice(-500);
    }

    this._evaluateAlertRules();
    this._saveData();
    return event;
  }

  /**
   * Record a rollback event
   */
  recordRollback({
    environment = 'staging',
    failedReleaseId,
    targetReleaseId,
    failureTimestamp = null,
    durationMs = 0,
    restoreTimeSeconds = null,
    reason = 'Smoke probe failure'
  }) {
    const timestamp = new Date().toISOString();
    const failTime = failureTimestamp ? new Date(failureTimestamp).getTime() : (Date.now() - durationMs);
    const calculatedRestore = Math.max(1, Math.round((Date.now() - failTime) / 1000));
    const effectiveRestoreSeconds = typeof restoreTimeSeconds === 'number' ? restoreTimeSeconds : calculatedRestore;

    const event = {
      id: `rb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'rollback',
      environment,
      failedReleaseId,
      targetReleaseId,
      restoreTimeSeconds: effectiveRestoreSeconds,
      durationMs,
      reason,
      timestamp
    };

    this.data.events.push(event);
    this._evaluateAlertRules();
    this._saveData();
    return event;
  }

  /**
   * Record smoke test probe results
   */
  recordSmokeTest({
    environment = 'staging',
    passed = true,
    probes = []
  }) {
    const record = {
      id: `smoke_${Date.now()}`,
      environment,
      passed,
      timestamp: new Date().toISOString(),
      probes: probes.map(p => ({
        name: p.name,
        passed: p.passed,
        durationMs: p.durationMs || 0,
        endpoint: p.endpoint || null
      }))
    };

    this.data.smokeProbesHistory.push(record);
    if (this.data.smokeProbesHistory.length > 200) {
      this.data.smokeProbesHistory = this.data.smokeProbesHistory.slice(-200);
    }

    this._evaluateAlertRules();
    this._saveData();
    return record;
  }

  /**
   * Compute standard DORA metrics for a given environment and window
   */
  calculateDoraMetrics(environment = 'production', windowDays = 30) {
    const cutoff = Date.now() - (windowDays * 24 * 60 * 60 * 1000);
    const envEvents = this.data.events.filter(e =>
      e.environment === environment && new Date(e.timestamp).getTime() >= cutoff
    );

    const deployments = envEvents.filter(e => e.type === 'deployment');
    const rollbacks = envEvents.filter(e => e.type === 'rollback');
    const successfulDeployments = deployments.filter(e => e.status === 'success');
    const failedDeployments = deployments.filter(e => e.status === 'failed' || e.status === 'rolled_back');

    // 1. Deployment Frequency (DF)
    const deploymentFrequencyDays = deployments.length > 0 ? (windowDays / deployments.length).toFixed(1) : 0;
    const deploymentsPerWeek = deployments.length > 0 ? ((deployments.length / windowDays) * 7).toFixed(1) : '0.0';

    // 2. Lead Time for Changes (LT) in minutes
    let totalLeadTimeSeconds = 0;
    let leadTimeCount = 0;
    for (const d of successfulDeployments) {
      if (d.commitTimestamp) {
        const commitTime = new Date(d.commitTimestamp).getTime();
        const deployTime = new Date(d.timestamp).getTime();
        if (deployTime >= commitTime) {
          totalLeadTimeSeconds += (deployTime - commitTime) / 1000;
          leadTimeCount++;
        }
      }
    }
    const avgLeadTimeMinutes = leadTimeCount > 0 ? Math.round(totalLeadTimeSeconds / leadTimeCount / 60) : 0;

    // 3. Change Failure Rate (CFR) percentage
    const totalRuns = deployments.length;
    const failureCount = failedDeployments.length + rollbacks.length;
    const changeFailureRate = totalRuns > 0 ? Number(((failureCount / totalRuns) * 100).toFixed(2)) : 0.0;

    // 4. Mean Time to Restore (MTTR) in seconds
    let totalRecoverySeconds = 0;
    let recoveryCount = 0;
    for (const r of rollbacks) {
      if (typeof r.restoreTimeSeconds === 'number') {
        totalRecoverySeconds += r.restoreTimeSeconds;
        recoveryCount++;
      }
    }
    const mttrSeconds = recoveryCount > 0 ? Math.round(totalRecoverySeconds / recoveryCount) : 0;

    // Determine DORA tier
    let tier = 'Elite';
    if (changeFailureRate > 15 || avgLeadTimeMinutes > 1440 || mttrSeconds > 3600) {
      tier = 'Medium';
    } else if (changeFailureRate > 5 || avgLeadTimeMinutes > 60 || mttrSeconds > 300) {
      tier = 'High';
    }

    return {
      environment,
      windowDays,
      tier,
      totalDeployments: deployments.length,
      successfulDeployments: successfulDeployments.length,
      failedDeployments: failedDeployments.length,
      totalRollbacks: rollbacks.length,
      metrics: {
        deploymentFrequency: {
          deploymentsPerWeek: Number(deploymentsPerWeek),
          deploymentsPerDay: Number((deployments.length / windowDays).toFixed(2)),
          rating: Number(deploymentsPerWeek) >= 7 ? 'On-Demand (Daily+)' : 'Multiple per week'
        },
        leadTimeForChanges: {
          averageMinutes: avgLeadTimeMinutes,
          averageHours: Number((avgLeadTimeMinutes / 60).toFixed(1)),
          rating: avgLeadTimeMinutes < 60 ? 'Under 1 hour (Elite)' : 'Under 1 day (High)'
        },
        changeFailureRate: {
          percentage: changeFailureRate,
          targetMaxPercentage: SLO_TARGETS.MAX_CHANGE_FAILURE_RATE_PCT,
          compliant: changeFailureRate <= SLO_TARGETS.MAX_CHANGE_FAILURE_RATE_PCT,
          rating: changeFailureRate <= 5 ? '0-5% (Elite)' : (changeFailureRate <= 15 ? '6-15% (High)' : '>15% (Needs Improvement)')
        },
        meanTimeToRestore: {
          averageSeconds: mttrSeconds,
          targetMaxSeconds: SLO_TARGETS.MAX_MTTR_SECONDS,
          compliant: mttrSeconds <= SLO_TARGETS.MAX_MTTR_SECONDS,
          rating: mttrSeconds < 300 ? 'Under 5 minutes (Auto-Rollback Elite)' : 'Under 1 hour (High)'
        }
      }
    };
  }

  /**
   * Internal alert rule evaluator
   */
  _evaluateAlertRules() {
    const alerts = [];
    const prodDora = this.calculateDoraMetrics('production', 7);
    const stagingDora = this.calculateDoraMetrics('staging', 7);

    // Rule 1: High Change Failure Rate
    if (prodDora.metrics.changeFailureRate.percentage > SLO_TARGETS.MAX_CHANGE_FAILURE_RATE_PCT) {
      alerts.push({
        id: 'ALERT_HIGH_CFR_PROD',
        level: 'CRITICAL',
        title: 'Production Change Failure Rate Exceeded Threshold',
        detail: `CFR is currently ${prodDora.metrics.changeFailureRate.percentage}%, exceeding SLO threshold of ${SLO_TARGETS.MAX_CHANGE_FAILURE_RATE_PCT}%.`,
        timestamp: new Date().toISOString()
      });
    }

    // Rule 2: High MTTR
    if (prodDora.metrics.meanTimeToRestore.averageSeconds > SLO_TARGETS.MAX_MTTR_SECONDS) {
      alerts.push({
        id: 'ALERT_HIGH_MTTR_PROD',
        level: 'WARNING',
        title: 'Production MTTR Exceeded 5 Minutes',
        detail: `MTTR is currently ${prodDora.metrics.meanTimeToRestore.averageSeconds}s, exceeding SLO threshold of ${SLO_TARGETS.MAX_MTTR_SECONDS}s.`,
        timestamp: new Date().toISOString()
      });
    }

    // Rule 3: Slow Smoke Probes
    const recentSmoke = this.data.smokeProbesHistory.slice(-5);
    for (const record of recentSmoke) {
      for (const p of record.probes) {
        if (p.durationMs > SLO_TARGETS.MAX_SMOKE_PROBE_LATENCY_MS) {
          alerts.push({
            id: `ALERT_SLOW_SMOKE_PROBE_${p.name.toUpperCase()}`,
            level: 'WARNING',
            title: `Smoke Probe Latency High: ${p.name}`,
            detail: `Probe ${p.name} on ${record.environment} took ${p.durationMs}ms (threshold: ${SLO_TARGETS.MAX_SMOKE_PROBE_LATENCY_MS}ms).`,
            timestamp: record.timestamp
          });
        }
      }
    }

    this.data.alerts = alerts;
  }

  /**
   * Get full telemetry summary including SLO status and recent history
   */
  getTelemetrySummary() {
    const stagingDora = this.calculateDoraMetrics('staging', 30);
    const prodDora = this.calculateDoraMetrics('production', 30);

    return {
      status: 'operational',
      sloTargets: SLO_TARGETS,
      dora: {
        staging: stagingDora,
        production: prodDora
      },
      activeAlerts: this.data.alerts || [],
      recentDeployments: this.data.events.slice(-10).reverse(),
      recentSmokeTests: this.data.smokeProbesHistory.slice(-5).reverse(),
      generatedAt: new Date().toISOString()
    };
  }

  /**
   * Export metrics in Prometheus / OpenMetrics plain-text format
   */
  getPrometheusFormat() {
    const summary = this.getTelemetrySummary();
    const pDora = summary.dora.production;
    const sDora = summary.dora.staging;

    const lines = [
      '# HELP healthvibe_cicd_deployment_total Total deployments by environment and status',
      '# TYPE healthvibe_cicd_deployment_total counter',
      `healthvibe_cicd_deployment_total{environment="production",status="success"} ${pDora.successfulDeployments}`,
      `healthvibe_cicd_deployment_total{environment="production",status="failed"} ${pDora.failedDeployments}`,
      `healthvibe_cicd_deployment_total{environment="staging",status="success"} ${sDora.successfulDeployments}`,
      `healthvibe_cicd_deployment_total{environment="staging",status="failed"} ${sDora.failedDeployments}`,
      '',
      '# HELP healthvibe_dora_change_failure_rate_percent Change Failure Rate percentage',
      '# TYPE healthvibe_dora_change_failure_rate_percent gauge',
      `healthvibe_dora_change_failure_rate_percent{environment="production"} ${pDora.metrics.changeFailureRate.percentage}`,
      `healthvibe_dora_change_failure_rate_percent{environment="staging"} ${sDora.metrics.changeFailureRate.percentage}`,
      '',
      '# HELP healthvibe_dora_lead_time_minutes Lead Time for Changes in minutes',
      '# TYPE healthvibe_dora_lead_time_minutes gauge',
      `healthvibe_dora_lead_time_minutes{environment="production"} ${pDora.metrics.leadTimeForChanges.averageMinutes}`,
      `healthvibe_dora_lead_time_minutes{environment="staging"} ${sDora.metrics.leadTimeForChanges.averageMinutes}`,
      '',
      '# HELP healthvibe_dora_mttr_seconds Mean Time to Restore in seconds',
      '# TYPE healthvibe_dora_mttr_seconds gauge',
      `healthvibe_dora_mttr_seconds{environment="production"} ${pDora.metrics.meanTimeToRestore.averageSeconds}`,
      `healthvibe_dora_mttr_seconds{environment="staging"} ${sDora.metrics.meanTimeToRestore.averageSeconds}`,
      '',
      '# HELP healthvibe_cicd_alerts_active Current active alerts count',
      '# TYPE healthvibe_cicd_alerts_active gauge',
      `healthvibe_cicd_alerts_active ${summary.activeAlerts.length}`,
      ''
    ];

    return lines.join('\n');
  }
}

const defaultTelemetryService = new CicdTelemetryService();

module.exports = {
  CicdTelemetryService,
  defaultTelemetryService,
  SLO_TARGETS
};
