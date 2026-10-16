/**
 * Dynamic Catalogs Service - Unified Facade
 * Delegates directly to backend/geo-specialties-service.js while providing
 * backward and forward compatible API method aliases.
 */

const geoService = require('./geo-specialties-service');

module.exports = {
  // Aliases for unified testing & programmatic access
  getAllGovernorates: (filters) => geoService.getGovernorates(filters),
  getGovernorates: (filters) => geoService.getGovernorates(filters),
  getGovernorateById: (id) => geoService.getGovernorateById(id),
  createGovernorate: (data) => geoService.addGovernorate(data),
  addGovernorate: (data) => geoService.addGovernorate(data),
  updateGovernorate: (id, updates) => geoService.updateGovernorate(id, updates),
  toggleGovernorateStatus: (id) => geoService.toggleGovernorateStatus(id),

  getAllCities: (filters) => geoService.getCities(filters),
  getCities: (filters) => geoService.getCities(filters),
  getCityById: (id) => geoService.getCityById(id),
  createCity: (data) => geoService.addCity(data),
  addCity: (data) => geoService.addCity(data),
  updateCity: (id, updates) => geoService.updateCity(id, updates),
  toggleCityStatus: (id) => geoService.toggleCityStatus(id),

  getAllSpecialties: (filters) => geoService.getSpecialties(filters),
  getSpecialties: (filters) => geoService.getSpecialties(filters),
  getSpecialtyById: (id) => geoService.getSpecialtyById(id),
  createSpecialty: (data) => geoService.addSpecialty(data),
  addSpecialty: (data) => geoService.addSpecialty(data),
  updateSpecialty: (id, updates) => geoService.updateSpecialty(id, updates),
  toggleSpecialtyStatus: (id) => geoService.toggleSpecialtyStatus(id),

  getCatalogsSummary: () => geoService.getCatalogSummary(),
  getCatalogSummary: () => geoService.getCatalogSummary(),
  exportCatalogToCsv: (type) => geoService.exportCatalogCsv(type),
  exportCatalogCsv: (type) => geoService.exportCatalogCsv(type),
  resetToDefaults: () => geoService.resetToDefaults(),

  // Datasets
  BASELINE_GOVERNORATES: geoService.BASELINE_GOVERNORATES,
  BASELINE_CITIES: geoService.BASELINE_CITIES,
  BASELINE_SPECIALTIES: geoService.BASELINE_SPECIALTIES,

  // Cryptography & Zero-Leakage Sanitization
  sanitizeCatalogInput: (data) => geoService.sanitizeCatalogInput(data),
  generateCatalogIntegritySignature: (data) => geoService.generateCatalogIntegritySignature(data),
  encryptCatalogVault: (plain, key) => geoService.encryptCatalogVault(plain, key),
  decryptCatalogVault: (vault, key) => geoService.decryptCatalogVault(vault, key),
  PROHIBITED_CLINICAL_FIELDS: geoService.PROHIBITED_CLINICAL_FIELDS
};
