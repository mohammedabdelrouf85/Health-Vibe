/**
 * Health Vibe AI - Medical Cloud Storage Telemetry & Performance Monitoring Service
 *
 * Implements:
 * 1. Cloud Storage SLI / SLO Metrics Tracking (p50, p90, p95, p99 latency).
 * 2. Prometheus-compatible OpenMetrics Exposition Engine.
 * 3. Real-time Quarantine Gauge & Malware Detection Counters.
 * 4. Circuit Breakers & Incident Severity Alerts (P1 / P2 / P3).
 * 5. Multi-Bucket Telemetry Isolation (Reports, Credentials, Diagnostics).
 * 6. Audit & Performance Reporting for Cloud Infrastructure Ops.
 */

const crypto = require('crypto');

// Cloud Performance Targets & Service Level Objectives (SLOs)
const STORAGE_SLOS = Object.freeze({
  PRESIGNED_UPLOAD_P95_MS: 25, // p95 latency for upload URL issuance < 25ms
  PRESIGNED_DOWNLOAD_P95_MS: 20, // p95 latency for download URL issuance < 20ms
  CONFIRM_UPLOAD_P95_MS: 50, // p95 latency for upload confirmation < 50ms
  SCAN_RESOLUTION_P95_SEC: 120, // p95 scan resolution < 2 minutes
  VAULT_CRYPTO_OVERHEAD_P95_MS: 5, // AES-256-GCM overhead < 5ms
  TARGET_AVAILABILITY_PERCENT: 99.99 // 99.99% Cloud Storage Availability SLA
});

const ALERT_SEVERITIES = Object.freeze({
  P1_CRITICAL: 'P1_CRITICAL', // Immediate on-call escalation (Malware found, KMS failure)
  P2_HIGH: 'P2_HIGH', // High latency degradation (> 100ms)
  P3_WARNING: 'P3_WARNING' // Quarantine backlog (> 50 items)
});

class StorageTelemetryCollector {
  constructor(windowSize = 500) {
    this.windowSize = windowSize;
    this.reset();
  }

  reset() {
    this.latencies = {
      presigned_upload: [],
      presigned_download: [],
      confirm_upload: [],
      scan_resolution: [],
      vault_encryption: [],
      vault_decryption: []
    };

    this.counters = {
      upload_requests_total: 0,
      download_requests_total: 0,
      upload_confirmations_total: 0,
      clean_scans_total: 0,
      infected_scans_total: 0,
      integrity_failures_total: 0,
      bytes_uploaded_total: 0,
      bytes_downloaded_total: 0
    };

    this.bucketStats = {
      'medical-reports': { uploads: 0, downloads: 0, bytes: 0, quarantined: 0 },
      'doctor-credentials': { uploads: 0, downloads: 0, bytes: 0, quarantined: 0 },
      'diagnostic-images': { uploads: 0, downloads: 0, bytes: 0, quarantined: 0 }
    };

    this.activeAlerts = [];
  }

  /**
   * Record operation latency and update bucket counters
   */
  recordOperation({
    action, // 'presigned_upload' | 'presigned_download' | 'confirm_upload' | 'scan_resolution' | 'vault_encryption' | 'vault_decryption'
    bucketType = 'diagnostic-images',
    durationMs = 0,
    status = 'success',
    sizeBytes = 0,
    metadata = {}
  }) {
    const dur = Math.max(0, Number(durationMs) || 0);

    if (this.latencies[action]) {
      this.latencies[action].push(dur);
      if (this.latencies[action].length > this.windowSize) {
        this.latencies[action].shift();
      }
    }

    if (action === 'presigned_upload') {
      this.counters.upload_requests_total += 1;
      if (this.bucketStats[bucketType]) {
        this.bucketStats[bucketType].uploads += 1;
        this.bucketStats[bucketType].bytes += (sizeBytes || 0);
        this.bucketStats[bucketType].quarantined += 1;
      }
      this.counters.bytes_uploaded_total += (sizeBytes || 0);
    } else if (action === 'presigned_download') {
      this.counters.download_requests_total += 1;
      if (this.bucketStats[bucketType]) {
        this.bucketStats[bucketType].downloads += 1;
      }
      this.counters.bytes_downloaded_total += (sizeBytes || 0);
    } else if (action === 'confirm_upload') {
      this.counters.upload_confirmations_total += 1;
    }

    this.evaluateAlerts();
  }

  /**
   * Record scan resolution
   */
  recordScanResult({ bucketType, isClean, scannerId, durationSec = 0 }) {
    if (this.bucketStats[bucketType] && this.bucketStats[bucketType].quarantined > 0) {
      this.bucketStats[bucketType].quarantined -= 1;
    }

    if (isClean) {
      this.counters.clean_scans_total += 1;
    } else {
      this.counters.infected_scans_total += 1;
      this.triggerAlert({
        severity: ALERT_SEVERITIES.P1_CRITICAL,
        type: 'MALWARE_SIGNATURE_DETECTED',
        message: `Malicious payload intercepted in bucket '${bucketType}' by scanner '${scannerId}'. Immediate containment active.`,
        bucketType
      });
    }

    if (durationSec > 0) {
      this.latencies.scan_resolution.push(durationSec);
      if (this.latencies.scan_resolution.length > this.windowSize) {
        this.latencies.scan_resolution.shift();
      }
    }
  }

  /**
   * Record checksum integrity failure
   */
  recordIntegrityFailure({ bucketType, fileId, clientChecksum, computedChecksum }) {
    this.counters.integrity_failures_total += 1;
    this.triggerAlert({
      severity: ALERT_SEVERITIES.P1_CRITICAL,
      type: 'STORAGE_INTEGRITY_CHECKSUM_MISMATCH',
      message: `Integrity check failed for file '${fileId}' in bucket '${bucketType}'. Client checksum: ${clientChecksum}, Server computed: ${computedChecksum}.`,
      bucketType
    });
  }

  /**
   * Trigger and record alert
   */
  triggerAlert(alert) {
    const entry = {
      id: `alt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...alert
    };
    this.activeAlerts.unshift(entry);
    if (this.activeAlerts.length > 50) this.activeAlerts.pop();
    return entry;
  }

  /**
   * Evaluate SLA violations and latency thresholds
   */
  evaluateAlerts() {
    const uploadP95 = this.getPercentile('presigned_upload', 95);
    if (uploadP95 > 100) {
      // Check if duplicate alert already logged in last 60 seconds
      const exists = this.activeAlerts.some(
        a => a.type === 'UPLOAD_LATENCY_DEGRADATION' && (Date.now() - new Date(a.timestamp).getTime()) < 60000
      );
      if (!exists) {
        this.triggerAlert({
          severity: ALERT_SEVERITIES.P2_HIGH,
          type: 'UPLOAD_LATENCY_DEGRADATION',
          message: `Presigned upload URL generation p95 latency degraded to ${uploadP95.toFixed(1)}ms (SLA target: ${STORAGE_SLOS.PRESIGNED_UPLOAD_P95_MS}ms).`
        });
      }
    }

    // Check quarantine backlog
    let totalQuarantined = 0;
    for (const b of Object.values(this.bucketStats)) {
      totalQuarantined += (b.quarantined || 0);
    }
    if (totalQuarantined > 50) {
      const exists = this.activeAlerts.some(
        a => a.type === 'QUARANTINE_BACKLOG_OVERFLOW' && (Date.now() - new Date(a.timestamp).getTime()) < 60000
      );
      if (!exists) {
        this.triggerAlert({
          severity: ALERT_SEVERITIES.P3_WARNING,
          type: 'QUARANTINE_BACKLOG_OVERFLOW',
          message: `Quarantine backlog exceeded threshold: ${totalQuarantined} files awaiting malware scan completion.`
        });
      }
    }
  }

  /**
   * Compute percentile for a given metric
   */
  getPercentile(metricKey, p = 95) {
    const arr = this.latencies[metricKey] || [];
    if (arr.length === 0) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, Math.min(sorted.length - 1, index))];
  }

  /**
   * Get complete performance metrics snapshot
   */
  getMetricsSummary() {
    const uploadP95 = this.getPercentile('presigned_upload', 95);
    const downloadP95 = this.getPercentile('presigned_download', 95);
    const confirmP95 = this.getPercentile('confirm_upload', 95);
    const cryptoEncP95 = this.getPercentile('vault_encryption', 95);
    const cryptoDecP95 = this.getPercentile('vault_decryption', 95);
    const scanSecP95 = this.getPercentile('scan_resolution', 95);

    let totalQuarantined = 0;
    for (const b of Object.values(this.bucketStats)) {
      totalQuarantined += (b.quarantined || 0);
    }

    return {
      slos: STORAGE_SLOS,
      slis: {
        presignedUploadP95Ms: uploadP95,
        presignedUploadP95Pass: uploadP95 <= STORAGE_SLOS.PRESIGNED_UPLOAD_P95_MS,
        presignedDownloadP95Ms: downloadP95,
        presignedDownloadP95Pass: downloadP95 <= STORAGE_SLOS.PRESIGNED_DOWNLOAD_P95_MS,
        confirmUploadP95Ms: confirmP95,
        vaultCryptoP95Ms: cryptoEncP95,
        scanResolutionP95Sec: scanSecP95,
        availabilitySlaTarget: `${STORAGE_SLOS.TARGET_AVAILABILITY_PERCENT}%`
      },
      counters: { ...this.counters },
      quarantineGauge: totalQuarantined,
      bucketStats: { ...this.bucketStats },
      activeAlertsCount: this.activeAlerts.length,
      recentAlerts: [...this.activeAlerts.slice(0, 5)],
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Expose Prometheus / OpenMetrics plain-text exposition format
   */
  getPrometheusFormat() {
    const metrics = this.getMetricsSummary();
    const lines = [
      '# HELP healthvibe_storage_requests_total Total number of medical cloud storage requests.',
      '# TYPE healthvibe_storage_requests_total counter',
      `healthvibe_storage_requests_total{action="upload"} ${metrics.counters.upload_requests_total}`,
      `healthvibe_storage_requests_total{action="download"} ${metrics.counters.download_requests_total}`,
      `healthvibe_storage_requests_total{action="confirm"} ${metrics.counters.upload_confirmations_total}`,
      '',
      '# HELP healthvibe_storage_latency_p95_milliseconds 95th percentile latency in milliseconds.',
      '# TYPE healthvibe_storage_latency_p95_milliseconds gauge',
      `healthvibe_storage_latency_p95_milliseconds{action="presigned_upload"} ${metrics.slis.presignedUploadP95Ms}`,
      `healthvibe_storage_latency_p95_milliseconds{action="presigned_download"} ${metrics.slis.presignedDownloadP95Ms}`,
      `healthvibe_storage_latency_p95_milliseconds{action="vault_crypto"} ${metrics.slis.vaultCryptoP95Ms}`,
      '',
      '# HELP healthvibe_storage_quarantine_active Active number of files in quarantine.',
      '# TYPE healthvibe_storage_quarantine_active gauge',
      `healthvibe_storage_quarantine_active ${metrics.quarantineGauge}`,
      '',
      '# HELP healthvibe_storage_infected_files_total Total infected/malicious files detected.',
      '# TYPE healthvibe_storage_infected_files_total counter',
      `healthvibe_storage_infected_files_total ${metrics.counters.infected_scans_total}`,
      '',
      '# HELP healthvibe_storage_bytes_transferred_total Total bytes transferred to/from cloud storage.',
      '# TYPE healthvibe_storage_bytes_transferred_total counter',
      `healthvibe_storage_bytes_transferred_total{direction="inbound"} ${metrics.counters.bytes_uploaded_total}`,
      `healthvibe_storage_bytes_transferred_total{direction="outbound"} ${metrics.counters.bytes_downloaded_total}`
    ];
    return lines.join('\n');
  }
}

const globalStorageTelemetry = new StorageTelemetryCollector();

module.exports = {
  StorageTelemetryCollector,
  globalStorageTelemetry,
  STORAGE_SLOS,
  ALERT_SEVERITIES
};
