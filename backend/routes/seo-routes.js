/**
 * Health Vibe AI - Modular SEO, Robots, Sitemap & Web Vitals Telemetry Router
 * File: backend/routes/seo-routes.js
 *
 * Mounts at `/`:
 * - GET  /robots.txt
 * - GET  /sitemap.xml
 * - GET  /api/public/seo-metadata
 * - GET  /api/public/seo-metrics
 * - POST /api/public/seo-telemetry/vitals
 * - POST /api/public/seo-telemetry/audit
 */

'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');

function createSeoRouter({ seoMonitoringService, publicSeoLimiter, appDir }) {
  const router = express.Router();

  router.get('/robots.txt', publicSeoLimiter, (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=7200');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    seoMonitoringService.recordCrawlerVisit({
      userAgent: req.headers['user-agent'],
      path: '/robots.txt',
      statusCode: 200,
      cacheHit: true
    });
    const robotsPath = path.resolve(appDir, 'robots.txt');
    if (fs.existsSync(robotsPath)) {
      res.type('text/plain').sendFile(robotsPath);
    } else {
      res.type('text/plain').send("User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /records/\nSitemap: https://healthvibe.ai/sitemap.xml\n");
    }
  });

  router.get('/sitemap.xml', publicSeoLimiter, (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=7200');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const sitemapPath = path.resolve(appDir, 'sitemap.xml');
    const exists = fs.existsSync(sitemapPath);
    seoMonitoringService.recordCrawlerVisit({
      userAgent: req.headers['user-agent'],
      path: '/sitemap.xml',
      statusCode: exists ? 200 : 404,
      cacheHit: true
    });
    if (exists) {
      res.type('application/xml').sendFile(sitemapPath);
    } else {
      res.status(404).send('Not Found');
    }
  });

  router.get('/api/public/seo-metadata', publicSeoLimiter, (req, res) => {
    const { page = 'home', lang = 'ar' } = req.query;
    const isAr = lang === 'ar' || lang === 'ar-EG';

    seoMonitoringService.recordCrawlerVisit({
      userAgent: req.headers['user-agent'],
      path: req.originalUrl || req.url,
      statusCode: 200,
      cacheHit: true
    });

    const configs = {
      home: {
        title: isAr ? 'Health Vibe AI | منظومة الفرز السريري والاستشارات التنفسية في مصر' : 'Health Vibe AI | Smart Respiratory Clinical Triage & Patient Health Hub',
        description: isAr ? 'منظومة Health Vibe AI الذكية لتقييم وصحة الجهاز التنفسي في مصر: فرز سريري معتمد بإشراف نخبة من أطباء الصدرية والحساسية في القاهرة والجيزة.' : 'AI-supported respiratory health pre-triage reviewed by certified doctors in Egypt.',
        canonical: 'https://healthvibe.ai/',
        type: 'website'
      },
      app: {
        title: isAr ? 'Health Vibe AI | بوابة المرضى والتقييم السريري التنفسي الذكي' : 'Health Vibe AI | Patient Respiratory Health Assessment & Triage Portal',
        description: isAr ? 'بوابة التقييم الصحي الذكي للأعراض التنفسية: تشخيص استباقي مدعوم بالذكاء الاصطناعي وبإشراف طبي كامل.' : 'Intelligent pre-triage decision support software for respiratory symptoms in Egypt.',
        canonical: 'https://healthvibe.ai/app/',
        type: 'website'
      },
      clinics: {
        title: isAr ? 'Health Vibe AI للعيادات والمراكز الطبية في مصر | نظام إدارة الفرز التنفسي والمواعيد الذكي' : 'Health Vibe AI for Clinics & Medical Centers | Smart Respiratory Triage & Practice Management',
        description: isAr ? 'المنظومة الأولى للعيادات ومراكز الصدرية في مصر: فرز استباقي مدعوم بالذكاء الاصطناعي، ربط المواعيد عبر الواتساب، وتخفيض التغيب إلى أقل من 4%.' : 'AI-assisted pre-triage and automated WhatsApp appointment reminders for medical centers in Egypt.',
        canonical: 'https://healthvibe.ai/app/clinics.html',
        type: 'website'
      }
    };

    const selected = configs[page] || configs.home;

    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.json({
      success: true,
      pageKey: page,
      lang,
      metadata: {
        title: selected.title,
        description: selected.description,
        canonical: selected.canonical,
        locale: isAr ? 'ar_EG' : 'en_US',
        geo: {
          region: 'EG-C',
          placename: 'Cairo, Egypt',
          position: '30.0444;31.2357',
          icbm: '30.0444, 31.2357'
        }
      }
    });
  });

  router.get('/api/public/seo-metrics', (req, res) => {
    if (req.headers.accept && req.headers.accept.includes('text/plain')) {
      res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
      return res.send(seoMonitoringService.toPrometheusMetrics());
    }
    res.json({
      success: true,
      telemetry: seoMonitoringService.getTelemetrySummary()
    });
  });

  router.post('/api/public/seo-telemetry/vitals', (req, res) => {
    const result = seoMonitoringService.recordWebVital(req.body);
    if (result.success) {
      res.status(202).json({ success: true, metric: result.metric });
    } else {
      res.status(400).json({ success: false, error: result.error });
    }
  });

  router.post('/api/public/seo-telemetry/audit', (req, res) => {
    const entry = seoMonitoringService.recordAuditResult(req.body);
    res.status(202).json({ success: true, entry });
  });

  return router;
}

module.exports = { createSeoRouter };
