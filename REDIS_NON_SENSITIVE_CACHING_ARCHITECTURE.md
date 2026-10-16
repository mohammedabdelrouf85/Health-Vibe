# المعمارية الهندسية لطبقة التخزين المؤقت للبيانات غير الحساسة (Redis Caching Layer)
## Non-Sensitive Data Redis Caching & Query Acceleration Architecture
### Health Vibe AI Platform — Version 1.0 (Enterprise Medical Grade)

---

## 1. ملخص المعمارية والأهداف الهندسية (Executive Architecture Summary)

صُممت طبقة التخزين المؤقت للبيانات غير الحساسة عبر **Redis** لخدمة هدفين استراتيجيين أساسيين:
1. **تسريع استجابة المنظومة (Sub-5ms Query Acceleration):** تقديم قوائم العيادات، التخصصات الطبية، وبيانات الترجمة والقواميس الطبية بزمن استجابة أقل من 5 مللي ثانية، مما يلغي الحمل المتكرر على قاعدة البيانات العلائقية (PostgreSQL).
2. **الالتزام المطلق بضوابط الخصوصية (Zero-PHI Caching Guardrail):** حظر تخزين أي سجل طبي أو بيانات مرضى أو أسرار اعتماد داخل هذه الطبقة المشتركة، امتثالاً لـ:
   - **قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020** (عزل البيانات الحساسة ومنع التسريب العرضي).
   - **المعايير الدولية لأمان المعلومات الصحية HIPAA (§ 164.312)**.

---

## 2. طوبولوجيا الطبقات والشبكة المعزولة (Multi-Tier Caching Topology)

```
       [ Patients & Doctors Ingress Requests ]
                         │
                         ▼
             ┌───────────────────────┐
             │  Nginx Load Balancer  │
             └───────────┬───────────┘
                         │
                         ▼
             ┌───────────────────────┐
             │ Node.js API Instances │
             │  (Horizontal Scale)   │
             └───────────┬───────────┘
                         │
           ┌─────────────┴─────────────┐
           ▼                           ▼
[ Non-Sensitive Cache Query ]  [ Sensitive Clinical Query ]
           │                           │
           ▼                           ▼
┌─────────────────────────┐   ┌─────────────────────────┐
│   Redis In-Memory Cache │   │  PostgreSQL & Firestore │
│   (data_isolated_tier)  │   │  (Field-Level Encrypted)│
│  - Clinics Directory    │   │  - Consultations & PHI  │
│  - Medical Specialties  │   │  - Patient Records      │
│  - Localized Dictionaries│  │  - Prescriptions        │
│  - TTL: 300s - 3600s    │   │  (Cache-Control: private│
└─────────────────────────┘   └─────────────────────────┘
```

---

## 3. فضاء المفاتيح وسياسات مدة الصلاحية (Key Namespaces & TTL Policies)

تتبع المفاتيح تصنيفاً هرمياً صارماً يمنع تداخل النطاقات ويوفر تحكماً دقيقاً في مسح الذاكرة المؤقتة:

| النطاق (Domain) | نموذج المفتاح (Key Schema) | مدة الصلاحية (TTL) | سياسة التحديث (Invalidation Strategy) |
| :--- | :--- | :---: | :--- |
| **قوائم العيادات (`clinics`)** | `healthvibe:cache:clinics:list:<filtersHash>` | `600 ثانية (10 دقائق)` | مسح عند تعديل بيانات العيادة أو إضافة فرع جديد |
| **التخصصات الطبية (`specialties`)** | `healthvibe:cache:specialties:all` | `1800 ثانية (30 دقيقة)` | مسح عند تحديث جدول التخصصات من قبل الأدمن |
| **الأقاليم والمحافظات (`catalogs`)** | `healthvibe:cache:catalogs:governorates:all` | `1800 ثانية (30 دقيقة)` | مسح عند تعديل المحافظات أو المدن المصرية |
| **الترجمات والقواميس (`translations`)** | `healthvibe:cache:translations:dict:<lang>:<context>` | `3600 ثانية (ساعة)` | مسح فوري عند نشر أو تعديل نص معرب |
| **إعدادات الواجهة (`system_config`)** | `healthvibe:cache:system_config:public_switches` | `300 ثانية (5 دقائق)` | مسح فوري عند تغيير مفاتيح الميزات العامة |

---

## 4. صمام الأمان لمنع تسريب بيانات المرضى (Zero-PHI Safety Engine)

تحتوي فئة `RedisCacheService` على محرك فحص برمجي صارم يعمل قبل تخزين أي كائن في الذاكرة:
1. **قائمة الحقول المحظورة (`PROHIBITED_PHI_FIELDS`):**
   - حظر فوري لأي كائن يحتوي على: `patientId`، `patientName`، `diagnosis`، `prescription`، `nationalId`، `vitalSigns`، `medicalHistory`، `creditCard`، `token`، `passwordHash`.
2. **فحص الأنماط التعبيرية للبيانات الشخصية (`PHI_PATTERNS`):**
   - فحص وجود الرقم القومي المصري المكون من 14 رقماً، أرقام الهواتف الشخصية، أو بطاقات الائتمان داخل النصوص.
3. **رمي استثناء أمني فوري (`SENSITIVE_DATA_CACHE_VIOLATION`):**
   - رفض التخزين فوراً وتوثيق محاولة الانتهاك في مؤشرات الأمان لضمان عدم حدوث أي خطأ برمجي غير مقصود.

---

## 5. الحماية من انهيار قاعدة البيانات أثناء الطفرات (Cache Stampede Protection)

عند انتهاء صلاحية كائن شهير أو أثناء إعادة تشغيل الخوادم الباردة، قد تتلقى الخدمة مئات الطلبات المتزامنة لنفس المفتاح (مثل قائمة التخصصات). 
- **آلية الدمج أحادي المسار (Single-Flight Deduplication):**
  - عند حدوث Cache Miss، يتم تسجيل وعد غير متزامن (`Inflight Promise`).
  - جميع الطلبات المتزامنة الأخرى التي تصل لنفس المفتاح تنتظر نفس الوعد وتتشارك النتيجة.
  - تنفيذ **استعلام واحد فقط** إلى قاعدة البيانات بدلاً من مئات الاستعلامات المتزامنة (`Stampede Prevention`).

---

## 6. التحمل والتراجع المرن عند تعطل Redis (Circuit Breaker & Local LRU Fallback)

في حال خروج خادم Redis عن الخدمة مؤقتاً أثناء عمليات الصيانة أو طفرات الشبكة:
- يتحول النظام تلقائياً وبشكل فوري وشفاف إلى **مخزن الذاكرة المحلي (In-Memory LRU Map)** مع الحفاظ على ضوابط الـ TTL وسقف السعة القصوى (5000 مفتاح).
- لا يشعر المستخدم أو الطبيب بأي انقطاع أو رسالة خطأ، وتستمر المنظومة بكفاءة استجابة عالية.
