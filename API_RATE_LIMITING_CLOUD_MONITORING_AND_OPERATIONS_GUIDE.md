# دليل المراقبة السحابية والعمليات لتحديد معدل الطلبات (Cloud Monitoring & Operations Guide)
## API Rate Limiting, Throttling & SRE Telemetry
### Health Vibe AI Platform — Enterprise Medical Grade

---

## 1. أهداف المراقبة ومؤشرات مستوى الخدمة (SLIs & SLOs)

| المؤشر (SLI) | الهدف التشغيلي (SLO Target) | آلية القياس | الإجراء عند التجاوز |
| :--- | :---: | :--- | :--- |
| **معدل رفض الطوارئ (`Emergency Rejection Rate`)** | **0.00% (Strict Zero-Drop)** | `healthvibe_ratelimit_requests_total{status="emergency_bypass"}` | تنبيه فوري P1_CRITICAL (خلل أمني يمس حياة المرضى) |
| **زمن معالجة الميدلوير (`Limiter Overhead Latency`)** | **< 1.5ms (P99)** | زمن تنفيذ دالة `checkRateLimit` قبل إحالة الطلب | تفعيل التدقيق وذاكرة LRU التلقائية |
| **دقة الالتزام بالسقف (`Quota Enforcement Accuracy`)** | **100%** | مقارنة الطلبات المقبولة بسقف الفئة + الطفرة | مراجعة خوارزمية النافذة المنزلقة |
| **تشبع ممرات العيادات (`Tenant Lane Saturation`)** | **< 80%** | نسبة الطلبات المتزامنة مقارنة بالحد الأقصى (50) | رفع السعة الديناميكية للعيادة |

---

## 2. نقاط نهاية القياسات والمؤشرات (Monitoring & Metrics Endpoints)

### 1. ملخص القياسات بصيغة JSON (لفرق العمليات والأدمن):
- **المسار:** `GET /api/monitoring/rate-limits`
- **الصلاحية المطلوبة:** `requireAuth` + `requireAdmin` (أدمن النظام فقط).
- **نموذج الاستجابة:**
```json
{
  "success": true,
  "telemetry": {
    "timestamp": "2026-10-18T16:30:00.000Z",
    "governorStatus": "HEALTHY",
    "totalRequests": 14250,
    "allowedRequests": 14080,
    "throttledRequests": 120,
    "rejectedRequests429": 50,
    "emergencyBypasses": 18,
    "tenantConcurrencyRejections": 2,
    "violationsByTier": {
      "DOCUS_AI_ASSISTANT": 32,
      "AUTH_SECURITY": 15,
      "ANONYMOUS_PUBLIC": 3
    },
    "activeClientsTracked": 148,
    "activeTenantsCount": 12,
    "activeBucketsCount": 148
  }
}
```

### 2. قياسات بروميثيوس التوافقية (OpenMetrics for Prometheus & Grafana):
- **المسار:** `GET /api/monitoring/rate-limits/metrics`
- **نوع المحتوى:** `text/plain; version=0.0.4`
- **المؤشرات المتاحة:**
  - `healthvibe_ratelimit_requests_total{status="total|allowed|throttled|rejected_429|emergency_bypass"}`
  - `healthvibe_ratelimit_active_tenants`
  - `healthvibe_ratelimit_active_buckets`
  - `healthvibe_ratelimit_violations_by_tier_total{tier="DOCUS_AI_ASSISTANT|AUTH_SECURITY|..."}`

---

## 3. قواعد التنبيه التلقائي (Automated SRE Alert Rules)

```yaml
groups:
  - name: HealthVibe_RateLimiting_Alerts
    rules:
      - alert: EmergencyRequestBlockedAnomaly
        expr: healthvibe_ratelimit_requests_total{status="emergency_rejected"} > 0
        for: 0m
        labels:
          severity: P1_CRITICAL
        annotations:
          summary: "Emergency clinical request was blocked by rate limiter!"
          description: "A patient emergency or 123 dispatch encountered an HTTP 429. Immediate intervention required."

      - alert: DocusAiQuotaSurgeSpike
        expr: rate(healthvibe_ratelimit_violations_by_tier_total{tier="DOCUS_AI_ASSISTANT"}[5m]) > 20
        for: 2m
        labels:
          severity: P2_HIGH
        annotations:
          summary: "High rate limit violations on Docus AI Assistant"
          description: "Abnormal surge or bot scraping detected on clinical AI chat endpoint /api/assistant/chat."

      - alert: ClinicTenantLaneSaturation
        expr: healthvibe_ratelimit_tenant_concurrency_rejections_total > 10
        for: 5m
        labels:
          severity: P3_WARNING
        annotations:
          summary: "Clinic tenant concurrency limit reached"
          description: "A clinic tenant has saturated its 50 concurrent in-flight request lane."
```
