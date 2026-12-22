import 'package:flutter_test/flutter_test.dart';
import 'package:health_vibe_mobile/models/clinical_report_model.dart';
import 'package:health_vibe_mobile/models/case_status_model.dart';

void main() {
  group('Clinical Report & Physician Provenance Tests', () {
    test('Parses certified doctor credentials and report integrity data', () {
      final reportJson = {
        'caseId': 'case_1790939832789_nuitv',
        'report': {
          'reference': 'HV-REP-89_NUITV',
          'doctor': {
            'name': 'د. منى سامي',
            'license': 'TEST-LICENSE-20491',
          },
          'diagnosis': 'تشخيص سجله الطبيب بعد المراجعة السريرية',
          'recommendations': 'متابعة تشبع الأكسجين يومياً واستخدام البخاخ عند اللزوم',
          'prescriptions': 'Salbutamol Inhaler 100mcg',
          'approvedAt': '2026-10-02T10:00:00.000Z',
          'verificationUrl': '/api/reports/verify/HV-REP-89_NUITV',
        },
        'patientName': 'طارق محمود',
        'patientAge': '38',
      };

      final report = ClinicalReportModel.fromJson(reportJson);

      expect(report.caseId, equals('case_1790939832789_nuitv'));
      expect(report.reportReference, equals('HV-REP-89_NUITV'));
      expect(report.doctorName, equals('د. منى سامي'));
      expect(report.doctorLicense, equals('TEST-LICENSE-20491'));
      expect(report.patientName, equals('طارق محمود'));
      expect(report.diagnosis, contains('تشخيص سجله الطبيب'));
      expect(report.verificationUrl, contains('/api/reports/verify/'));
    });

    test('Parses NuvoAir Medical vitals and symptoms accurately', () {
      final nuvoairJson = {
        'caseId': 'case_nuvoair_test_01',
        'report': {
          'reference': 'HV-REP-NUVOAIR-99',
          'doctor': {
            'name': 'د. سارة المنصور',
            'license': 'MOH-DOC-99214',
          },
          'vitals': {
            'spO2': 94,
            'respiratoryRate': 22,
            'temperature': 38.1,
            'pulse': 84,
          },
          'symptoms': {
            'breathingDifficulty': 'moderate',
            'coughLevel': 'mild',
            'chestPain': 'none',
            'duration': '3 days',
            'progression': 'Exertional dyspnea with nocturnal cough',
          },
          'diagnosis': 'التهاب شعبي حاد مع نقص أكسجة طفيف',
          'recommendations': 'مراقبة تشبع الأكسجين وجلسات استنشاق',
          'prescriptions': 'Salbutamol + Budesonide Inhaler',
        },
        'patientName': 'عمر المنشاوي',
      };

      final report = ClinicalReportModel.fromJson(nuvoairJson);

      expect(report.oxygenLevel, equals(94.0));
      expect(report.respiratoryRate, equals(22));
      expect(report.temperature, equals(38.1));
      expect(report.pulse, equals(84));
      expect(report.breathingDifficulty, equals('moderate'));
      expect(report.coughLevel, equals('mild'));
      expect(report.chestPain, equals('none'));
      expect(report.symptomDuration, equals('3 days'));
      expect(report.symptomProgression, contains('Exertional dyspnea'));
    });

    test('CaseStatusHelper maps lifecycle states to appropriate keys and icons', () {
      expect(CaseStatusHelper.fromString('pending'), equals(CaseStatusType.pending));
      expect(CaseStatusHelper.fromString('under_review'), equals(CaseStatusType.underReview));
      expect(CaseStatusHelper.fromString('approved'), equals(CaseStatusType.approved));
      expect(CaseStatusHelper.fromString('needs_followup'), equals(CaseStatusType.needsFollowup));
      expect(CaseStatusHelper.fromString('closed'), equals(CaseStatusType.closed));

      expect(CaseStatusHelper.toKey(CaseStatusType.approved), equals('status_approved'));
      expect(CaseStatusHelper.toKey(CaseStatusType.pending), equals('status_pending'));
    });

    test('Parses K Health Care Plan follow-up timeline, approval status, and 4 action steps', () {
      final khealthJson = {
        'caseId': 'case_khealth_mobile_01',
        'report': {
          'reference': 'HV-REP-KHEALTH-01',
          'doctor': {
            'name': 'د. سارة العتيبي',
            'license': 'SCFHS-784291',
          },
          'followUpTime': 'خلال 48 إلى 72 ساعة',
          'emergencyHotline': '937 / 911',
          'doctorReviewed': true,
          'diagnosis': 'التهاب قصبات هوائية حاد',
          'recommendations': 'الالتزام بالخطة الدوائية ومراقبة الأكسجين',
          'prescriptions': 'Salbutamol 100mcg',
        },
        'patientName': 'فهد الشمري',
      };

      final report = ClinicalReportModel.fromJson(khealthJson);
      expect(report.isClinicianApproved, isTrue);
      expect(report.followUpTimeline, contains('48'));
      expect(report.emergencyHotline, contains('937'));
      expect(report.actionSteps.length, equals(4));
    });
  });
}

