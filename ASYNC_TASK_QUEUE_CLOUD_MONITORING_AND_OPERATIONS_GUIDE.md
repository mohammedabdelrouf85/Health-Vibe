# Health Vibe AI — Async Task Queue Cloud Telemetry & Operations Guide
**Document Version:** 1.0.0  
**Target Environment:** Staging & Production (Google Cloud Run / Kubernetes GKE)  
**Compliance Standards:** Egyptian Personal Data Protection Law (151/2020), HIPAA § 164.312  

---

## 1. Executive Summary & Telemetry Architecture

Health Vibe AI's **Async Task Queue** decouples computationally intensive workloads—such as clinical PDF generation, high-frequency transactional email alerts, and Egyptian NTRA-compliant SMS messages—from synchronous user request threads.

To guarantee carrier-grade reliability and strict regulatory compliance, the system features a **Telemetry & Performance Monitoring Service** ([`backend/queue/queue-telemetry-service.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/queue/queue-telemetry-service.js)) that tracks real-time performance indicators (SLIs/SLOs), worker utilization, queue depths, and cryptographic security events.

```
+---------------------------------------------------------------------------------------------------------+
|                                  Async Task Queue Telemetry Pipeline                                     |
|                                                                                                         |
|   +-------------------+       +-----------------------+       +------------------------------------+    |
|   | /api/tasks/enqueue | ----> | AsyncTaskQueue Engine | ----> | Handlers (PDF, Email, SMS)         |    |
|   +---------+---------+       +-----------+-----------+       +------------------+-----------------+    |
|             |                             |                                      |                      |
|             | (Enqueue Latency)           | (Workers & Depth)                    | (Duration & Status)  |
|             +--------------------> [ QueueTelemetryService ] <--------------------+                      |
|                                           |                                                             |
|                    +----------------------+----------------------+                                      |
|                    v                                             v                                      |
|       JSON Telemetry Endpoint                      OpenMetrics / Prometheus Exposer                     |
|        GET /api/tasks/telemetry                     GET /api/tasks/telemetry/prometheus                 |
|                    |                                             |                                      |
|                    v                                             v                                      |
|       SRE Alerts & Health Checks                   Google Cloud Monitoring & Grafana                    |
+---------------------------------------------------------------------------------------------------------+
```

---

## 2. Configuration & Environment Variables Reference

The following environment variables configure queue behavior, worker resource caps, cryptographic secrets, and telemetry intervals:

| Environment Variable | Type | Default | Description |
|---|---|---|---|
| `TASK_QUEUE_CONCURRENCY_PDF` | Integer | `2` | Maximum concurrent PDF rendering workers per pod (CPU-bound throttle). |
| `TASK_QUEUE_CONCURRENCY_EMAIL` | Integer | `5` | Maximum concurrent email dispatchers (I/O network bound). |
| `TASK_QUEUE_CONCURRENCY_SMS` | Integer | `5` | Maximum concurrent SMS dispatchers (I/O network bound). |
| `TASK_QUEUE_MAX_RETRIES` | Integer | `3` | Maximum retry attempts with exponential backoff before routing to DLQ. |
| `TASK_QUEUE_BASE_BACKOFF_MS` | Integer | `1000` | Initial retry backoff delay in milliseconds. |
| `TASK_QUEUE_BACKOFF_MULTIPLIER` | Float | `2.0` | Exponential factor applied to backoff delays with random jitter. |
| `TASK_QUEUE_IDEMPOTENCY_TTL_MS` | Integer | `86400000` | Deduplication window duration (24 hours). |
| `TASK_QUEUE_RATE_LIMIT_PER_MIN` | Integer | `100` | Sliding window rate-limiting ceiling per IP/Doctor. |
| `TASK_QUEUE_ENCRYPTION_SECRET` | String (Hex) | *Required* | 256-bit key for AES-256-GCM payload encryption at rest. |
| `TASK_QUEUE_SIGNING_SECRET` | String (Hex) | *Required* | 256-bit key for HMAC-SHA256 envelope signing. |
| `TASK_QUEUE_STORAGE_MODE` | String | `memory` | Job persistence driver (`memory` or `redis`). |
| `TASK_QUEUE_TELEMETRY_STORAGE_PATH` | Path | `.deployments/queue-telemetry.json` | Snapshot destination path. |

---

## 3. Service Level Objectives (SLOs) & Key Performance Indicators (SLIs)

| Indicator (SLI) | Target (SLO) | Description | Impact of Breach |
|---|---|---|---|
| **Non-Blocking Handoff Latency P95** | `≤ 5.0ms` | Time elapsed from `POST /api/tasks/enqueue` receipt to `202 Accepted` response. | Doctor UI experiences micro-stalls during consultations. |
| **Overall Job Success Rate** | `≥ 99.0%` | Percentage of enqueued tasks completing successfully across all task types. | Report delivery delays or missing patient notifications. |
| **Dead Letter Queue (DLQ) Ratio** | `≤ 0.1%` | Ratio of failed poisoned jobs stranded in the DLQ relative to total completed jobs. | Unhandled system exceptions or malformed records. |
| **Task Worker Saturation** | `≤ 85.0%` | Percentage of concurrent worker pool capacity actively occupied. | Queue lag increases, risking SLA violations. |
| **Maximum Queue Lag** | `≤ 30.0s` | Maximum time a job waits in queue before worker picks it up. | Delayed critical notifications. |
| **Cryptographic & Tenant Integrity** | `0 incidents` | Zero HMAC signature mismatches and zero cross-tenant leak violations. | Regulatory non-compliance (Law 151/2020 / HIPAA). |

---

## 4. Automated SRE Alerting Rules & Severity Tiers

The `QueueTelemetryService` automatically evaluates operational metrics and fires actionable alerts:

```
+---------------------------------------------------------------------------------------+
| SRE Alert Rules Matrix                                                                |
+--------------------+--------------+---------------------------------------------------+
| Alert ID           | Severity     | Trigger Condition                                 |
+--------------------+--------------+---------------------------------------------------+
| DLQ_SPIKE          | P1_CRITICAL  | ops.dlqCount > 0 or DLQ ratio > 0.1%              |
| TAMPER_DETECTED    | P1_CRITICAL  | ops.tamperDetections > 0 (HMAC signature mismatch)|
| CROSS_TENANT_BREACH| P1_CRITICAL  | ops.crossTenantViolations > 0                     |
| LATENCY_BREACH     | P2_HIGH      | handoffLatencies.p95Ms > 5.0ms                    |
| WORKER_SATURATION  | P2_HIGH      | workerUtilization >= 85.0%                        |
| RATE_LIMIT_FLOOD   | P3_WARNING   | ops.rateLimitBlocks > 10 rejections/min           |
+--------------------+--------------+---------------------------------------------------+
```

### Alert Response Procedures

1. **`ALERT_TASK_QUEUE_DLQ_SPIKE` (P1_CRITICAL):**
   - Access the DLQ via `GET /api/tasks/stats` or inspect `.deployments/queue-telemetry.json`.
   - Identify the affected `jobId`, error message, and original payload.
   - If caused by downstream transient outage (e.g. SMTP timeout), trigger replay via `POST /api/tasks/dlq/:jobId/retry`.
   - If caused by corrupted medical input, isolate the job and notify the attending clinician.

2. **`ALERT_TASK_QUEUE_TAMPER_DETECTED` (P1_CRITICAL):**
   - Immediate security incident: worker halted execution before processing untrusted payload.
   - Audit IP provenance and request headers from the audit trail (`AuditService`).
   - Rotate `TASK_QUEUE_SIGNING_SECRET` if internal key compromise is suspected.

3. **`ALERT_TASK_QUEUE_HANDOFF_LATENCY_BREACH` (P2_HIGH):**
   - Check API server event loop lag and CPU utilization.
   - Verify that no synchronous heavy computations are leaking into the `/api/tasks/enqueue` handler.

4. **`ALERT_TASK_QUEUE_WORKER_SATURATION` (P2_HIGH):**
   - Scale horizontal worker replicas on Kubernetes / Cloud Run.
   - Temporarily increase `TASK_QUEUE_CONCURRENCY_PDF` if node CPU headroom allows.

---

## 5. OpenMetrics / Prometheus Exposition Format

The endpoint `GET /api/tasks/telemetry/prometheus` exposes Prometheus-compliant metrics:

```prometheus
# HELP healthvibe_task_queue_jobs_total Total asynchronous jobs processed by status and task type.
# TYPE healthvibe_task_queue_jobs_total counter
healthvibe_task_queue_jobs_total{task_type="pdf_report",status="completed"} 3192
healthvibe_task_queue_jobs_total{task_type="pdf_report",status="failed"} 8
healthvibe_task_queue_jobs_total{task_type="email_notification",status="completed"} 4825
healthvibe_task_queue_jobs_total{task_type="email_notification",status="failed"} 25
healthvibe_task_queue_jobs_total{task_type="sms_notification",status="completed"} 4363
healthvibe_task_queue_jobs_total{task_type="sms_notification",status="failed"} 37

# HELP healthvibe_task_queue_enqueued_total Total asynchronous jobs submitted by priority.
# TYPE healthvibe_task_queue_enqueued_total counter
healthvibe_task_queue_enqueued_total{priority="CRITICAL"} 850
healthvibe_task_queue_enqueued_total{priority="HIGH"} 4200
healthvibe_task_queue_enqueued_total{priority="NORMAL"} 5400
healthvibe_task_queue_enqueued_total{priority="LOW"} 2000

# HELP healthvibe_task_queue_workers_active Current number of busy workers.
# TYPE healthvibe_task_queue_workers_active gauge
healthvibe_task_queue_workers_active{task_type="pdf_report"} 1
healthvibe_task_queue_workers_active{task_type="email_notification"} 2
healthvibe_task_queue_workers_active{task_type="sms_notification"} 1

# HELP healthvibe_task_queue_workers_limit Configured concurrency limit per task type.
# TYPE healthvibe_task_queue_workers_limit gauge
healthvibe_task_queue_workers_limit{task_type="pdf_report"} 2
healthvibe_task_queue_workers_limit{task_type="email_notification"} 5
healthvibe_task_queue_workers_limit{task_type="sms_notification"} 5

# HELP healthvibe_task_queue_handoff_latency_ms Enqueue handoff latency percentiles in milliseconds.
# TYPE healthvibe_task_queue_handoff_latency_ms gauge
healthvibe_task_queue_handoff_latency_ms{quantile="0.50"} 1.3
healthvibe_task_queue_handoff_latency_ms{quantile="0.95"} 2.4
healthvibe_task_queue_handoff_latency_ms{quantile="0.99"} 3.1

# HELP healthvibe_task_queue_dlq_total Total number of poisoned/dead jobs in DLQ.
# TYPE healthvibe_task_queue_dlq_total gauge
healthvibe_task_queue_dlq_total 0

# HELP healthvibe_task_queue_security_violations_total Total security and isolation breach attempts.
# TYPE healthvibe_task_queue_security_violations_total counter
healthvibe_task_queue_security_violations_total{type="tamper"} 0
healthvibe_task_queue_security_violations_total{type="cross_tenant"} 0
healthvibe_task_queue_security_violations_total{type="rate_limit"} 0

# HELP healthvibe_task_queue_slo_status SLO compliance status (1 = compliant, 0 = breach).
# TYPE healthvibe_task_queue_slo_status gauge
healthvibe_task_queue_slo_status 1
```

---

## 6. Grafana Dashboard & Cloud Monitoring Panels

### Panel 1: Enqueue Handoff Latency P95 (SLA Threshold: 5.0ms)
```promql
healthvibe_task_queue_handoff_latency_ms{quantile="0.95"}
```

### Panel 2: Task Worker Saturation Ratio
```promql
sum(healthvibe_task_queue_workers_active) by (task_type)
/
sum(healthvibe_task_queue_workers_limit) by (task_type) * 100
```

### Panel 3: Dead Letter Queue (DLQ) Incident Counter
```promql
healthvibe_task_queue_dlq_total
```

### Panel 4: Priority Queue Throughput (Jobs/sec)
```promql
rate(healthvibe_task_queue_enqueued_total[1m])
```

---

## 7. Operational Runbooks

### Runbook 1: Replaying a Dead Letter Queue (DLQ) Job
1. Issue an authenticated admin query to inspect the DLQ:
   ```bash
   curl -X GET "https://api.healthvibe.ai/api/tasks/stats" \
     -H "x-user-role: super_admin" \
     -H "x-clinic-id: cairo_chest_center"
   ```
2. Trigger replay for the specific `jobId`:
   ```bash
   curl -X POST "https://api.healthvibe.ai/api/tasks/dlq/job_sample_1234/retry" \
     -H "x-user-role: super_admin" \
     -H "x-clinic-id: cairo_chest_center"
   ```
3. Verify that the task status transitions from `dead_letter` back to `queued`.

### Runbook 2: Rotating Cryptographic Secrets
1. Generate new 256-bit cryptographically secure keys:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. Update the environment variables in Google Cloud Run / Secret Manager (`TASK_QUEUE_ENCRYPTION_SECRET`, `TASK_QUEUE_SIGNING_SECRET`).
3. Deploy new revision with rolling update to ensure zero in-flight task failures.

---

## 8. Compliance & Governance Verification

- **Egyptian Personal Data Protection Law (151/2020):** All payload data stored in task queues is protected via AES-256-GCM. Public queries (`GET /api/tasks/:jobId`) automatically strip Egyptian National IDs, phone numbers, and clinical diagnoses (Zero-PHI Redaction).
- **Multi-Tenant Clinic Boundary Isolation:** Doctors and administrators can only inspect and replay tasks belonging to their registered `clinicId`. Cross-tenant requests are intercepted and rejected with `403 Forbidden` (`CROSS_TENANT_VIOLATION`).
- **Audit Logging:** Every administrative action, task cancellation, and DLQ replay is logged with timestamp, caller identity, and clinic ID into [`backend/audit-service.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/audit-service.js).
