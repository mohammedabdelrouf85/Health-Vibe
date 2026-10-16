# دليل ضبط الخوادم السحابية ومراقبة مؤشرات الأداء لطبقة التخزين المؤقت (Redis)
## Non-Sensitive Redis Caching Cloud Operations, SLO Telemetry & Monitoring Guide
### Health Vibe AI Platform — Version 1.0 (Enterprise Medical Grade)

---

## 1. الأهداف التشغيلية السحابية (Cloud SRE Objectives & SLOs)

تهدف طبقة التخزين المؤقت للبيانات غير الحساسة عبر **Redis** في بيئات السحابة إلى تحقيق أداء فائق دون أي تأثير على خصوصية بيانات المرضى:

| مؤشر الأداء السحابي (SLI) | المستهدف المعياري (SLO Target) | الإجراء الفوري عند التجاوز |
| :--- | :---: | :--- |
| **توافر خدمة الكاش (Cache Availability)** | `>= 99.99%` | التبديل الفوري والشفاف إلى الذاكرة المحلية (In-Memory LRU) |
| **زمن الاستجابة المعياري (P95 Latency)** | `<= 5.0 ms` | تنبيه P2_HIGH والتحقق من حجم الكائنات وتجزئة المفاتيح |
| **نسبة إصابة الكاش (Cache Hit Ratio)** | `>= 90.0%` | تنبيه P2_HIGH وإعادة تدفئة الكتالوجات (Pre-warm Catalogs) |
| **حوادث التلاعب بالتوقيع الرقمي (Tamper Incidents)** | `0 حوادث (صفر مطلق)` | تنبيه P1_CRITICAL وتطهير المفتاح الملوث فوراً |
| **محاولات تخزين بيانات المرضى (PHI Attempts)** | `0 حوادث (صفر مطلق)` | تنبيه P1_CRITICAL وحظر المحاولة وتدوين سجل تدقيق أمني |
| **استهلاك الذاكرة المخصصة (Memory Usage)** | `<= 80.0%` | تنبيه P3_WARNING وتفعيل طرد LRU التلقائي |

---

## 2. النشر السحابي وضبط الخدمات المدارة (Managed Cloud Redis Topologies)

تدعم المنصة النشر المتطابق عبر كبرى المنصات السحابية مع الحفاظ على سرية الاتصال وانعدام المنافذ المكشوفة:

### أ. Google Cloud Platform (GCP) — Cloud Memorystore for Redis
- **الإصدار:** Redis 7.2
- **نوع الاتصال:** VPC Network Peering حصري، بدون عناوين IP عامة (Private IP Only).
- **التشفير:** تفعيل `In-Transit Encryption` و `AUTH String`.
- **منافذ الشبكة:** منفذ داخلي 6379 متاح فقط لعناقيد GKE وعقد Node API.

### ب. Amazon Web Services (AWS) — Amazon ElastiCache for Redis
- **الإصدار:** Redis 7.x Engine
- **الاعتمادية العالية:** Multi-AZ مع Automatic Failover وعقد قراءة موزعة (Read Replicas).
- **التشفير:** KMS Customer Managed Key للتشفير في حالة السكون (At-Rest) و TLS للتشفير أثناء النقل (In-Transit).
- **مجموعة الأمان (Security Group):** Inbound Rule مقتصرة فقط على Security Group الخاصة بالـ Backend.

### ج. Microsoft Azure — Azure Cache for Redis
- **المستوى:** Standard / Premium Tier
- **نقاط النهاية:** Private Endpoint معطلة للإنترنت العام بالكامل.
- **بروتوكول الأمان:** فرض Minimum TLS Version 1.2+.

---

## 3. الضبط والتوليف الهندسي لخادم Redis (Production Engine Tuning)

تم اعتماد الإعدادات التالية لمنع استنزاف موارد السحابة وضمان استقرار دائم:
```redis
# 1. سقف الذاكرة وسياسة طرد العناصر القديمة عند الامتلاء
maxmemory 256mb
maxmemory-policy allkeys-lru

# 2. الحفاظ على اتصالات المقابس نشطة وتفادي المهلات المنقطعة
tcp-keepalive 60
timeout 0

# 3. توفير الموارد وتقليل استهلاك القرص للبيانات غير الحساسة
save 60 1
appendonly no

# 4. منع تسريب البيانات الحساسة في السجلات التشغيلية
loglevel warning
```

---

## 4. مقاييس المراقبة المركزية المفتوحة (Prometheus & OpenMetrics Specification)

توفر المنصة نقطتي نهاية برمجيتين للمراقبة السحابية:
1. **تقرير الأداء الشامل (JSON):** `GET /api/cache/telemetry`
2. **مقاييس Prometheus / OpenMetrics:** `GET /api/cache/telemetry/prometheus`

### قائمة المقاييس المعيارية المتاحة:
- `redis_cache_hits_total` (counter) — إجمالي الاستعلامات الناجحة من الكاش.
- `redis_cache_misses_total` (counter) — إجمالي الاستعلامات المتجهة لقاعدة البيانات.
- `redis_cache_hit_ratio_percent` (gauge) — النسبة المئوية لإصابة الكاش.
- `redis_cache_latency_p95_milliseconds` (gauge) — زمن الاستجابة P95 بالمللي ثانية.
- `redis_cache_stampede_preventions_total` (counter) — الاستعلامات المدمجة أحادياً لتفادي انهيار قاعدة البيانات.
- `redis_cache_phi_violations_blocked_total` (counter) — محاولات تخزين بيانات مرضى محظورة تم إحباطها.
- `redis_cache_tamper_detections_total` (counter) — حالات فشل التوقيع الرقمي HMAC وكشف التلاعب.
- `redis_cache_memory_utilization_ratio` (gauge) — نسبة استهلاك الذاكرة الحالية.
- `redis_cache_domain_hits_total{domain="..."}` (counter) — إحصائيات الإصابة لكل نطاق (عيادات، تخصصات، ترجمات).

---

## 5. دليل استجابة الطوارئ وسيناريوهات SRE (Incident Response Runbooks)

### سيناريو 1: رصد تلاعب في التوقيع الرقمي (`ALERT_CACHE_POISONING_DETECTED - P1_CRITICAL`)
1. **التشخيص:** فشل التحقق الآمن زمنياً `crypto.timingSafeEqual` لكائن مخزن، مما يشير إلى محاولة حقن خبيثة.
2. **الإجراء الآلي:** النظام يقوم فوراً برفض القراءة وتطهير المفتاح من الذاكرة (`invalidate`).
3. **إجراء مهندس التشغيل:** فحص سجلات الاتصال بخادم Redis وتدوير المفتاح السري `CACHE_INTEGRITY_SECRET`.

### سيناريو 2: انخفاض نسبة الإصابة (`ALERT_CACHE_HIT_RATIO_DEGRADED - P2_HIGH`)
1. **التشخيص:** انخفاض `hitRatioPct` دون 80%، مما يزيد العبء على قاعدة البيانات.
2. **إجراء مهندس التشغيل:** استدعاء تدفئة الذاكرة المؤقتة للكتالوجات عبر:
   `POST /api/cache/warmup` بمحتوى `{"domains": ["specialties", "catalogs", "translations"]}`.

### سيناريو 3: تجاوز زمن الاستجابة المعياري (`ALERT_CACHE_LATENCY_SLA_BREACH - P2_HIGH`)
1. **التشخيص:** ارتفاع زمن P95 عن 5 مللي ثانية.
2. **إجراء مهندس التشغيل:** فحص استهلاك الشبكة بين خادم التطبيق وخادم Redis والتأكد من عدم وجود كائنات ضخمة غير مجزأة.

---

## 6. الامتثال القانوني والسريري (قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 & HIPAA § 164.312)

- [x] **الامتثال للقانون 151 لسنة 2020:** تطبيق متطلبات حماية ومعالجة البيانات الشخصية الصادرة وفق القانون رقم 151 لسنة 2020 ولائحته التنفيذية.
- [x] **العزل التام:** خادم Redis معزول على `data_isolated_tier` ولا يمتلك أي مسار شبكي عام.
- [x] **انعدام بيانات المرضى (Zero-PHI):** فحص آلي يمنع تماماً تخزين السجلات الطبية أو أرقام الهوية القومية.
- [x] **التوقيع الرقمي (Data Integrity):** توقيع كافة محتويات الكاش بـ HMAC-SHA256 لمقاومة التسميم.
- [x] **الاستمرارية وعدم الانقطاع:** التحويل التلقائي والشفاف إلى الذاكرة المحلية عند تعطل Redis.

