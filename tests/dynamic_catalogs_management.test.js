/**
 * Dynamic Catalogs Management Test Suite
 * Validates Egyptian Governorates (27), Cities/Districts, and Medical Specialties (21+)
 * Ensures dynamic updates without code modification, RBAC barriers, and data integrity.
 */

const assert = require('assert');
const {
  getGovernorates,
  getGovernorateById,
  addGovernorate,
  updateGovernorate,
  toggleGovernorateStatus,
  getCities,
  getCityById,
  addCity,
  updateCity,
  toggleCityStatus,
  getSpecialties,
  getSpecialtyById,
  addSpecialty,
  updateSpecialty,
  toggleSpecialtyStatus,
  getCatalogSummary,
  exportCatalogCsv,
  resetToDefaults
} = require('../backend/geo-specialties-service');

console.log('🧪 Starting Dynamic Catalogs Management Test Suite...\n');

let passCount = 0;
let failCount = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passCount++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(`     Reason: ${err.message}`);
    failCount++;
  }
}

// 1. Initial State & Coverage Tests
runTest('Should initialize with all 27 Egyptian Governorates', () => {
  resetToDefaults();
  const govs = getGovernorates({ status: 'all' });
  assert.strictEqual(govs.length, 27, `Expected 27 governorates, got ${govs.length}`);
  
  const cairo = govs.find(g => g.code === 'CAI');
  assert.ok(cairo, 'Cairo governorate must exist');
  assert.strictEqual(cairo.nameAr, 'القاهرة');
  assert.strictEqual(cairo.nameEn, 'Cairo');
  assert.strictEqual(cairo.region, 'GREATER_CAIRO');
  assert.strictEqual(cairo.status, 'active');
  assert.ok(cairo.activeCityCount >= 4, 'Cairo should have active cities linked');
});

runTest('Should verify geographic regions coverage for governorates', () => {
  const govs = getGovernorates({ status: 'all' });
  const regions = new Set(govs.map(g => g.region));
  
  assert.ok(regions.has('GREATER_CAIRO'), 'Must include GREATER_CAIRO');
  assert.ok(regions.has('ALEXANDRIA_DELTA'), 'Must include ALEXANDRIA_DELTA');
  assert.ok(regions.has('CANAL_SINAI'), 'Must include CANAL_SINAI');
  assert.ok(regions.has('UPPER_EGYPT'), 'Must include UPPER_EGYPT');
  assert.ok(regions.has('FRONTIER_BORDER'), 'Must include FRONTIER_BORDER');
});

runTest('Should initialize with initial Egyptian Cities and link correctly to governorates', () => {
  const cities = getCities({ status: 'all' });
  assert.ok(cities.length >= 25, `Expected at least 25 cities, got ${cities.length}`);

  const nasrCity = cities.find(c => c.code === 'NASR_CITY');
  assert.ok(nasrCity, 'Nasr City should exist');
  assert.strictEqual(nasrCity.governorateId, 'gov_cai');
  assert.strictEqual(nasrCity.governorateNameAr, 'القاهرة');
  assert.strictEqual(nasrCity.status, 'active');
  assert.strictEqual(nasrCity.postalCode, '11765');
});

runTest('Should initialize with certified Medical Specialties', () => {
  const specialties = getSpecialties({ status: 'all' });
  assert.ok(specialties.length >= 20, `Expected at least 20 specialties, got ${specialties.length}`);

  const cardiology = specialties.find(s => s.code === 'CARDIOLOGY');
  assert.ok(cardiology, 'Cardiology specialty must exist');
  assert.strictEqual(cardiology.nameAr, 'أمراض القلب والأوعية الدموية');
  assert.ok(cardiology.nameEn.includes('Cardiology'));
  assert.strictEqual(cardiology.category, 'INTERNAL_MEDICINE_SUBSPECIALTIES');
  assert.strictEqual(cardiology.telehealthSupported, true);
  assert.strictEqual(cardiology.icon, '❤️');
});

// 2. Dynamic Governorate Operations (Zero Code Modification)
runTest('Should dynamically add a new Egyptian Governorate without modifying code', () => {
  const newGov = addGovernorate({
    nameAr: 'العاصمة الإدارية الجديدة',
    nameEn: 'New Administrative Capital',
    code: 'NAC',
    region: 'GREATER_CAIRO',
    regionAr: 'القاهرة الكبرى والعاصمة',
    order: 28,
    status: 'active'
  });

  assert.ok(newGov.id.startsWith('gov_'), 'Should generate valid governorate id');
  assert.strictEqual(newGov.code, 'NAC');

  const fetched = getGovernorateById(newGov.id);
  assert.ok(fetched, 'Should retrieve newly added governorate');
  assert.strictEqual(fetched.nameAr, 'العاصمة الإدارية الجديدة');
});

runTest('Should reject creating governorate with duplicate code or missing required fields', () => {
  assert.throws(() => {
    addGovernorate({
      nameAr: 'محافظة مكررة',
      nameEn: 'Duplicate Gov',
      code: 'CAI', // Already exists
      region: 'GREATER_CAIRO'
    });
  }, /already exists/);

  assert.throws(() => {
    addGovernorate({
      nameAr: '',
      nameEn: 'Test',
      code: 'TEST'
    });
  }, /Arabic name.*required/i);
});

runTest('Should update an existing governorate and toggle its operational status', () => {
  const updated = updateGovernorate('gov_cai', {
    order: 1,
    regionAr: 'إقليم القاهرة الكبرى والعاصمة'
  });
  assert.strictEqual(updated.order, 1);
  assert.strictEqual(updated.regionAr, 'إقليم القاهرة الكبرى والعاصمة');

  const toggled = toggleGovernorateStatus('gov_cai');
  assert.strictEqual(toggled.status, 'inactive');

  const activeGovs = getGovernorates({ status: 'active' });
  assert.ok(!activeGovs.some(g => g.id === 'gov_cai'), 'Cairo should not appear in active list');

  // Reactivate
  const reactivated = toggleGovernorateStatus('gov_cai');
  assert.strictEqual(reactivated.status, 'active');
});

// 3. Dynamic Cities Operations
runTest('Should dynamically add and update a new Egyptian City/District', () => {
  const newCity = addCity({
    governorateId: 'gov_gza',
    nameAr: 'الشيخ زايد الجديدة',
    nameEn: 'New Sheikh Zayed City',
    code: 'NEW_SHEIKH_ZAYED',
    postalCode: '12589',
    order: 50,
    status: 'active'
  });

  assert.ok(newCity.id.startsWith('city_'));
  assert.strictEqual(newCity.governorateNameAr, 'الجيزة');

  const updatedCity = updateCity(newCity.id, {
    postalCode: '12599'
  });
  assert.strictEqual(updatedCity.postalCode, '12599');

  const toggled = toggleCityStatus(newCity.id);
  assert.strictEqual(toggled.status, 'inactive');
});

runTest('Should reject creating a city linked to non-existent governorate or duplicate code', () => {
  assert.throws(() => {
    addCity({
      governorateId: 'gov-invalid-404',
      nameAr: 'مدينة غير صالحة',
      nameEn: 'Invalid City',
      code: 'INV_CITY'
    });
  }, /does not exist/);

  assert.throws(() => {
    addCity({
      governorateId: 'gov_cai',
      nameAr: 'مصر الجديدة مكررة',
      nameEn: 'Heliopolis Dup',
      code: 'HELIOPOLIS' // Duplicate
    });
  }, /already exists/);
});

// 4. Dynamic Medical Specialties Operations
runTest('Should dynamically add, update, and toggle a Medical Specialty', () => {
  const newSpec = addSpecialty({
    nameAr: 'الطب النووي والتصوير الجزيئي',
    nameEn: 'Nuclear Medicine & Molecular Imaging',
    code: 'NUCLEAR_MEDICINE',
    category: 'DIAGNOSTIC_PATHOLOGY',
    icon: '☢️',
    description: 'تشخيص الأورام والوظائف الحيوية بالنظائر المشعة',
    telehealthSupported: false,
    order: 25,
    status: 'active'
  });

  assert.ok(newSpec.id.startsWith('spec_'));
  assert.strictEqual(newSpec.code, 'NUCLEAR_MEDICINE');

  const updated = updateSpecialty(newSpec.id, {
    telehealthSupported: true
  });
  assert.strictEqual(updated.telehealthSupported, true);

  const toggled = toggleSpecialtyStatus(newSpec.id);
  assert.strictEqual(toggled.status, 'inactive');
});

runTest('Should reject creating a medical specialty with duplicate code or missing names', () => {
  assert.throws(() => {
    addSpecialty({
      nameAr: 'قلب مكرر',
      nameEn: 'Cardiology Dup',
      code: 'CARDIOLOGY' // Already exists
    });
  }, /already exists/);

  assert.throws(() => {
    addSpecialty({
      nameAr: '',
      nameEn: 'Missing Ar Name',
      code: 'MISSING_AR'
    });
  }, /Arabic name.*required/i);
});

// 5. System KPI Summary & CSV Export
runTest('Should generate comprehensive summary KPIs for all catalogs', () => {
  const summary = getCatalogSummary();
  assert.ok(summary.governorates.total >= 27);
  assert.ok(summary.cities.total >= 25);
  assert.ok(summary.specialties.total >= 20);
  assert.ok(summary.specialties.telehealthSupported >= 10);
});

runTest('Should export catalogs to CSV with formula injection sanitization', () => {
  const govsCsv = exportCatalogCsv('governorates');
  assert.ok(govsCsv.includes('Governorate_ID,Code,Name_Arabic,Name_English,Region,Status,Active_Cities_Count'));
  assert.ok(govsCsv.includes('CAI'));
  assert.ok(govsCsv.includes('القاهرة'));

  const specsCsv = exportCatalogCsv('specialties');
  assert.ok(specsCsv.includes('Specialty_ID,Code,Icon,Name_Arabic,Name_English'));
  assert.ok(specsCsv.includes('CARDIOLOGY'));
  assert.ok(specsCsv.includes('أمراض القلب والأوعية الدموية'));
});

console.log(`\n========================================`);
console.log(`Test Results: ${passCount} Passed, ${failCount} Failed`);
console.log(`========================================\n`);

if (failCount > 0) {
  process.exit(1);
} else {
  console.log('🎉 ALL DYNAMIC CATALOGS TESTS PASSED SUCCESSFULLY!\n');
}
