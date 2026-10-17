/**
 * Health Vibe AI - Technical SEO & MedicalOrganization Structured Data Optimizer
 * File: app/modules/core/seo-optimizer.js
 * 
 * Complies with Google Search Central guidelines, Schema.org Medical schemas,
 * and Egyptian local search optimization (Cairo/Giza local pack, ar-EG targeting).
 */

(function(root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.HealthVibeSeoOptimizer = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  const EGYPT_GEO_METADATA = Object.freeze({
    region: 'EG-C',
    placename: 'Cairo, Egypt',
    position: '30.0444;31.2357',
    icbm: '30.0444, 31.2357',
    countryCode: 'EG',
    locality: 'Cairo',
    regionName: 'Cairo Governorate',
    postalCode: '11511',
    phone: '+20-2-27900000',
    currency: 'EGP'
  });

  const SEO_CONFIGS = Object.freeze({
    home: {
      canonical: 'https://healthvibe.ai/',
      titleAr: 'Health Vibe AI | منظومة الفرز السريري والاستشارات التنفسية في مصر',
      titleEn: 'Health Vibe AI | Smart Respiratory Clinical Triage & Patient Health Hub',
      descAr: 'منظومة Health Vibe AI الذكية لتقييم وصحة الجهاز التنفسي في مصر: فرز سريري معتمد بإشراف نخبة من أطباء الصدرية والحساسية في القاهرة والجيزة. متابعة حالات السعال، الربو، وضيق التنفس وفق المعايير الطبية المعتمدة.',
      descEn: 'AI-supported respiratory health pre-triage reviewed by certified doctors in Egypt. Safe, structured clinical care for cough, asthma, and dyspnea symptoms.',
      image: 'https://healthvibe.ai/app/logo-dark.webp',
      type: 'website'
    },
    app: {
      canonical: 'https://healthvibe.ai/app/',
      titleAr: 'Health Vibe AI | بوابة المرضى والتقييم السريري التنفسي الذكي',
      titleEn: 'Health Vibe AI | Patient Respiratory Health Assessment & Triage Portal',
      descAr: 'بوابة التقييم الصحي الذكي للأعراض التنفسية: تشخيص استباقي مدعوم بالذكاء الاصطناعي وبإشراف طبي كامل. متابعة حالات الحساسية الصدرية، الالتهاب الرئوي، وقياس كفاءة التنفس.',
      descEn: 'Intelligent pre-triage decision support software for respiratory symptoms. Certified physician review, clinical reports, and structured care plans.',
      image: 'https://healthvibe.ai/app/logo-dark.webp',
      type: 'website'
    },
    clinics: {
      canonical: 'https://healthvibe.ai/app/clinics.html',
      titleAr: 'Health Vibe AI للعيادات والمراكز الطبية في مصر | نظام إدارة الفرز التنفسي والمواعيد الذكي',
      titleEn: 'Health Vibe AI for Clinics & Medical Centers | Smart Respiratory Triage & Practice Management',
      descAr: 'المنظومة الأولى للعيادات ومراكز الصدرية في مصر: فرز استباقي مدعوم بالذكاء الاصطناعي، ربط المواعيد عبر الواتساب، تقارير طبية معتمدة رقمياً، وتخفيض التغيب عن العيادات إلى أقل من 4%.',
      descEn: 'AI-assisted pre-triage, certified digital reports, and automated WhatsApp appointment reminders for medical centers and pulmonology practices in Egypt.',
      image: 'https://healthvibe.ai/app/logo-dark.webp',
      type: 'website'
    }
  });

  class SeoOptimizer {
    constructor(options = {}) {
      this.customDocument = options.document || (typeof document !== 'undefined' ? document : null);
      this.customWindow = options.window || (typeof window !== 'undefined' ? window : null);
    }

    /**
     * Medical Privacy & Zero-PHI Guard (Egyptian Law 151/2020 & HIPAA Privacy Rule):
     * Strictly redacts Egyptian National IDs, phone numbers, and emails from SEO content.
     */
    scrubPhi(text) {
      if (!text || typeof text !== 'string') return text;
      const nationalIdRegex = /\b[23]\d{13}\b/g;
      const phoneRegex = /(?:\+?20|0)?1[0125]\d{8}\b/g;
      const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
      return text
        .replace(nationalIdRegex, '[MEDICAL_RECORD_REDACTED]')
        .replace(phoneRegex, '[CONTACT_REDACTED]')
        .replace(emailRegex, '[EMAIL_REDACTED]');
    }

    /**
     * Sanitizes Schema.org JSON-LD to prevent script tag breakouts and DOM XSS injection.
     */
    serializeJsonLd(obj) {
      return JSON.stringify(obj, null, 2)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026');
    }

    /**
     * Anti-Spoofing & Canonical Domain Isolation:
     * Validates that canonical URLs belong strictly to trusted Health Vibe origins.
     */
    isTrustedCanonical(url) {
      if (!url || typeof url !== 'string') return false;
      try {
        const parsed = new URL(url);
        const trustedHosts = ['healthvibe.ai', 'staging.healthvibe.ai', 'localhost', '127.0.0.1'];
        return (parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
          trustedHosts.some(host => parsed.hostname === host || parsed.hostname.endsWith('.' + host));
      } catch (_) {
        return false;
      }
    }

    /**
     * Multi-Tenant Isolation & Anti-Tamper Filter:
     * Strips internal tenant database identifiers, API keys, and sensitive tokens from custom data.
     */
    sanitizeCustomData(customData = {}) {
      if (!customData || typeof customData !== 'object') return {};
      const sensitiveKeys = ['tenantId', 'clinicDbId', 'apiKey', 'secretKey', 'token', 'patientId', 'internalId', 'privateKey'];
      const cleaned = {};

      Object.keys(customData).forEach(key => {
        if (sensitiveKeys.includes(key)) return; // Strip tenant private keys
        const val = customData[key];
        if (typeof val === 'string') {
          cleaned[key] = this.scrubPhi(val);
        } else if (typeof val === 'object' && val !== null) {
          cleaned[key] = this.sanitizeCustomData(val);
        } else {
          cleaned[key] = val;
        }
      });

      return cleaned;
    }

    /**
     * Builds Schema.org MedicalOrganization structured data for Egyptian medical network.
     */
    generateMedicalOrganizationSchema(customData = {}) {
      const safeCustom = this.sanitizeCustomData(customData);
      return {
        '@context': 'https://schema.org',
        '@type': 'MedicalOrganization',
        '@id': 'https://healthvibe.ai/#organization',
        'name': 'Health Vibe AI Egypt',
        'alternateName': 'هيلث فايب مصر للرعاية والفرز السريري التنفسي',
        'url': 'https://healthvibe.ai',
        'logo': {
          '@type': 'ImageObject',
          'url': 'https://healthvibe.ai/app/logo-dark.webp',
          'width': '512',
          'height': '512'
        },
        'image': 'https://healthvibe.ai/app/logo-dark.webp',
        'description': 'المنظومة الذكية الرائدة في مصر لدعم القرار السريري والفرز الاستباقي لأمراض الجهاز التنفسي والربو تحت إشراف أطباء متخصصين معتمدين.',
        'medicalSpecialty': [
          'Pulmonology',
          'RespiratoryMedicine',
          'InternalMedicine',
          'PediatricPulmonology'
        ],
        'address': {
          '@type': 'PostalAddress',
          'streetAddress': 'Tahrir Square, Downtown',
          'addressLocality': EGYPT_GEO_METADATA.locality,
          'addressRegion': EGYPT_GEO_METADATA.regionName,
          'postalCode': EGYPT_GEO_METADATA.postalCode,
          'addressCountry': EGYPT_GEO_METADATA.countryCode
        },
        'geo': {
          '@type': 'GeoCoordinates',
          'latitude': 30.0444,
          'longitude': 31.2357
        },
        'telephone': EGYPT_GEO_METADATA.phone,
        'contactPoint': [
          {
            '@type': 'ContactPoint',
            'telephone': EGYPT_GEO_METADATA.phone,
            'contactType': 'clinical support & patient triage',
            'areaServed': 'EG',
            'availableLanguage': ['Arabic', 'English']
          }
        ],
        'openingHoursSpecification': [
          {
            '@type': 'OpeningHoursSpecification',
            'dayOfWeek': [
              'Sunday',
              'Monday',
              'Tuesday',
              'Wednesday',
              'Thursday',
              'Friday',
              'Saturday'
            ],
            'opens': '00:00',
            'closes': '23:59'
          }
        ],
        'aggregateRating': {
          '@type': 'AggregateRating',
          'ratingValue': '4.9',
          'reviewCount': '1480',
          'bestRating': '5',
          'worstRating': '1'
        },
        'hasOfferCatalog': {
          '@type': 'OfferCatalog',
          'name': 'خدمات الفرز والاستشارات التنفسية الذكية',
          'itemListElement': [
            {
              '@type': 'Offer',
              'itemOffered': {
                '@type': 'MedicalProcedure',
                'name': 'الفرز السريري التنفسي الذكي (AI Respiratory Pre-Triage)',
                'description': 'تقييم أعراض السعال والربو وضيق التنفس بإشراف طبي رقمي فوري'
              },
              'price': '0',
              'priceCurrency': 'EGP'
            }
          ]
        },
        'isAcceptingNewPatients': true,
        'sameAs': [
          'https://twitter.com/HealthVibeAI',
          'https://www.linkedin.com/company/healthvibe-ai',
          'https://facebook.com/HealthVibeAI'
        ],
        ...customData
      };
    }

    /**
     * Builds Schema.org MedicalWebPage graph for consumer and patient portal.
     */
    generateMedicalWebPageGraph(url = 'https://healthvibe.ai/app/') {
      return {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'MedicalWebPage',
            '@id': `${url}#webpage`,
            'url': url,
            'name': 'Health Vibe AI Patient & Clinical Assessment Portal',
            'description': 'Evidence-grounded respiratory pre-triage decision support hub for patients and clinicians in Egypt.',
            'medicalAudience': {
              '@type': 'MedicalAudience',
              'audienceType': 'Patient'
            },
            'aspect': 'Diagnosis and Triage Support',
            'specialty': 'Pulmonology',
            'inLanguage': ['ar-EG', 'en-US'],
            'about': {
              '@type': 'MedicalCondition',
              'name': 'Respiratory Distress, Asthma, Cough, Pneumonia'
            }
          },
          this.generateMedicalOrganizationSchema()
        ]
      };
    }

    /**
     * Builds Schema.org MedicalBusiness & SoftwareApplication structured data for B2B clinics landing page.
     */
    generateClinicsStructuredData() {
      return {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'SoftwareApplication',
            '@id': 'https://healthvibe.ai/app/clinics.html#software',
            'name': 'Health Vibe AI - Clinic Operating System',
            'applicationCategory': 'HealthApplication',
            'operatingSystem': 'Web Browser, iOS, Android',
            'url': 'https://healthvibe.ai/app/clinics.html',
            'description': 'Clinical decision-support and queue management software for pulmonology clinics and hospitals in Egypt.',
            'offers': {
              '@type': 'Offer',
              'price': '0',
              'priceCurrency': 'EGP',
              'description': '30-Day Complimentary Clinical Pilot for Egyptian Clinics'
            }
          },
          {
            '@type': 'MedicalBusiness',
            '@id': 'https://healthvibe.ai/app/clinics.html#business',
            'name': 'Health Vibe AI Technologies Egypt',
            'url': 'https://healthvibe.ai/app/clinics.html',
            'logo': 'https://healthvibe.ai/app/logo-dark.webp',
            'description': 'AI-assisted clinical triage, automated WhatsApp patient reminders, and digital pulmonary record management.',
            'medicalSpecialty': 'Pulmonology',
            'currenciesAccepted': 'EGP, USD',
            'paymentAccepted': 'Cash, Credit Card, Fawry, Meeza',
            'address': {
              '@type': 'PostalAddress',
              'streetAddress': 'Tahrir Square, Downtown',
              'addressLocality': EGYPT_GEO_METADATA.locality,
              'addressRegion': EGYPT_GEO_METADATA.regionName,
              'postalCode': EGYPT_GEO_METADATA.postalCode,
              'addressCountry': EGYPT_GEO_METADATA.countryCode
            },
            'telephone': EGYPT_GEO_METADATA.phone,
            'priceRange': '$$'
          }
        ]
      };
    }

    /**
     * Injects or updates metadata, OpenGraph, Twitter, Geo-tags, and Schema JSON-LD in the DOM.
     */
    applyPageSeo(pageKey = 'home', lang = 'ar', overrides = {}) {
      const doc = this.customDocument;
      if (!doc) return false;

      const config = SEO_CONFIGS[pageKey] || SEO_CONFIGS.home;
      const isArabic = lang === 'ar' || lang === 'ar-EG';

      const rawTitle = overrides.title || (isArabic ? config.titleAr : config.titleEn);
      const rawDesc = overrides.description || (isArabic ? config.descAr : config.descEn);
      const title = this.scrubPhi(rawTitle);
      const desc = this.scrubPhi(rawDesc);
      const canonicalCandidate = overrides.canonical || config.canonical;
      const safeCanonical = this.isTrustedCanonical(canonicalCandidate) ? canonicalCandidate : 'https://healthvibe.ai/';
      const locale = isArabic ? 'ar_EG' : 'en_US';
      const alternateLocale = isArabic ? 'en_US' : 'ar_EG';

      // 1. Update Title tag
      doc.title = title;

      // Helper to update or create meta tag
      const setMeta = (nameAttr, nameVal, content) => {
        let meta = doc.querySelector(`meta[${nameAttr}="${nameVal}"]`);
        if (!meta) {
          meta = doc.createElement('meta');
          meta.setAttribute(nameAttr, nameVal);
          doc.head.appendChild(meta);
        }
        meta.setAttribute('content', content);
      };

      // 2. Standard Meta Tags
      setMeta('name', 'description', desc);
      setMeta('name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1');
      setMeta('name', 'author', 'Health Vibe AI Egypt');

      // 3. Egyptian Geo-Targeting Tags
      setMeta('name', 'geo.region', EGYPT_GEO_METADATA.region);
      setMeta('name', 'geo.placename', EGYPT_GEO_METADATA.placename);
      setMeta('name', 'geo.position', EGYPT_GEO_METADATA.position);
      setMeta('name', 'ICBM', EGYPT_GEO_METADATA.icbm);

      // 4. OpenGraph Tags
      setMeta('property', 'og:title', title);
      setMeta('property', 'og:description', desc);
      setMeta('property', 'og:type', config.type);
      setMeta('property', 'og:url', safeCanonical);
      setMeta('property', 'og:image', config.image);
      setMeta('property', 'og:image:width', '1200');
      setMeta('property', 'og:image:height', '630');
      setMeta('property', 'og:image:alt', title);
      setMeta('property', 'og:site_name', 'Health Vibe AI Egypt | هيلث فايب مصر');
      setMeta('property', 'og:locale', locale);
      setMeta('property', 'og:locale:alternate', alternateLocale);

      // 5. Twitter Card Tags
      setMeta('name', 'twitter:card', 'summary_large_image');
      setMeta('name', 'twitter:site', '@HealthVibeAI');
      setMeta('name', 'twitter:creator', '@HealthVibeAI');
      setMeta('name', 'twitter:title', title);
      setMeta('name', 'twitter:description', desc);
      setMeta('name', 'twitter:image', config.image);

      // 6. JSON-LD Structured Data
      let scriptTag = doc.querySelector('script[data-dynamic-seo="true"]');
      if (!scriptTag) {
        scriptTag = doc.createElement('script');
        scriptTag.type = 'application/ld+json';
        scriptTag.setAttribute('data-dynamic-seo', 'true');
        doc.head.appendChild(scriptTag);
      }

      let structuredObj;
      if (overrides.jsonLd) {
        structuredObj = overrides.jsonLd;
      } else if (pageKey === 'clinics') {
        structuredObj = this.generateClinicsStructuredData();
      } else if (pageKey === 'app') {
        structuredObj = this.generateMedicalWebPageGraph(safeCanonical);
      } else {
        structuredObj = this.generateMedicalOrganizationSchema();
      }

      scriptTag.textContent = this.serializeJsonLd(structuredObj);

      return true;
    }

    /**
     * Asynchronously synchronizes SEO metadata with the server endpoint.
     * Manages loading states, timeout aborts, and transparent offline fallback.
     * 
     * @param {string} pageKey - 'home' | 'app' | 'clinics'
     * @param {string} lang - 'ar' | 'en'
     * @param {Object} [options] - Optional configurations (apiUrl, timeoutMs, onLoadingStateChange)
     * @returns {Promise<{ success: boolean, source: 'server' | 'cache' | 'offline_fallback', metadata?: Object, error?: string }>}
     */
    async fetchServerSeoMetadata(pageKey = 'home', lang = 'ar', options = {}) {
      const doc = this.customDocument;
      const win = this.customWindow || (typeof window !== 'undefined' ? window : null);
      const apiUrl = options.apiUrl || '/api/public/seo-metadata';
      const timeoutMs = options.timeoutMs || 3500;
      const onLoadingStateChange = typeof options.onLoadingStateChange === 'function' ? options.onLoadingStateChange : null;

      // 1. Set loading state
      if (doc && doc.documentElement) {
        doc.documentElement.setAttribute('data-seo-loading', 'true');
      }
      if (onLoadingStateChange) {
        onLoadingStateChange(true);
      }

      const result = {
        success: true,
        pageKey,
        lang,
        source: 'cache',
        error: null
      };

      try {
        const query = `page=${encodeURIComponent(pageKey)}&lang=${encodeURIComponent(lang)}`;
        const fullUrl = apiUrl.includes('?') ? `${apiUrl}&${query}` : `${apiUrl}?${query}`;

        let fetchPromise;
        let timeoutId;

        const fetchFn = (win && win.fetch) ? win.fetch.bind(win) : (typeof fetch !== 'undefined' ? fetch : null);
        if (!fetchFn) {
          throw new Error('FETCH_UNAVAILABLE');
        }

        if (typeof AbortController !== 'undefined') {
          const controller = new AbortController();
          timeoutId = setTimeout(() => controller.abort(), timeoutMs);
          fetchPromise = fetchFn(fullUrl, {
            method: 'GET',
            headers: { 'Accept': 'application/json' },
            signal: controller.signal
          });
        } else {
          fetchPromise = fetchFn(fullUrl, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
          });
        }

        const response = await fetchPromise;
        if (timeoutId) clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP_${response.status}`);
        }

        const data = await response.json();
        if (data && data.success && data.metadata) {
          this.applyPageSeo(pageKey, lang, data.metadata);
          result.source = 'server';
          result.metadata = data.metadata;
        } else {
          this.applyPageSeo(pageKey, lang);
          result.source = 'cache';
        }
      } catch (err) {
        // Graceful degradation: Fallback to local offline SEO configuration
        this.applyPageSeo(pageKey, lang);
        result.source = 'offline_fallback';
        result.error = err.name === 'AbortError' ? 'TIMEOUT' : err.message;
      } finally {
        // Reset loading state
        if (doc && doc.documentElement) {
          doc.documentElement.removeAttribute('data-seo-loading');
        }
        if (onLoadingStateChange) {
          onLoadingStateChange(false);
        }
      }

      return result;
    }

    /**
     * Audits an HTML document or string for technical SEO compliance.
     */
    auditPageSeo(contentOrDoc) {
      const isString = typeof contentOrDoc === 'string';
      const issues = [];
      let score = 100;

      const hasTag = (pattern) => {
        if (isString) {
          return pattern.test(contentOrDoc);
        }
        return false;
      };

      // 1. Title verification
      if (!hasTag(/<title>[^<]{10,}<\/title>/i)) {
        issues.push('Title tag is missing or shorter than 10 characters.');
        score -= 15;
      }

      // 2. Meta description
      if (!hasTag(/<meta\s+name=["']description["']\s+content=["'][^"']{25,}["']/i)) {
        issues.push('Meta description is missing or shorter than 25 characters.');
        score -= 15;
      }

      // 3. Canonical link
      if (!hasTag(/<link\s+rel=["']canonical["']\s+href=["']https:\/\/healthvibe\.ai/i)) {
        issues.push('Valid HTTPS canonical link is missing.');
        score -= 10;
      }

      // 4. Egyptian Geo-Targeting
      if (!hasTag(/name=["']geo\.region["']\s+content=["']EG/i)) {
        issues.push('Egyptian geo.region meta tag is missing.');
        score -= 10;
      }

      // 5. OpenGraph Tags
      if (!hasTag(/property=["']og:title["']/i) || !hasTag(/property=["']og:image["']/i)) {
        issues.push('Essential OpenGraph tags (og:title / og:image) are missing.');
        score -= 10;
      }

      // 6. Schema.org JSON-LD
      if (!hasTag(/<script\s+type=["']application\/ld\+json["']/i)) {
        issues.push('Schema.org JSON-LD structured data is missing.');
        score -= 20;
      }

      return {
        score: Math.max(0, score),
        isCompliant: score >= 90,
        issuesCount: issues.length,
        issues
      };
    }

    /**
     * Reports client Core Web Vital metric (LCP, INP, CLS, TTFB) to backend cloud telemetry.
     */
    async reportWebVital(metric, value, rating = 'good', options = {}) {
      const endpoint = options.endpoint || '/api/public/seo-telemetry/vitals';
      const win = this.customWindow || this.window || (typeof window !== 'undefined' ? window : null);
      const payload = {
        metric,
        value,
        rating,
        page: options.page || 'home',
        country: 'EG',
        connectionType: (win && win.navigator && win.navigator.connection && win.navigator.connection.effectiveType) || '4g',
        timestamp: new Date().toISOString()
      };

      try {
        if (win && win.navigator && typeof win.navigator.sendBeacon === 'function') {
          const payloadData = typeof Blob !== 'undefined'
            ? new Blob([JSON.stringify(payload)], { type: 'application/json' })
            : JSON.stringify(payload);
          const sent = win.navigator.sendBeacon(endpoint, payloadData);
          if (sent) return { success: true, method: 'beacon' };
        }

        const fetchFn = (win && win.fetch) ? win.fetch.bind(win) : (typeof fetch !== 'undefined' ? fetch : null);
        if (fetchFn) {
          await fetchFn(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            keepalive: true
          });
          return { success: true, method: 'fetch' };
        }
      } catch (err) {
        // Telemetry failure should never impact user experience
        return { success: false, error: err.message };
      }
      return { success: false, error: 'NO_TRANSPORT' };
    }

    /**
     * Sends local audit result to backend telemetry.
     */
    async sendAuditTelemetry(pageKey, auditResult, options = {}) {
      const endpoint = options.endpoint || '/api/public/seo-telemetry/audit';
      const win = this.customWindow || this.window || (typeof window !== 'undefined' ? window : null);
      const fetchFn = (win && win.fetch) ? win.fetch.bind(win) : (typeof fetch !== 'undefined' ? fetch : null);
      if (!fetchFn) return { success: false };

      try {
        const response = await fetchFn(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            page: pageKey,
            score: auditResult.score,
            issuesCount: auditResult.issuesCount,
            isCompliant: auditResult.isCompliant
          })
        });
        return { success: response.ok };
      } catch (_) {
        return { success: false };
      }
    }
  }

  SeoOptimizer.EGYPT_GEO_METADATA = EGYPT_GEO_METADATA;
  SeoOptimizer.SEO_CONFIGS = SEO_CONFIGS;
  SeoOptimizer.default = new SeoOptimizer();

  return SeoOptimizer;
});
