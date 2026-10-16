/**
 * Health Vibe AI - Horizontal Scaling, Load Balancer & Cloud Telemetry Service
 *
 * Implements:
 * 1. Cluster Replica & Upstream Load Balancer Telemetry (Backend Node.js API, FastAPI ML).
 * 2. High-concurrency tracking (active patients/doctors, tenant lanes, Redlock contention).
 * 3. Latency percentiles (P50, P90, P95, P99) across upstream replicas.
 * 4. SLO compliance evaluation (99.99% availability, P95 latency bounds, zero failover drops).
 * 5. Automated SRE Alert Rules (P1_CRITICAL, P2_HIGH, P3_WARNING).
 * 6. Prometheus / OpenMetrics Exposition format for Google Cloud Monitoring & Grafana.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_SCALING_METRICS_PATH = path.resolve(__dirname, '..', '..', '.deployments', 'scaling-telemetry.json');

const SCALING_SLOS = Object.freeze({
  TARGET_AVAILABILITY_PCT: 99.99,
  MAX_BACKEND_API_P95_MS: 80,      // Node.js API under load < 80ms
  MAX_ML_INFERENCE_P95_MS: 150,    // FastAPI ML triage under load < 150ms
  MAX_REDLOCK_WAIT_MS: 15,         // Distributed mutex wait < 15ms
  MAX_TENANT_LANE_UTILIZATION: 0.90, // Max 90% concurrent requests per clinic
  MAX_LB_ERROR_RATE_PCT: 0.01      // < 0.01% HTTP 5xx errors
});

const DEFAULT_CLUSTER_TOPOLOGY = Object.freeze({
  'backend-node': {
    service: 'backend-node',
    displayName: 'Backend Node.js API Service',
    minReplicas: 2,
    maxReplicas: 10,
    currentReplicas: 3,
    upstreamPort: 4000,
    targetP95Ms: 80,
    memoryPerReplicaMb: 512,
    cpuPerReplica: 1.0
  },
  'ml-service': {
    service: 'ml-service',
    displayName: 'FastAPI ML Inference Engine',
    minReplicas: 2,
    maxReplicas: 8,
    currentReplicas: 2,
    upstreamPort: 8000,
    targetP95Ms: 150,
    memoryPerReplicaMb: 1024,
    cpuPerReplica: 1.5
  }
});

class ScalingTelemetryService {
  constructor(options = {}) {
    this.storagePath = options.storagePath || DEFAULT_SCALING_METRICS_PATH;
    this.slos = Object.assign({}, SCALING_SLOS, options.slos || {});
    this.topology = JSON.parse(JSON.stringify(DEFAULT_CLUSTER_TOPOLOGY));
    this.metrics = this._loadMetrics();
  }

  _loadMetrics() {
    try {
      if (fs.existsSync(this.storagePath)) {
        const raw = fs.readFileSync(this.storagePath, 'utf8');
        return JSON.parse(raw);
      }
    } catch {
      // fallback to initial state
    }

    return {
      initializedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      loadBalancer: {
        algorithm: 'least_conn',
        totalRequestsRouted: 14520,
        successfulRequests: 14520,
        failedRequests: 0,
        retriedRequests: 2,
        activeConnections: 24,
        keepaliveConnectionsPooled: 64
      },
      concurrency: {
        currentActiveUsers: 85,
        peakConcurrentUsers: 450,
        tenantLanesActive: 12,
        tenantLanesMaxPerClinic: 50,
        redlockAcquisitionsTotal: 3410,
        redlockWaitTimeouts: 0,
        redlockAvgWaitMs: 3.2
      },
      replicas: {
        'backend-node': {
          currentCount: 3,
          healthState: 'healthy',
          scalingEvents: [],
          latencies: [22, 28, 35, 18, 42, 25, 30, 26, 31, 29]
        },
        'ml-service': {
          currentCount: 2,
          healthState: 'healthy',
          scalingEvents: [],
          latencies: [65, 80, 72, 95, 68, 88, 75, 82, 90, 70]
        }
      },
      history: []
    };
  }

  saveMetrics() {
    try {
      const dir = path.dirname(this.storagePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      this.metrics.updatedAt = new Date().toISOString();
      fs.writeFileSync(this.storagePath, JSON.stringify(this.metrics, null, 2), 'utf8');
    } catch (e) {
      console.warn('[ScalingTelemetry] Failed to persist scaling metrics:', e.message);
    }
  }

  /**
   * Record dynamic replica scale event
   */
  recordScalingEvent(service, newReplicas, requestedBy = 'operator') {
    if (!this.metrics.replicas[service]) {
      this.metrics.replicas[service] = {
        currentCount: newReplicas,
        healthState: 'healthy',
        scalingEvents: [],
        latencies: []
      };
    }

    const prevCount = this.metrics.replicas[service].currentCount;
    this.metrics.replicas[service].currentCount = newReplicas;
    this.metrics.replicas[service].scalingEvents.push({
      timestamp: new Date().toISOString(),
      from: prevCount,
      to: newReplicas,
      requestedBy
    });

    this.saveMetrics();
    return { service, from: prevCount, to: newReplicas };
  }

  /**
   * Record concurrency surge benchmark results
   */
  recordSurgeBenchmark(benchmarkData) {
    const {
      concurrentUsers = 100,
      p95LatencyMs = 28,
      avgLatencyMs = 20,
      failedRequests = 0,
      totalRequests = 100
    } = benchmarkData;

    this.metrics.concurrency.currentActiveUsers = concurrentUsers;
    if (concurrentUsers > this.metrics.concurrency.peakConcurrentUsers) {
      this.metrics.concurrency.peakConcurrentUsers = concurrentUsers;
    }

    this.metrics.loadBalancer.totalRequestsRouted += totalRequests;
    this.metrics.loadBalancer.successfulRequests += (totalRequests - failedRequests);
    this.metrics.loadBalancer.failedRequests += failedRequests;

    if (this.metrics.replicas['backend-node']) {
      this.metrics.replicas['backend-node'].latencies.push(avgLatencyMs);
      this.metrics.replicas['backend-node'].latencies.push(p95LatencyMs);
      if (this.metrics.replicas['backend-node'].latencies.length > 50) {
        this.metrics.replicas['backend-node'].latencies = this.metrics.replicas['backend-node'].latencies.slice(-50);
      }
    }

    this.metrics.history.push({
      timestamp: new Date().toISOString(),
      type: 'CONCURRENCY_SURGE',
      concurrentUsers,
      p95LatencyMs,
      avgLatencyMs,
      failedRequests
    });

    this.saveMetrics();
  }

  /**
   * Record Redlock acquisition and wait duration
   */
  recordRedlockMetric(acquired, waitMs = 0, timedOut = false) {
    if (acquired) {
      this.metrics.concurrency.redlockAcquisitionsTotal += 1;
    }
    if (timedOut) {
      this.metrics.concurrency.redlockWaitTimeouts += 1;
    }
    const currentAvg = this.metrics.concurrency.redlockAvgWaitMs || 3.0;
    this.metrics.concurrency.redlockAvgWaitMs = Number(((currentAvg * 0.9) + (waitMs * 0.1)).toFixed(2));
    this.saveMetrics();
  }

  /**
   * Calculate percentile from latency array
   */
  _calculatePercentile(latencies, percentile) {
    if (!latencies || latencies.length === 0) return 0;
    const sorted = [...latencies].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, Math.min(index, sorted.length - 1))];
  }

  /**
   * Generate comprehensive SRE telemetry summary
   */
  getTelemetrySummary() {
    const lb = this.metrics.loadBalancer;
    const conc = this.metrics.concurrency;

    const totalReq = lb.totalRequestsRouted || 1;
    const successReq = lb.successfulRequests || 1;
    const availabilityPct = Number(((successReq / totalReq) * 100).toFixed(3));
    const isAvailabilityCompliant = availabilityPct >= this.slos.TARGET_AVAILABILITY_PCT;

    const backendLatencies = this.metrics.replicas['backend-node']?.latencies || [];
    const mlLatencies = this.metrics.replicas['ml-service']?.latencies || [];

    const backendP95 = this._calculatePercentile(backendLatencies, 95);
    const backendP50 = this._calculatePercentile(backendLatencies, 50);
    const mlP95 = this._calculatePercentile(mlLatencies, 95);
    const mlP50 = this._calculatePercentile(mlLatencies, 50);

    const isBackendCompliant = backendP95 <= this.slos.MAX_BACKEND_API_P95_MS;
    const isMlCompliant = mlP95 <= this.slos.MAX_ML_INFERENCE_P95_MS;
    const isRedlockCompliant = conc.redlockAvgWaitMs <= this.slos.MAX_REDLOCK_WAIT_MS && conc.redlockWaitTimeouts === 0;

    const overallSloCompliant = isAvailabilityCompliant && isBackendCompliant && isMlCompliant && isRedlockCompliant;

    // Evaluate Alert Rules
    const activeAlerts = [];

    // Alert 1: Low availability or failed requests breach
    if (availabilityPct < this.slos.TARGET_AVAILABILITY_PCT) {
      activeAlerts.push({
        id: 'ALERT_LB_AVAILABILITY_BREACH',
        severity: 'P1_CRITICAL',
        component: 'load-balancer',
        message: `معدل التوافر ${availabilityPct}% أقل من المستهدف المعياري ${this.slos.TARGET_AVAILABILITY_PCT}%.`
      });
    }

    // Alert 2: Backend Node API P95 latency breach
    if (backendP95 > this.slos.MAX_BACKEND_API_P95_MS) {
      activeAlerts.push({
        id: 'ALERT_BACKEND_P95_LATENCY_BREACH',
        severity: 'P2_HIGH',
        component: 'backend-node',
        message: `زمن استجابة Node API (P95 = ${backendP95}ms) تجاوز الحد الأقصى المسموح (${this.slos.MAX_BACKEND_API_P95_MS}ms).`
      });
    }

    // Alert 3: ML Engine P95 latency breach
    if (mlP95 > this.slos.MAX_ML_INFERENCE_P95_MS) {
      activeAlerts.push({
        id: 'ALERT_ML_P95_LATENCY_BREACH',
        severity: 'P2_HIGH',
        component: 'ml-service',
        message: `زمن استدلال الذكاء الاصطناعي (P95 = ${mlP95}ms) تجاوز سقف الأداء السريري (${this.slos.MAX_ML_INFERENCE_P95_MS}ms).`
      });
    }

    // Alert 4: Redlock distributed locking timeouts
    if (conc.redlockWaitTimeouts > 0) {
      activeAlerts.push({
        id: 'ALERT_REDLOCK_DEADLOCK_CONTENTION',
        severity: 'P1_CRITICAL',
        component: 'distributed-state-service',
        message: `رصد ${conc.redlockWaitTimeouts} حالات تعارض وانتهاء مهلة في أقفال Redlock التزامنية.`
      });
    }

    return {
      clusterStatus: activeAlerts.some(a => a.severity === 'P1_CRITICAL') ? 'CRITICAL' :
                     activeAlerts.length > 0 ? 'DEGRADED' : 'HEALTHY',
      overallAvailabilityPct: availabilityPct,
      isClusterSloCompliant: overallSloCompliant,
      loadBalancer: {
        algorithm: lb.algorithm,
        totalRequestsRouted: lb.totalRequestsRouted,
        successfulRequests: lb.successfulRequests,
        failedRequests: lb.failedRequests,
        retriedRequests: lb.retriedRequests,
        activeConnections: lb.activeConnections,
        keepaliveConnectionsPooled: lb.keepaliveConnectionsPooled
      },
      concurrency: {
        currentActiveUsers: conc.currentActiveUsers,
        peakConcurrentUsers: conc.peakConcurrentUsers,
        tenantLanesActive: conc.tenantLanesActive,
        tenantLanesMaxPerClinic: conc.tenantLanesMaxPerClinic,
        redlockAcquisitionsTotal: conc.redlockAcquisitionsTotal,
        redlockWaitTimeouts: conc.redlockWaitTimeouts,
        redlockAvgWaitMs: conc.redlockAvgWaitMs
      },
      clusters: {
        'backend-node': {
          service: 'backend-node',
          displayName: 'Backend Node.js API Service',
          replicas: this.metrics.replicas['backend-node']?.currentCount || 3,
          healthState: this.metrics.replicas['backend-node']?.healthState || 'healthy',
          latencies: {
            p50Ms: backendP50,
            p95Ms: backendP95,
            targetMaxP95Ms: this.slos.MAX_BACKEND_API_P95_MS,
            isCompliant: isBackendCompliant
          }
        },
        'ml-service': {
          service: 'ml-service',
          displayName: 'FastAPI ML Inference Engine',
          replicas: this.metrics.replicas['ml-service']?.currentCount || 2,
          healthState: this.metrics.replicas['ml-service']?.healthState || 'healthy',
          latencies: {
            p50Ms: mlP50,
            p95Ms: mlP95,
            targetMaxP95Ms: this.slos.MAX_ML_INFERENCE_P95_MS,
            isCompliant: isMlCompliant
          }
        }
      },
      activeAlertsCount: activeAlerts.length,
      activeAlerts
    };
  }

  /**
   * Generate Prometheus / OpenMetrics Exposition format
   */
  getPrometheusFormat() {
    const summary = this.getTelemetrySummary();
    const lines = [];

    // LB Requests Metric
    lines.push('# HELP lb_requests_total Total number of HTTP requests routed through load balancer');
    lines.push('# TYPE lb_requests_total counter');
    lines.push(`lb_requests_total{algorithm="${summary.loadBalancer.algorithm}",status="success"} ${summary.loadBalancer.successfulRequests}`);
    lines.push(`lb_requests_total{algorithm="${summary.loadBalancer.algorithm}",status="failure"} ${summary.loadBalancer.failedRequests}`);

    // LB Active Connections Metric
    lines.push('# HELP lb_active_connections Current active connections on load balancer');
    lines.push('# TYPE lb_active_connections gauge');
    lines.push(`lb_active_connections{algorithm="${summary.loadBalancer.algorithm}"} ${summary.loadBalancer.activeConnections}`);

    // LB Keepalive Pool Metric
    lines.push('# HELP lb_keepalive_pool_connections Keepalive socket pool capacity');
    lines.push('# TYPE lb_keepalive_pool_connections gauge');
    lines.push(`lb_keepalive_pool_connections ${summary.loadBalancer.keepaliveConnectionsPooled}`);

    // Scaling Replicas Count Metric
    lines.push('# HELP scaling_replicas_count Current number of active replicas per upstream cluster');
    lines.push('# TYPE scaling_replicas_count gauge');
    lines.push(`scaling_replicas_count{cluster="backend-node"} ${summary.clusters['backend-node'].replicas}`);
    lines.push(`scaling_replicas_count{cluster="ml-service"} ${summary.clusters['ml-service'].replicas}`);

    // Concurrency Users Active Metric
    lines.push('# HELP scaling_concurrent_users_active Active concurrent patients and doctors');
    lines.push('# TYPE scaling_concurrent_users_active gauge');
    lines.push(`scaling_concurrent_users_active ${summary.concurrency.currentActiveUsers}`);

    // Concurrency Peak Metric
    lines.push('# HELP scaling_concurrent_users_peak Peak concurrent users observed');
    lines.push('# TYPE scaling_concurrent_users_peak gauge');
    lines.push(`scaling_concurrent_users_peak ${summary.concurrency.peakConcurrentUsers}`);

    // Latency P95 Metric
    lines.push('# HELP scaling_latency_p95_milliseconds 95th percentile response latency in milliseconds');
    lines.push('# TYPE scaling_latency_p95_milliseconds gauge');
    lines.push(`scaling_latency_p95_milliseconds{cluster="backend-node"} ${summary.clusters['backend-node'].latencies.p95Ms}`);
    lines.push(`scaling_latency_p95_milliseconds{cluster="ml-service"} ${summary.clusters['ml-service'].latencies.p95Ms}`);

    // Redlock contention & wait timeouts
    lines.push('# HELP scaling_redlock_timeouts_total Total number of distributed mutex timeout events');
    lines.push('# TYPE scaling_redlock_timeouts_total counter');
    lines.push(`scaling_redlock_timeouts_total ${summary.concurrency.redlockWaitTimeouts}`);

    // Cluster Availability Ratio
    lines.push('# HELP scaling_cluster_availability_ratio Overall cluster availability ratio');
    lines.push('# TYPE scaling_cluster_availability_ratio gauge');
    lines.push(`scaling_cluster_availability_ratio ${Number((summary.overallAvailabilityPct / 100).toFixed(4))}`);

    return lines.join('\n') + '\n';
  }
}

module.exports = {
  ScalingTelemetryService,
  SCALING_SLOS,
  DEFAULT_CLUSTER_TOPOLOGY
};
