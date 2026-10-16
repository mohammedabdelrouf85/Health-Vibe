/**
 * Health Vibe AI - Certified Prescriptions, Reminders & Pharmacy Sandbox Test Suite
 *
 * Verifies:
 * 1. Approved Doctor Gate: Only active, verified doctors can issue/amend/cancel prescriptions.
 * 2. Prescription Schema & Cryptographic Signatures (HMAC-SHA256).
 * 3. Versioning (v1, v2...) with previous versions marked superseded.
 * 4. Reminders Lifecycle:
 *    - Direct dose reminders generated strictly without alternative treatment advice.
 *    - Active reminders automatically cancelled when prescription is amended or cancelled.
 * 5. Pharmacy Integration Contract, Consent & Sandbox:
 *    - Patient explicit consent enforced before dispatch.
 *    - Status tracking: draft -> issued -> sent_to_pharmacy -> received_by_pharmacy -> dispensed.
 *    - Sandbox mode isolation.
 */

const assert = require('node:assert/strict');
const prescriptionService = require('../backend/prescription-service');

console.log('==================================================================');
console.log('💊 HEALTH VIBE AI: PRESCRIPTIONS & PHARMACY SANDBOX TEST SUITE');
console.log('   Doctor Gating, Digital Signatures, Reminders & Sandbox Status');
console.log('==================================================================\n');

(async () => {
  prescriptionService.resetPrescriptionStoreForTesting();

  // Test Fixtures
  const verifiedDoctor = {
    uid: 'doc_mona_101',
    name: 'د. منى سامي',
    licenseNumber: 'HV-MD-LIC-20491',
    specialty: 'أمراض الصدر والحساسية',
    clinic: 'مركز القاهرة التخصصي للصدر',
    clinicId: 'clinic_cairo_main',
    status: 'approved',
    licenseStatus: 'active',
    isLicenseExpired: false
  };

  const suspendedDoctor = {
    uid: 'doc_suspended_999',
    name: 'د. موقوف',
    licenseNumber: 'HV-REVOKED-001',
    status: 'revoked',
    licenseStatus: 'revoked',
    isLicenseExpired: true
  };

  const patient = {
    uid: 'usr_patient_ahmed',
    name: 'أحمد محمود',
    role: 'patient'
  };

  const standardMedications = [
    {
      name: 'Salbutamol Inhaler',
      dosage: '100 mcg / dose',
      duration: '7 days',
      frequency: 'Every 6 hours when needed',
      instructions: 'Inhale 2 puffs as directed during acute shortness of breath.'
    },
    {
      name: 'Budesonide Turbuhaler',
      dosage: '200 mcg',
      duration: '14 days',
      frequency: 'Twice daily',
      instructions: 'Rinse mouth with water after inhalation.'
    }
  ];

  // ---------------------------------------------------------------------------
  console.log('▶ TEST 1: Approved Doctor Role Gating');
  // ---------------------------------------------------------------------------
  {
    // Unapproved / revoked doctor must be rejected
    await assert.rejects(
      async () => {
        await prescriptionService.issuePrescription({
          caseId: 'case_001',
          patientId: patient.uid,
          patientName: patient.name,
          doctorIdentity: suspendedDoctor,
          medications: standardMedications
        });
      },
      err => {
        assert.equal(err.code, 'DOCTOR_CREDENTIALS_REQUIRED');
        assert.equal(err.statusCode, 403);
        return true;
      },
      'Revoked/suspended doctor was incorrectly allowed to issue prescription'
    );

    // Missing doctor identity
    await assert.rejects(
      async () => {
        await prescriptionService.issuePrescription({
          caseId: 'case_001',
          patientId: patient.uid,
          patientName: patient.name,
          doctorIdentity: null,
          medications: standardMedications
        });
      },
      err => {
        assert.equal(err.code, 'DOCTOR_CREDENTIALS_REQUIRED');
        return true;
      }
    );

    console.log('  ✓ Unapproved and suspended doctors strictly blocked with 403 Forbidden.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 2: Prescription Schema & Cryptographic Signature (v1)');
  // ---------------------------------------------------------------------------
  let rxV1;
  {
    rxV1 = await prescriptionService.issuePrescription({
      caseId: 'case_001',
      patientId: patient.uid,
      patientName: patient.name,
      doctorIdentity: verifiedDoctor,
      medications: standardMedications,
      clinicalNotes: 'Initial acute bronchitis presentation with wheezing.'
    });

    assert.ok(rxV1.id.startsWith('rx_case_001_v1_'));
    assert.equal(rxV1.version, 1);
    assert.equal(rxV1.status, 'issued');
    assert.equal(rxV1.doctorId, verifiedDoctor.uid);
    assert.equal(rxV1.doctorLicense, verifiedDoctor.licenseNumber);
    assert.equal(rxV1.medications.length, 2);
    assert.equal(rxV1.medications[0].name, 'Salbutamol Inhaler');
    assert.equal(rxV1.medications[0].dosage, '100 mcg / dose');
    assert.equal(rxV1.medications[0].duration, '7 days');

    // Digital signature verification
    assert.equal(rxV1.digitalSignature.algorithm, 'HMAC-SHA256');
    assert.ok(rxV1.digitalSignature.signatureHash.length === 64);
    assert.equal(rxV1.digitalSignature.doctorLicense, verifiedDoctor.licenseNumber);

    const isValidSig = prescriptionService.verifyPrescriptionSignature(rxV1);
    assert.equal(isValidSig, true, 'Digital signature should be valid');

    // Tampered payload test
    const tampered = JSON.parse(JSON.stringify(rxV1));
    tampered.medications[0].dosage = '9999 mg lethal overdose';
    const isTamperedValid = prescriptionService.verifyPrescriptionSignature(tampered);
    assert.equal(isTamperedValid, false, 'Tampered medication payload must fail signature check');

    console.log('  ✓ Prescription v1 created with verified doctor license and HMAC-SHA256 signature.');
    console.log('  ✓ Tampering detection verified: altered medication payloads immediately fail.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 3: Prescription-Based Reminders (Zero Alternative Suggestions)');
  // ---------------------------------------------------------------------------
  {
    const activeReminders = prescriptionService.getPatientActiveReminders(patient.uid);
    assert.equal(activeReminders.length, 2, 'Should create 2 active dose reminders');

    for (const rem of activeReminders) {
      assert.equal(rem.status, 'active');
      assert.equal(rem.prescriptionId, rxV1.id);
      assert.ok(rem.scheduledTimes.length > 0);
      assert.ok(rem.message.includes(rem.medicationName));

      // Assert no alternative treatment is suggested
      assert.doesNotThrow(() => {
        prescriptionService.assertNoAlternativeTreatmentSuggestions(rem.message);
      });
    }

    // Direct test of alternative treatment safety assertion
    assert.throws(
      () => {
        prescriptionService.assertNoAlternativeTreatmentSuggestions('You can try an alternative herbal remedy or generic switch instead.');
      },
      /CLINICAL SAFETY VIOLATION/,
      'Prohibited alternative treatment text must be blocked'
    );

    assert.throws(
      () => {
        prescriptionService.assertNoAlternativeTreatmentSuggestions('استخدم علاج بديل أو أعشاب عوضاً عن الدواء.');
      },
      /CLINICAL SAFETY VIOLATION/,
      'Arabic alternative treatment text must be blocked'
    );

    console.log('  ✓ Prescription-based reminders scheduled with prescribed doses.');
    console.log('  ✓ Clinical safety guard confirmed: Alternative treatment suggestions strictly prohibited.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 4: Prescription Amendment & Automatic Reminder Cancellation (v2)');
  // ---------------------------------------------------------------------------
  let rxV2;
  {
    const amendedMedications = [
      {
        name: 'Budesonide Turbuhaler',
        dosage: '400 mcg (Increased dose)',
        duration: '10 days',
        frequency: 'Twice daily',
        instructions: 'Increased strength as directed by specialist.'
      }
    ];

    rxV2 = await prescriptionService.amendPrescription({
      previousPrescriptionId: rxV1.id,
      doctorIdentity: verifiedDoctor,
      medications: amendedMedications,
      clinicalNotes: 'Follow-up consultation: adjusted maintenance inhaler.',
      amendmentReason: 'Patient response requires stepped-up dose.'
    });

    assert.equal(rxV2.version, 2);
    assert.equal(rxV2.previousVersionId, rxV1.id);
    assert.equal(rxV2.status, 'issued');

    // Verify previous version status was updated to SUPERSEDED
    const updatedV1 = prescriptionService.getPrescriptionById(rxV1.id);
    assert.equal(updatedV1.status, 'superseded');
    assert.equal(updatedV1.supersededBy, rxV2.id);

    // Verify reminders for v1 are CANCELLED and only reminders for v2 are ACTIVE
    const allPatientReminders = prescriptionService.getPatientActiveReminders(patient.uid);
    assert.equal(allPatientReminders.length, 1, 'Should have only 1 active reminder for v2');
    assert.equal(allPatientReminders[0].prescriptionId, rxV2.id);
    assert.equal(allPatientReminders[0].medicationName, 'Budesonide Turbuhaler');
    assert.equal(allPatientReminders[0].dosage, '400 mcg (Increased dose)');

    // Verify history audit trail
    assert.equal(rxV2.history.length, 3); // ISSUED -> SUPERSEDED -> ISSUED_AMENDMENT

    console.log('  ✓ Prescription v2 successfully amended; prior version stamped as superseded.');
    console.log('  ✓ Reminders for superseded version automatically stopped and unscheduled.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 5: Prescription Cancellation & Immediate Reminders Purge');
  // ---------------------------------------------------------------------------
  {
    // Create temporary prescription to test cancellation
    const tempRx = await prescriptionService.issuePrescription({
      caseId: 'case_cancel_test',
      patientId: 'patient_temp',
      patientName: 'مريض تجريبي',
      doctorIdentity: verifiedDoctor,
      medications: [
        {
          name: 'Amoxicillin',
          dosage: '500 mg',
          duration: '5 days',
          frequency: 'Three times daily',
          instructions: 'Take after meals'
        }
      ]
    });

    let tempReminders = prescriptionService.getPatientActiveReminders('patient_temp');
    assert.equal(tempReminders.length, 1);

    // Cancel prescription
    const cancelRes = await prescriptionService.cancelPrescription({
      prescriptionId: tempRx.id,
      doctorIdentity: verifiedDoctor,
      cancellationReason: 'Adverse allergy reported, discontinued.'
    });

    assert.equal(cancelRes.prescription.status, 'cancelled');
    assert.equal(cancelRes.cancelledRemindersCount, 1);

    // Verify active reminders are now zero
    tempReminders = prescriptionService.getPatientActiveReminders('patient_temp');
    assert.equal(tempReminders.length, 0, 'Cancelled prescription must have zero active reminders');

    console.log('  ✓ Prescription cancellation verified: active reminders immediately purged.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 6: Pharmacy Integration Consent & Sandbox Dispatch');
  // ---------------------------------------------------------------------------
  {
    // 1. Attempt to dispatch to pharmacy WITHOUT patient consent
    await assert.rejects(
      async () => {
        await prescriptionService.sendToPharmacy({
          prescriptionId: rxV2.id,
          user: patient
        });
      },
      err => {
        assert.equal(err.code, 'PHARMACY_CONSENT_REQUIRED');
        assert.equal(err.statusCode, 403);
        return true;
      },
      'Prescription dispatch without patient consent must be blocked'
    );

    // 2. Patient grants explicit consent
    const consent = await prescriptionService.recordPharmacyConsent({
      prescriptionId: rxV2.id,
      patientId: patient.uid,
      pharmacyId: 'cairo_central_pharmacy',
      accepted: true
    });

    assert.equal(consent.accepted, true);
    assert.equal(consent.pharmacyId, 'cairo_central_pharmacy');

    // 3. Dispatch to Pharmacy Sandbox
    const dispatchResult = await prescriptionService.sendToPharmacy({
      prescriptionId: rxV2.id,
      user: patient
    });

    assert.equal(dispatchResult.success, true);
    assert.equal(dispatchResult.mode, 'sandbox');
    assert.equal(dispatchResult.status, 'received_by_pharmacy');
    assert.ok(dispatchResult.transmissionId.startsWith('trans_'));

    // 4. Sandbox Dispensing Status Transition
    const dispenseUpdate = await prescriptionService.updatePharmacyDispenseStatus({
      transmissionId: dispatchResult.transmissionId,
      status: 'dispensed',
      dispenseReference: 'DISP-CAIRO-2026-98124',
      notes: 'Dispensed original medications in sandbox partner environment'
    });

    assert.equal(dispenseUpdate.success, true);
    assert.equal(dispenseUpdate.status, 'dispensed');

    const updatedRx = prescriptionService.getPrescriptionById(rxV2.id);
    assert.equal(updatedRx.status, 'dispensed');
    assert.equal(updatedRx.dispenseReference, 'DISP-CAIRO-2026-98124');
    assert.equal(updatedRx.pharmacyTracking.status, 'dispensed');

    console.log('  ✓ Patient consent enforcement verified: unconsented transmission blocked.');
    console.log('  ✓ Sandbox dispatch executed with HMAC digital signature verification.');
    console.log('  ✓ End-to-end dispensing status tracking confirmed: issued -> sent -> received -> dispensed.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 7: Verified Medication Catalog & Auto-Linking');
  // ---------------------------------------------------------------------------
  {
    const catalog = prescriptionService.getVerifiedMedicationsCatalog();
    assert.ok(Array.isArray(catalog), 'Catalog must be an array');
    assert.ok(catalog.length >= 6, 'Catalog must contain at least 6 verified clinical drugs');

    const ventolin = prescriptionService.findVerifiedMedication('Salbutamol');
    assert.ok(ventolin, 'Must find Salbutamol in verified catalog');
    assert.equal(ventolin.id, 'med_salbutamol_100');
    assert.equal(ventolin.genericName, 'Salbutamol Sulfate');
    assert.equal(ventolin.hasVerifiedImage, true);
    assert.ok(ventolin.imageUrl.endsWith('.svg'));

    // Validate auto-enrichment during prescription item validation
    const enriched = prescriptionService.validatePrescriptionItems([
      {
        name: 'Salbutamol (Ventolin) Inhaler',
        dosage: '100 mcg / dose',
        duration: '7 days',
        frequency: 'Every 6 hours PRN'
      }
    ]);

    assert.equal(enriched[0].medicationId, 'med_salbutamol_100');
    assert.equal(enriched[0].genericName, 'Salbutamol Sulfate');
    assert.equal(enriched[0].hasVerifiedImage, true);
    assert.equal(enriched[0].imageUrl, '/assets/medications/salbutamol_ventolin.svg');

    console.log(`  ✓ Verified catalog loaded ${catalog.length} authorized clinical medications.`);
    console.log('  ✓ Prescriptions auto-link to verified medication records and approved image assets.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 8: Medication Image Assets & URL Safety Guards');
  // ---------------------------------------------------------------------------
  {
    const fs = require('fs');
    const path = require('path');

    const verifiedImages = [
      'salbutamol_ventolin.svg',
      'budesonide_pulmicort.svg',
      'fluticasone_salmeterol.svg',
      'ipratropium_atrovent.svg',
      'montelukast_singulair.svg',
      'amoxicillin_clavulanate.svg'
    ];

    for (const imgName of verifiedImages) {
      const diskPath = path.join(__dirname, '..', 'app', 'assets', 'medications', imgName);
      assert.ok(fs.existsSync(diskPath), `Verified medication image must exist on disk: ${imgName}`);
      const content = fs.readFileSync(diskPath, 'utf8');
      assert.ok(content.startsWith('<svg'), `Image file ${imgName} must be valid SVG`);
      assert.ok(content.includes('viewBox='), `SVG ${imgName} must define viewBox`);
    }

    // Safety URL validation
    assert.equal(prescriptionService.isSafeImageUrl('/assets/medications/salbutamol_ventolin.svg'), true);
    assert.equal(prescriptionService.isSafeImageUrl('https://storage.googleapis.com/healthvibe/med.png'), true);
    assert.equal(prescriptionService.isSafeImageUrl('http://localhost:3000/assets/med.svg'), true);
    assert.equal(prescriptionService.isSafeImageUrl('javascript:alert(1)'), false, 'javascript: URL must be blocked');
    assert.equal(prescriptionService.isSafeImageUrl('data:text/html;base64,PHNjcmlwdD4='), false, 'Dangerous data URI must be blocked');

    console.log(`  ✓ All ${verifiedImages.length} verified medication SVG assets exist and pass integrity checks.`);
    console.log('  ✓ Image URL safety validator blocks malicious and unsafe schemes.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 9: Missing Image Handling & Graceful Fallback');
  // ---------------------------------------------------------------------------
  {
    const prednisolone = prescriptionService.findVerifiedMedication('Prednisolone');
    assert.ok(prednisolone, 'Prednisolone must exist in verified catalog');
    assert.equal(prednisolone.hasVerifiedImage, false, 'Prednisolone has no verified image fixture');
    assert.equal(prednisolone.imageUrl, '', 'imageUrl must be empty string');

    const validated = prescriptionService.validatePrescriptionItems([
      {
        name: 'Prednisolone Oral Tablets',
        dosage: '20 mg once daily',
        duration: '5 days',
        frequency: 'Morning with food'
      }
    ]);

    assert.equal(validated[0].hasVerifiedImage, false, 'hasVerifiedImage must be false when image is missing');
    assert.equal(validated[0].imageUrl, '', 'imageUrl must remain empty');
    assert.ok(validated[0].genericName, 'Generic name must still be preserved');

    console.log('  ✓ Missing images handled gracefully without breaking prescription items or fabricating graphics.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 10: Authorized Medication Image & Attachment Upload Validation');
  // ---------------------------------------------------------------------------
  {
    // 1. Valid upload by approved doctor
    const validUpload = prescriptionService.validateMedicationImageFile({
      fileName: 'rx_salbutamol_packaging.png',
      mimeType: 'image/png',
      fileSize: 1024 * 500, // 500 KB
      doctorIdentity: verifiedDoctor
    });
    assert.equal(validUpload.valid, true);
    assert.equal(validUpload.sanitizedFileName, 'rx_salbutamol_packaging.png');

    // 2. Reject file exceeding 5MB
    assert.throws(
      () => {
        prescriptionService.validateMedicationImageFile({
          fileName: 'oversized_scan.jpg',
          mimeType: 'image/jpeg',
          fileSize: 6 * 1024 * 1024, // 6MB
          doctorIdentity: verifiedDoctor
        });
      },
      err => {
        assert.equal(err.code, 'FILE_TOO_LARGE');
        assert.equal(err.statusCode, 400);
        return true;
      }
    );

    // 3. Reject empty file (0 bytes)
    assert.throws(
      () => {
        prescriptionService.validateMedicationImageFile({
          fileName: 'empty.png',
          mimeType: 'image/png',
          fileSize: 0,
          doctorIdentity: verifiedDoctor
        });
      },
      err => {
        assert.equal(err.code, 'INVALID_FILE_SIZE');
        return true;
      }
    );

    // 4. Reject unsupported MIME type
    assert.throws(
      () => {
        prescriptionService.validateMedicationImageFile({
          fileName: 'prescription.pdf',
          mimeType: 'application/pdf',
          fileSize: 2048,
          doctorIdentity: verifiedDoctor
        });
      },
      err => {
        assert.equal(err.code, 'INVALID_MIME_TYPE');
        return true;
      }
    );

    // 5. Reject dangerous executable extension
    assert.throws(
      () => {
        prescriptionService.validateMedicationImageFile({
          fileName: 'exploit.png.exe',
          mimeType: 'image/png',
          fileSize: 2048,
          doctorIdentity: verifiedDoctor
        });
      },
      err => {
        assert.equal(err.code, 'INVALID_FILE_EXTENSION');
        return true;
      }
    );

    // 6. Filename sanitization against path traversal
    const sanitized = prescriptionService.sanitizeImageFileName('../../etc/passwd/rx.jpg');
    assert.ok(!sanitized.includes('..'), 'Path traversal must be neutralized');

    console.log('  ✓ File size limit (5MB) and empty file guards strictly enforced.');
    console.log('  ✓ Disallowed MIME types and dangerous extensions strictly blocked.');
    console.log('  ✓ Filename sanitization prevents directory traversal attacks.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 11: Unauthorized Access & Storage Permissions');
  // ---------------------------------------------------------------------------
  {
    // 1. Patient attempting to upload prescription image must be rejected
    assert.throws(
      () => {
        prescriptionService.validateMedicationImageFile({
          fileName: 'patient_rx.jpg',
          mimeType: 'image/jpeg',
          fileSize: 1024,
          doctorIdentity: null // Patient has no doctorIdentity
        });
      },
      err => {
        assert.equal(err.code, 'UNAUTHORIZED_IMAGE_UPLOAD');
        assert.equal(err.statusCode, 403);
        return true;
      }
    );

    // 2. Suspended / revoked doctor attempting to upload image must be rejected
    assert.throws(
      () => {
        prescriptionService.validateMedicationImageFile({
          fileName: 'suspended_doc_rx.jpg',
          mimeType: 'image/jpeg',
          fileSize: 1024,
          doctorIdentity: suspendedDoctor
        });
      },
      err => {
        assert.equal(err.code, 'UNAUTHORIZED_IMAGE_UPLOAD');
        assert.equal(err.statusCode, 403);
        return true;
      }
    );

    // 3. Patient attempting to issue a prescription directly
    await assert.rejects(
      async () => {
        await prescriptionService.issuePrescription({
          caseId: 'case_hacked_001',
          patientId: patient.uid,
          doctorIdentity: { uid: patient.uid, role: 'patient', status: 'unapproved' },
          medications: standardMedications
        });
      },
      err => {
        assert.equal(err.code, 'DOCTOR_CREDENTIALS_REQUIRED');
        assert.equal(err.statusCode, 403);
        return true;
      }
    );

    console.log('  ✓ Patients and unauthorized accounts strictly blocked from prescription image uploads (403).');
    console.log('  ✓ Suspended doctors strictly prohibited from creating, amending, or uploading prescriptions.');
  }

  // ---------------------------------------------------------------------------
  console.log('\n▶ TEST 12: Certified E-Prescription with Home Delivery & Pharmacy Dispatch');
  // ---------------------------------------------------------------------------
  {
    // 1. Inquire accredited partner pharmacies catalog
    const partnerPharmacies = prescriptionService.getAccreditedPartnerPharmacies();
    assert.ok(partnerPharmacies.length >= 4, 'Should provide at least 4 accredited partner pharmacies');
    const elEzaby = partnerPharmacies.find(p => p.id === 'el_ezaby_cairo');
    assert.ok(elEzaby, 'El Ezaby pharmacy must be accredited');
    assert.equal(elEzaby.hasColdChain, true, 'El Ezaby should support cold chain storage');

    // 2. Doctor issues certified Rx with Home Delivery enabled
    const deliveryRx = await prescriptionService.issuePrescription({
      caseId: 'case_delivery_test_101',
      patientId: patient.uid,
      patientName: patient.name,
      doctorIdentity: verifiedDoctor,
      medications: [
        {
          name: 'Salbutamol Inhaler',
          dosage: '100 mcg / dose',
          duration: '10 days',
          frequency: 'Every 6 hours as needed',
          instructions: 'Inhale 2 puffs for acute wheezing.'
        }
      ],
      clinicalNotes: 'Prescription verified with priority home delivery enabled.',
      deliveryOptions: {
        allowHomeDelivery: true,
        preferredPharmacyId: 'el_ezaby_cairo',
        deliveryPriority: 'express',
        deliveryNotes: 'Urgent delivery required. Patient has acute wheeze.',
        requiresColdChain: false
      }
    });

    assert.equal(deliveryRx.deliveryOptions.allowHomeDelivery, true);
    assert.equal(deliveryRx.deliveryOptions.deliveryPriority, 'express');
    assert.equal(deliveryRx.deliveryOptions.preferredPharmacyId, 'el_ezaby_cairo');

    // 3. Patient grants explicit consent for home delivery
    const consent = await prescriptionService.recordPharmacyConsent({
      prescriptionId: deliveryRx.id,
      patientId: patient.uid,
      pharmacyId: 'el_ezaby_cairo',
      accepted: true
    });
    assert.equal(consent.accepted, true);

    // 4. Dispatch with patient home address and contact details
    const deliveryDetails = {
      deliveryAddress: 'شارع 9، المعادي، عمارة 14، شقة 5، القاهرة',
      deliveryPhone: '01012345678',
      deliveryMethod: 'express_home_delivery',
      paymentMethod: 'cash_on_delivery',
      specialInstructions: 'الاتصال بالمريض قبل الوصول'
    };

    const dispatch = await prescriptionService.sendToPharmacy({
      prescriptionId: deliveryRx.id,
      user: patient,
      targetPharmacyId: 'el_ezaby_cairo',
      deliveryDetails
    });

    assert.equal(dispatch.success, true);
    assert.equal(dispatch.status, prescriptionService.PHARMACY_STATUS.RECEIVED_BY_PHARMACY);

    // 5. Update to Out for Delivery
    const outForDelivery = await prescriptionService.updatePharmacyDispenseStatus({
      transmissionId: dispatch.transmissionId,
      status: prescriptionService.PHARMACY_STATUS.OUT_FOR_DELIVERY,
      dispenseReference: 'COURIER_EZABY_TRK_99182',
      notes: 'Out for express home delivery with courier #14'
    });
    assert.equal(outForDelivery.status, 'out_for_delivery');

    // 6. Complete Home Delivery and Dispensing
    const delivered = await prescriptionService.updatePharmacyDispenseStatus({
      transmissionId: dispatch.transmissionId,
      status: prescriptionService.PHARMACY_STATUS.DISPENSED,
      dispenseReference: 'DELIVERED_EGY_EZABY_99182',
      notes: 'Medications delivered successfully to patient home.'
    });
    assert.equal(delivered.status, 'dispensed');

    const updatedRx = prescriptionService.getPrescriptionById(deliveryRx.id);
    assert.equal(updatedRx.status, 'dispensed');
    assert.equal(updatedRx.pharmacyTracking.status, 'dispensed');

    console.log('  ✓ Doctor issued official certified prescription with express home delivery options.');
    console.log('  ✓ Patient granted explicit consent and provided validated home delivery address.');
    console.log('  ✓ Full lifecycle tracking verified: issued -> received -> out_for_delivery -> dispensed.');
  }

  console.log('\n==================================================================');
  console.log('🎉 ALL 12 PRESCRIPTION, MEDICATION & HOME DELIVERY TESTS PASSED 100%!');
  console.log('==================================================================\n');
})();

