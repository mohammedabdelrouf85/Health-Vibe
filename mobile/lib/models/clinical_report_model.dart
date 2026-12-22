class ClinicalReportModel {
  final String reportReference; // e.g. "HV-REP-89_NUITV"
  final String caseId;
  final String patientName;
  final String? patientAge;
  final String doctorName;
  final String doctorLicense;
  final String diagnosis;
  final String recommendations;
  final String prescriptions;
  final double? oxygenLevel;
  final int? respiratoryRate;
  final double? temperature;
  final int? pulse;
  final String? breathingDifficulty;
  final String? coughLevel;
  final String? chestPain;
  final String? symptomDuration;
  final String? symptomProgression;
  final String? asthmaCopd;
  final String? recentInfection;
  final String? patientNotes;
  final String followUpTimeline;
  final String emergencyHotline;
  final bool isClinicianApproved;
  final List<String> actionSteps;
  final DateTime approvedAt;
  final String? verificationUrl;

  ClinicalReportModel({
    required this.reportReference,
    required this.caseId,
    required this.patientName,
    this.patientAge,
    required this.doctorName,
    required this.doctorLicense,
    required this.diagnosis,
    required this.recommendations,
    required this.prescriptions,
    this.oxygenLevel,
    this.respiratoryRate,
    this.temperature,
    this.pulse,
    this.breathingDifficulty,
    this.coughLevel,
    this.chestPain,
    this.symptomDuration,
    this.symptomProgression,
    this.asthmaCopd,
    this.recentInfection,
    this.patientNotes,
    this.followUpTimeline = 'خلال 48 إلى 72 ساعة (48-72h)',
    this.emergencyHotline = '937 / 911',
    this.isClinicianApproved = true,
    this.actionSteps = const [
      'ابدأ الخطة العلاجية والدوائية اليوم',
      'سجل القياسات الحيوية اليومية في التطبيق',
      'طبق بروتوكول الترطيب والراحة والنوم المرتفع',
      'احجز موعد إعادة التقييم السريري خلال 48-72 ساعة',
    ],
    DateTime? approvedAt,
    this.verificationUrl,
  }) : approvedAt = approvedAt ?? DateTime.now();

  factory ClinicalReportModel.fromJson(Map<String, dynamic> json) {
    final report = json['report'] as Map<String, dynamic>? ?? json;
    final doctor = report['doctor'] as Map<String, dynamic>? ?? {};
    final vitals = (report['vitals'] as Map<String, dynamic>?) ?? (json['vitals'] as Map<String, dynamic>?) ?? {};
    final symptoms = (report['symptoms'] as Map<String, dynamic>?) ?? (json['symptoms'] as Map<String, dynamic>?) ?? {};

    return ClinicalReportModel(
      reportReference: report['reportReference']?.toString() ??
          report['reference']?.toString() ??
          'HV-REP-${json['caseId'] ?? "GEN"}',
      caseId: json['caseId']?.toString() ?? report['caseId']?.toString() ?? '',
      patientName: json['patientName']?.toString() ?? report['patientName']?.toString() ?? '',
      patientAge: json['patientAge']?.toString() ?? report['patientAge']?.toString(),
      doctorName: doctor['name']?.toString() ??
          report['doctorName']?.toString() ??
          report['attendingDoctor']?.toString() ??
          'د. منى سامي',
      doctorLicense: doctor['license']?.toString() ??
          report['doctorLicense']?.toString() ??
          'HV-MD-LIC-20491',
      diagnosis: report['diagnosis']?.toString() ??
          report['certifiedDiagnosis']?.toString() ??
          'فحص سريري تنفسي مستقر مع توصيات للمتابعة',
      recommendations: report['recommendations']?.toString() ??
          'الراحة التامة، ترطيب مجرى التنفس، ومراقبة تشبع الأكسجين يومياً.',
      prescriptions: report['prescriptions']?.toString() ??
          report['prescribedRx']?.toString() ??
          'Salbutamol Inhaler (عند اللزوم)',
      oxygenLevel: (vitals['oxygenLevel'] as num?)?.toDouble() ??
          (vitals['spO2'] as num?)?.toDouble() ??
          (vitals['spo2'] as num?)?.toDouble() ??
          (report['oxygenLevel'] as num?)?.toDouble(),
      respiratoryRate: (vitals['respiratoryRate'] as num?)?.toInt() ??
          (vitals['rr'] as num?)?.toInt() ??
          (report['respiratoryRate'] as num?)?.toInt(),
      temperature: (vitals['temperature'] as num?)?.toDouble() ??
          (vitals['temp'] as num?)?.toDouble() ??
          (report['temperature'] as num?)?.toDouble(),
      pulse: (vitals['pulse'] as num?)?.toInt() ??
          (vitals['heartRate'] as num?)?.toInt() ??
          (report['pulse'] as num?)?.toInt(),
      breathingDifficulty: symptoms['breathingDifficulty']?.toString() ??
          symptoms['dyspnea']?.toString() ??
          report['breathingDifficulty']?.toString(),
      coughLevel: symptoms['coughLevel']?.toString() ??
          symptoms['cough']?.toString() ??
          report['coughLevel']?.toString(),
      chestPain: symptoms['chestPain']?.toString() ??
          report['chestPain']?.toString(),
      symptomDuration: symptoms['duration']?.toString() ??
          report['duration']?.toString() ??
          report['symptomDuration']?.toString(),
      symptomProgression: symptoms['progression']?.toString() ??
          report['progression']?.toString(),
      asthmaCopd: report['asthmaCopd']?.toString() ??
          symptoms['asthmaCopd']?.toString(),
      recentInfection: report['infection']?.toString() ??
          report['recentInfection']?.toString() ??
          symptoms['infection']?.toString(),
      patientNotes: report['patientNotes']?.toString() ??
          report['notes']?.toString(),
      followUpTimeline: report['followUpTime']?.toString() ??
          report['nextFollowUp']?.toString() ??
          'خلال 48 إلى 72 ساعة (48-72h)',
      emergencyHotline: report['emergencyHotline']?.toString() ?? '937 / 911',
      isClinicianApproved: report['doctorReviewed'] != false && report['status'] != 'pending',
      approvedAt: report['approvedAt'] != null
          ? DateTime.tryParse(report['approvedAt'].toString()) ?? DateTime.now()
          : DateTime.now(),
      verificationUrl: report['verificationUrl']?.toString() ??
          '/api/reports/verify/${report['reportReference'] ?? json['caseId']}',
    );
  }

  Map<String, dynamic> toJson() => {
    'reportReference': reportReference,
    'caseId': caseId,
    'patientName': patientName,
    'doctorName': doctorName,
    'doctorLicense': doctorLicense,
    'diagnosis': diagnosis,
    'recommendations': recommendations,
    'prescriptions': prescriptions,
    'oxygenLevel': oxygenLevel,
    'respiratoryRate': respiratoryRate,
    'temperature': temperature,
    'pulse': pulse,
    'breathingDifficulty': breathingDifficulty,
    'coughLevel': coughLevel,
    'chestPain': chestPain,
    'symptomDuration': symptomDuration,
    'symptomProgression': symptomProgression,
    'asthmaCopd': asthmaCopd,
    'recentInfection': recentInfection,
    'patientNotes': patientNotes,
    'followUpTimeline': followUpTimeline,
    'emergencyHotline': emergencyHotline,
    'isClinicianApproved': isClinicianApproved,
    'actionSteps': actionSteps,
    'approvedAt': approvedAt.toIso8601String(),
    'verificationUrl': verificationUrl,
  };
}
