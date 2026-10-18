# Public Clinical Report Verification Environment & Cloud Telemetry Guide

> **Document ID:** `HV-DOC-VERIFY-ENV-005`  
> **Status:** Production Ready  
> **Target Module:** [`backend/report-verification-service.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/backend/report-verification-service.js)  
> **Monitoring Endpoints:** `GET /api/monitoring/report-verification`, `GET /metrics/report-verification`  
> **Regulatory Benchmarks:** Egyptian Law 151/2020 (Articles 3, 5, 12, 13), Egyptian Medical Practice Law 51/1981, HIPAA § 164.312(b), and Docus AI SRE Observability Guidelines  
> **Test Suite:** [`tests/report_verification_cloud_telemetry_and_monitoring.test.js`](file:///c:/Users/VICTUS/Downloads/Healthvibes/Health-Vibe/tests/report_verification_cloud_telemetry_and_monitoring.test.js)

---

## 1. Cloud Architecture Overview

The Public Clinical Report Verification Gateway is deployed across a distributed, multi-region container infrastructure (Google Cloud Run / Kubernetes / AWS Fargate). It handles public QR code scans from smartphones, pharmacies, and clinical partner integrations with high availability, low latency, and guaranteed cryptographic authenticity.

```mermaid
flowchart TD
    subgraph Client Traffic Channels
        PhoneScan["📱 Mobile Phone Camera Scan (Accept: text/html)"]
        PartnerApi["🏥 Hospital / Pharmacy System (Accept: application/json)"]
    end

    subgraph Edge & Ingress Tier
        WAF["Cloudflare WAF / Cloud Armor (Rate Limiting 20 req/min)"]
        Ingress["Express Gateway: /verify and /api/reports/verify"]
    end

    subgraph Verification Core
        ContentNegotiation{"Accept: text/html?"}
        Redirect["302 Redirect to Web Viewer (?screen=verify)"]
        Engine["ReportVerificationService (HMAC-SHA256 & Timing-Safe)"]
        Telemetry["Telemetry Engine: Counters, Latency & Prometheus"]
    end

    subgraph SRE & Observability
        PromScraper["Prometheus / Grafana / Datadog Agent"]
        HealthEndpoint["GET /api/monitoring/report-verification"]
        MetricsEndpoint["GET /metrics/report-verification"]
        SOCAlerts["🚨 SOC Alert Webhook: High-Volume Tamper Bursts"]
    end

    PhoneScan --> WAF
    PartnerApi --> WAF
    WAF --> Ingress
    Ingress --> ContentNegotiation
    ContentNegotiation -- Yes --> Redirect
    ContentNegotiation -- No --> Engine
    Redirect --> Telemetry
    Engine --> Telemetry

    Telemetry --> HealthEndpoint
    Telemetry --> MetricsEndpoint
    PromScraper --> MetricsEndpoint
    Telemetry -. High Tamper Rate .-> SOCAlerts
```

---

## 2. Environment Variables Reference Guide

The following configuration parameters govern the verification engine, cryptographic signing, traffic boundaries, and telemetry:

| Variable Name | Type | Default Value | Sensitivity | Required | Description |
|:---|:---|:---|:---|:---|:---|
| `REPORT_VERIFICATION_SECRET` | String | `healthvibe_report_verification_hmac_secret_2026` | 🔴 High (KMS) | Yes | Master HMAC-SHA256 signing secret used to derive per-clinic isolated keys. |
| `REPORT_VERIFICATION_ACTIVE_KEY_VERSION` | String | `v1` | 🟡 Low | Yes | Current active key version identifier used for newly generated signatures. |
| `PUBLIC_APP_URL` | String (URL) | `https://healthvibe.ai` | 🟢 Public | Yes | Base URL used to construct QR code deep-links for scanned medical reports. |
| `REPORT_VERIFICATION_RATE_LIMIT_ANONYMOUS` | Integer | `20` | 🟢 Public | No | Maximum requests per minute per IP address on the public `/verify` endpoints. |
| `REPORT_VERIFICATION_DUMMY_DELAY_MS` | Integer | `5` | 🟡 Low | No | Dummy execution delay for absent records to equalize response timing. |
| `REPORT_VERIFICATION_TELEMETRY_ENABLED` | Boolean | `true` | 🟢 Public | Yes | Enables real-time SRE metrics tracking, Prometheus exposition, and health checks. |
| `REPORT_VERIFICATION_SLO_LATENCY_MS` | Integer | `200` | 🟢 Public | No | SRE latency SLO threshold in milliseconds (target: P99 < 200ms). |
| `REPORT_VERIFICATION_TAMPER_ALERT_WEBHOOK_URL` | String (URL) | `https://hooks.healthvibe.ai/services/security-tamper-alerts` | 🔴 High | No | Webhook URL notified when abnormal tamper or brute-force signature bursts occur. |

---

## 3. Telemetry Metrics & Prometheus Exposition

The service natively exports Prometheus / OpenMetrics compliant telemetry at `GET /metrics/report-verification`:

### 3.1. Metric Definitions

| Metric Name | Type | Labels | Description | Alert Threshold |
|:---|:---|:---|:---|:---|
| `healthvibe_report_verifications_total` | Counter | `status` (`valid`, `tampered`, `superseded`, `withdrawn`, `not_found`) | Total count of report verification queries broken down by resolution status. | Tamper rate > 5% of queries |
| `healthvibe_report_tamper_detections_total` | Counter | None | Total count of detected forged, altered, or cryptographically invalid report scans. | > 10 events / 5 min |
| `healthvibe_report_verification_traffic_channel_total` | Counter | `channel` (`camera_scan_redirect`, `direct_api_query`) | Traffic breakdown between smartphone QR scans vs automated API partner queries. | Baseline divergence |
| `healthvibe_report_verification_latency_ms` | Gauge | None | Rolling average verification execution latency in milliseconds. | > 200 ms |
| `healthvibe_report_verification_errors_total` | Counter | None | Total count of unhandled internal server errors during verification processing. | > 1% error rate |

### 3.2. Prometheus Exposition Sample

```promql
# HELP healthvibe_report_verifications_total Total count of public report verification queries
# TYPE healthvibe_report_verifications_total counter
healthvibe_report_verifications_total{status="valid"} 1420
healthvibe_report_verifications_total{status="tampered"} 3
healthvibe_report_verifications_total{status="superseded"} 18
healthvibe_report_verifications_total{status="withdrawn"} 7
healthvibe_report_verifications_total{status="not_found"} 45

# HELP healthvibe_report_tamper_detections_total Security alerts: Detected forged or modified report verification attempts
# TYPE healthvibe_report_tamper_detections_total counter
healthvibe_report_tamper_detections_total 3

# HELP healthvibe_report_verification_traffic_channel_total Traffic channel breakdown (html camera scan vs api)
# TYPE healthvibe_report_verification_traffic_channel_total counter
healthvibe_report_verification_traffic_channel_total{channel="camera_scan_redirect"} 1120
healthvibe_report_verification_traffic_channel_total{channel="direct_api_query"} 373

# HELP healthvibe_report_verification_latency_ms Average verification query execution latency in milliseconds
# TYPE healthvibe_report_verification_latency_ms gauge
healthvibe_report_verification_latency_ms 3.42

# HELP healthvibe_report_verification_errors_total Total unhandled exceptions or internal errors during verification
# TYPE healthvibe_report_verification_errors_total counter
healthvibe_report_verification_errors_total 0
```

---

## 4. JSON SRE Monitoring Endpoint (`/api/monitoring/report-verification`)

Automated cloud monitors, synthetic uptime checkers, and internal status pages query this endpoint to inspect service health and SLO conformity:

### Sample JSON Response:
```json
{
  "service": "healthvibe-report-verification",
  "status": "operational",
  "uptimeSeconds": 86400,
  "activeKeyVersion": "v1",
  "registeredReportsCount": 2540,
  "totalRequests": 1493,
  "metrics": {
    "totalVerifications": 1493,
    "validVerifications": 1420,
    "tamperedDetections": 3,
    "supersededDetections": 18,
    "withdrawnDetections": 7,
    "notFoundDetections": 45,
    "cameraScanRedirects": 1120,
    "directApiQueries": 373,
    "errorsTotal": 0,
    "averageLatencyMs": 3.42,
    "tamperRatePercent": 0.20,
    "validityRatePercent": 95.11
  },
  "clinicsBreakdown": {
    "clinic-nile-chest": 680,
    "clinic-cairo-respiratory": 540,
    "clinic-aswan-pulmonary": 273
  },
  "lastTamperedEvent": {
    "timestamp": "2026-10-18T19:42:10.512Z",
    "reportRef": "HV-REP-FORGED-01",
    "clinicId": "clinic-nile-chest",
    "providedHash": "bad_hash_99999"
  },
  "sreHealth": {
    "status": "HEALTHY",
    "sloBoundaries": {
      "latencyUnder200ms": true,
      "errorRateUnder1Pct": true,
      "tamperRateUnder5Pct": true
    },
    "activeAlerts": []
  },
  "timestamp": "2026-10-18T20:10:00.000Z"
}
```

---

## 5. SRE Service Level Objectives (SLOs) & Alert Rules

| SLO Metric | Objective | Measurement Window | Alert Severity | Action |
|:---|:---|:---|:---|:---|
| **Query Latency (P99)** | `< 200 ms` | 5 minutes rolling | `Warning` / PagerDuty | Auto-scale backend pods, inspect DB cache hit ratio. |
| **Availability (HTTP 200/404 vs 500)** | `> 99.9%` | 30 days rolling | `Critical` / On-Call | Escalate to SRE incident commander; rollback recent releases. |
| **Tamper Anomaly Rate** | `< 5%` of queries | 10 minutes rolling | `Security Alert` / SOC | Trigger IP-level Cloudflare rate limiting, notify Data Protection Officer (Law 151/2020 Art. 13). |
| **Zero-PHI Violation** | `0 occurrences` | Continuous (100%) | `CRITICAL` / Immediate | Automated CI/CD breaker halts deployments; triggers immediate forensic review. |

---

## 6. Incident Response SOP: Tamper Detection (Egyptian Law 51/1981)

When a physical or digital document is scanned and yields a `tampered` status:
1. **Immediate Quarantine:** The verification UI displays a high-visibility crimson security alert warning that the document may have been forged or altered after physician certification.
2. **SOC Webhook Alert:** The server transmits an automated alert containing the report reference, issuing clinic, timestamp, and supplied hash to `REPORT_VERIFICATION_TAMPER_ALERT_WEBHOOK_URL`.
3. **Legal Preservation:** In accordance with Egyptian Medical Practice Law 51/1981 and Law 151/2020, query metadata (IP, timestamp, requested reference) is permanently logged in the secure audit stream for statutory forensic investigation.
