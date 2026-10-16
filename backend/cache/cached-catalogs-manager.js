/**
 * Health Vibe AI - Cached Catalogs & Non-Sensitive Data Manager
 *
 * Coordinates caching, single-flight retrieval, and event-driven invalidation for:
 * 1. Public Clinics Listings & Profiles
 * 2. Medical Specialties (Egyptian Medical Syndicate compliant)
 * 3. Governorates & Cities Catalogs
 * 4. Localized Translations & Medical Dictionaries
 */

'use strict';

const crypto = require('crypto');
const { RedisCacheService } = require('./redis-cache-service');

class CachedCatalogsManager {
  constructor(options = {}) {
    this.cacheService = options.cacheService || new RedisCacheService(options);
  }

  /**
   * Generates deterministic hash for query filters
   */
  _hashQuery(query = {}) {
    const sortedStr = Object.keys(query).sort().map(k => `${k}:${query[k]}`).join('|');
    return crypto.createHash('md5').update(sortedStr || 'all').digest('hex').substring(0, 10);
  }

  /**
   * Get or cache public clinics directory
   */
  async getClinics(filters = {}, fetcherFn) {
    const queryHash = this._hashQuery(filters);
    const subKey = `list:${queryHash}`;
    return await this.cacheService.getOrSet('clinics', subKey, fetcherFn);
  }

  /**
   * Get or cache medical specialties catalog
   */
  async getSpecialties(fetcherFn) {
    return await this.cacheService.getOrSet('specialties', 'all', fetcherFn);
  }

  /**
   * Get or cache Egyptian governorates
   */
  async getGovernorates(fetcherFn) {
    return await this.cacheService.getOrSet('catalogs', 'governorates:all', fetcherFn);
  }

  /**
   * Get or cache Egyptian cities
   */
  async getCities(governorateId = 'all', fetcherFn) {
    return await this.cacheService.getOrSet('catalogs', `cities:${governorateId}`, fetcherFn);
  }

  /**
   * Get or cache localized translations dictionary
   */
  async getTranslations(lang = 'ar', context = 'all', fetcherFn) {
    const subKey = `dict:${lang}:${context}`;
    return await this.cacheService.getOrSet('translations', subKey, fetcherFn);
  }

  /**
   * Event-driven invalidations
   */
  async invalidateClinics() {
    return await this.cacheService.invalidateDomain('clinics');
  }

  async invalidateSpecialties() {
    return await this.cacheService.invalidateDomain('specialties');
  }

  async invalidateCatalogs() {
    return await this.cacheService.invalidateDomain('catalogs');
  }

  async invalidateTranslations() {
    return await this.cacheService.invalidateDomain('translations');
  }

  /**
   * Invalidate all catalogs
   */
  async invalidateAll() {
    await this.cacheService.invalidateDomain('clinics');
    await this.cacheService.invalidateDomain('specialties');
    await this.cacheService.invalidateDomain('catalogs');
    await this.cacheService.invalidateDomain('translations');
    return true;
  }

  getCacheMetrics() {
    return this.cacheService.getMetrics();
  }
}

module.exports = {
  CachedCatalogsManager
};
