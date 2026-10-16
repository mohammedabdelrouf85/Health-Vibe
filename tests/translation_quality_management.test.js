/**
 * tests/translation_quality_management.test.js
 * 
 * Comprehensive Test Suite for Medical Translation & Linguistic Quality Pre-Publication Governance
 * Verifies that 100% of patient-facing medical texts pass dual linguistic and clinical review.
 */

const assert = require('assert');
const {
  TRANSLATION_STATUSES,
  CLINICAL_RISK_LEVELS,
  TRANSLATION_CATEGORIES,
  BASELINE_TRANSLATIONS,
  initializeTranslations,
  resetToBaseline,
  validateTextQuality,
  getAllTranslationItems,
  getTranslationItemById,
  getPublishedPatientText,
  submitNewTextForReview,
  updateTranslationItem,
  approveLinguisticReview,
  approveClinicalReview,
  rejectTranslationItem,
  publishTranslationItem,
  getQualitySummary,
  exportTranslationCatalogCsv,
  escapeCsvValue,
  generateTranslationIntegritySignature
} = require('../backend/translation-quality-service');

console.log('🧪 Starting Medical Translation Quality & Pre-Publication Governance Test Suite...\n');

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

// 1. Baseline Catalog & Integrity Tests
runTest('Should initialize with baseline bilingual medical catalog (at least 12 items)', () => {
  resetToBaseline();
  const items = getAllTranslationItems();
  assert.ok(items.length >= 12, `Expected at least 12 baseline items, found ${items.length}`);

  const chestPain = items.find(i => i.contextKey === 'triage.chest_pain_red_flag');
  assert.ok(chestPain, 'Chest pain red flag emergency text must exist');
  assert.strictEqual(chestPain.category, 'CLINICAL_TRIAGE');
  assert.strictEqual(chestPain.clinicalRiskLevel, 'HIGH');
  assert.strictEqual(chestPain.status, 'APPROVED_FOR_PUBLICATION');
  assert.strictEqual(chestPain.linguisticApproved, true);
  assert.strictEqual(chestPain.clinicalApproved, true);
});

runTest('Should verify valid categories and clinical risk levels', () => {
  assert.ok(TRANSLATION_CATEGORIES.CLINICAL_TRIAGE, 'CLINICAL_TRIAGE category exists');
  assert.ok(TRANSLATION_CATEGORIES.PATIENT_EDUCATION, 'PATIENT_EDUCATION category exists');
  assert.ok(TRANSLATION_CATEGORIES.MEDICATION_INSTRUCTION, 'MEDICATION_INSTRUCTION category exists');
  assert.ok(TRANSLATION_CATEGORIES.CONSENT_LEGAL, 'CONSENT_LEGAL category exists');

  assert.strictEqual(CLINICAL_RISK_LEVELS.HIGH, 'HIGH');
  assert.strictEqual(CLINICAL_RISK_LEVELS.MEDIUM, 'MEDIUM');
  assert.strictEqual(CLINICAL_RISK_LEVELS.LOW, 'LOW');
});

// 2. Text Quality Validation Engine
runTest('Should validate text quality: reject empty, short, or invalid texts', () => {
  const shortRes = validateTextQuality('ألم', 'Pain');
  assert.strictEqual(shortRes.valid, false, 'Texts under 8 characters should be invalid');

  const emptyRes = validateTextQuality('', 'Some valid text here');
  assert.strictEqual(emptyRes.valid, false, 'Missing Arabic text should be invalid');

  const validRes = validateTextQuality(
    'يرجى تناول الدواء بعد الوجبات مباشرة مع كوب ماء كامل.',
    'Please take the medication immediately after meals with a full glass of water.'
  );
  assert.strictEqual(validRes.valid, true, 'Proper bilingual text should pass validation');
});

// 3. New Submission Workflow & Isolation
runTest('Should submit new medical text and isolate in PENDING_REVIEW state', () => {
  const newItem = submitNewTextForReview({
    contextKey: 'pediatric.dehydration_signs',
    category: 'CLINICAL_TRIAGE',
    locationScreen: 'Pediatric Virtual Clinic',
    clinicalRiskLevel: 'HIGH',
    textAr: 'علامات الجفاف الشديد لدى الرضيع: بكاء بدون دموع، جفاف الحفاض لأكثر من 6 ساعات، والنعاس الشديد. يجب التوجه للطوارئ فوراً.',
    textEn: 'Severe infant dehydration red flags: crying without tears, dry diaper for >6 hours, and excessive lethargy. Emergency care required.',
    targetAudience: 'PEDIATRIC_GUARDIANS'
  });

  assert.ok(newItem.id, 'New item must have an ID');
  assert.strictEqual(newItem.status, 'PENDING_REVIEW');
  assert.strictEqual(newItem.linguisticApproved, false);
  assert.strictEqual(newItem.clinicalApproved, false);

  // Gating check: Must NOT be returned to patients
  const patientLookup = getPublishedPatientText('pediatric.dehydration_signs');
  assert.strictEqual(patientLookup, null, 'Unapproved text must never be accessible to patients');
});

// 4. Segregation of Reviews & Step-by-Step Approval
runTest('Should execute linguistic review approval and update review status', () => {
  const items = getAllTranslationItems({ search: 'pediatric.dehydration_signs' });
  const item = items[0];
  assert.ok(item, 'Item must exist');

  const updated = approveLinguisticReview(item.id, 'linguist_nour@healthvibe.eg', 96, 'الصياغة واضحة وسلامة النحو معتمدة.');
  assert.strictEqual(updated.linguisticApproved, true);
  assert.strictEqual(updated.linguisticScore, 96);
  assert.strictEqual(updated.status, 'LINGUISTIC_APPROVED');
  assert.strictEqual(updated.clinicalApproved, false);

  // Strict publication gate check: throws if clinical approval is missing
  assert.throws(() => {
    publishTranslationItem(item.id, 'admin@healthvibe.eg');
  }, /المراجعة الطبية|اجتياز المراجعة/i, 'Publishing must fail without clinical approval');
});

runTest('Should execute clinical safety approval and achieve publication readiness', () => {
  const items = getAllTranslationItems({ search: 'pediatric.dehydration_signs' });
  const item = items[0];

  const updated = approveClinicalReview(item.id, 'dr_samy_consultant@healthvibe.eg', 99, 'HIGH', 'مطابق لبروتوكول الجفاف للأطفال الصادر عن منظمة الصحة.');
  assert.strictEqual(updated.clinicalApproved, true);
  assert.strictEqual(updated.clinicalSafetyScore, 99);
  assert.strictEqual(updated.linguisticApproved, true);
  assert.strictEqual(updated.status, 'APPROVED_FOR_PUBLICATION');
});

runTest('Should enforce publication gate and enable patient lookup only after publication', () => {
  const items = getAllTranslationItems({ search: 'pediatric.dehydration_signs' });
  const item = items[0];

  const published = publishTranslationItem(item.id, 'super_admin@healthvibe.eg');
  assert.strictEqual(published.status, 'APPROVED_FOR_PUBLICATION');
  assert.ok(published.publishedAt);
  assert.strictEqual(published.publishedBy, 'super_admin@healthvibe.eg');

  // Verify Patient Access
  const patientView = getPublishedPatientText('pediatric.dehydration_signs');
  assert.ok(patientView, 'Patient view must now return the approved text');
  assert.ok(patientView.textAr.includes('علامات الجفاف الشديد'));
  assert.ok(patientView.textEn.includes('Severe infant dehydration'));
});

// 5. Invariant: Modifying Approved Text Invalidates Approvals (Re-review Gating)
runTest('Should invalidate approvals and reset status to PENDING_REVIEW when text is modified', () => {
  const items = getAllTranslationItems({ search: 'pediatric.dehydration_signs' });
  const item = items[0];

  const modified = updateTranslationItem(item.id, {
    textAr: 'علامات الجفاف الشديد المعدلة: قلة التبول وجفاف الفم الشديد.',
    textEn: 'Updated dehydration signs: decreased urination and extreme dry mouth.'
  });

  assert.strictEqual(modified.status, 'PENDING_REVIEW', 'Status must revert to PENDING_REVIEW upon edit');
  assert.strictEqual(modified.linguisticApproved, false, 'Linguistic approval must be revoked');
  assert.strictEqual(modified.clinicalApproved, false, 'Clinical approval must be revoked');

  // Must immediately be revoked from patient lookup
  const patientLookup = getPublishedPatientText('pediatric.dehydration_signs');
  assert.strictEqual(patientLookup, null, 'Modified text must be pulled from patient screens until re-approved');
});

// 6. Rejection Workflow
runTest('Should reject translation item with mandatory reason and revoke approvals', () => {
  const items = getAllTranslationItems({ search: 'pediatric.dehydration_signs' });
  const item = items[0];

  const rejected = rejectTranslationItem(item.id, 'dr_auditor@healthvibe.eg', 'المصطلحات تحتاج تدقيق إضافي لتحديد ساعات الجفاف بدقة.');
  assert.strictEqual(rejected.status, 'REJECTED');
  assert.strictEqual(rejected.rejectionReason, 'المصطلحات تحتاج تدقيق إضافي لتحديد ساعات الجفاف بدقة.');
  assert.strictEqual(rejected.linguisticApproved, false);
  assert.strictEqual(rejected.clinicalApproved, false);
});

// 7. Multi-Criteria Fast Filters
runTest('Should filter items by status, category, clinical risk, and pipeline state', () => {
  resetToBaseline();

  // Status Filter
  const publishedOnly = getAllTranslationItems({ status: 'APPROVED_FOR_PUBLICATION' });
  assert.ok(publishedOnly.length >= 5, `Should find published baseline items, found ${publishedOnly.length}`);
  publishedOnly.forEach(i => assert.strictEqual(i.status, 'APPROVED_FOR_PUBLICATION'));

  // Category Filter
  const triageOnly = getAllTranslationItems({ category: 'CLINICAL_TRIAGE' });
  assert.ok(triageOnly.length >= 2, 'Should find triage category items');
  triageOnly.forEach(i => assert.strictEqual(i.category, 'CLINICAL_TRIAGE'));

  // Risk Level Filter
  const highRiskOnly = getAllTranslationItems({ clinicalRiskLevel: 'HIGH' });
  assert.ok(highRiskOnly.length >= 3, 'Should find high risk items');
  highRiskOnly.forEach(i => assert.strictEqual(i.clinicalRiskLevel, 'HIGH'));

  // Pipeline Filter (ready_to_publish vs needs_linguistic vs fully_published)
  const fullyPublished = getAllTranslationItems({ reviewState: 'fully_published' });
  assert.strictEqual(fullyPublished.length, publishedOnly.length);

  // Search Filter
  const strokeResults = getAllTranslationItems({ search: 'stroke' });
  assert.ok(strokeResults.length >= 1, 'Should find stroke item by search keyword');
  assert.strictEqual(strokeResults[0].contextKey, 'emergency.stroke_fast_protocol');
});

// 8. Formula Injection Sanitization (CWE-1236)
runTest('Should neutralize Excel formula injection characters in CSV exports', () => {
  assert.strictEqual(escapeCsvValue('=1+2'), "\"'=1+2\"");
  assert.strictEqual(escapeCsvValue('+cmd|/C'), "\"'+cmd|/C\"");
  assert.strictEqual(escapeCsvValue('-1234'), "\"'-1234\"");
  assert.strictEqual(escapeCsvValue('@SUM(A1:A10)'), "\"'@SUM(A1:A10)\"");
  assert.strictEqual(escapeCsvValue('Safe Medical Text'), "\"Safe Medical Text\"");

  const csv = exportTranslationCatalogCsv();
  assert.ok(csv.includes('Text_ID,Context_Key,Category'), 'CSV must contain standard headers');
  assert.ok(csv.includes('tx-001'), 'CSV must contain chest pain text row');
});

// 9. KPI Quality Summary & Compliance Rates
runTest('Should generate accurate KPI quality summary metrics', () => {
  resetToBaseline();
  const summary = getQualitySummary();

  assert.ok(summary.totalTexts >= 12, 'Total texts metric verified');
  assert.ok(summary.publishedTexts >= 5, 'Published texts metric verified');
  assert.ok(summary.avgClinicalSafetyScore >= 90, 'High clinical safety score verified');
  assert.ok(summary.avgLinguisticScore >= 90, 'High linguistic score verified');
  assert.ok(summary.riskBreakdown.high >= 3, 'High risk count verified');
  assert.ok(summary.publicationComplianceRate >= 50, 'Compliance rate verified');
});

// 10. Cryptographic Integrity Signatures
runTest('Should generate valid HMAC-SHA256 signature for audit verification', () => {
  const payload = { test: 'translation_safety_audit' };
  const sig1 = generateTranslationIntegritySignature(payload);
  const sig2 = generateTranslationIntegritySignature(payload);

  assert.strictEqual(sig1, sig2, 'HMAC signature must be deterministic for identical payload');
  assert.strictEqual(sig1.length, 64, 'SHA-256 hex digest must be exactly 64 characters');
});

console.log(`\n==================================================`);
console.log(`🎯 Test Summary: ${passCount} Passed, ${failCount} Failed`);
console.log(`==================================================\n`);

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
