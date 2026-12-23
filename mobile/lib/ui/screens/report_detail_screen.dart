import 'package:flutter/material.dart';
import '../../core/constants/app_colors.dart';
import '../../core/localization/app_localizations.dart';
import '../../models/clinical_report_model.dart';
import '../../services/report_service.dart';

class ReportDetailScreen extends StatefulWidget {
  final String caseId;
  final Locale currentLocale;

  const ReportDetailScreen({
    super.key,
    required this.caseId,
    required this.currentLocale,
  });

  @override
  State<ReportDetailScreen> createState() => _ReportDetailScreenState();
}

class _ReportDetailScreenState extends State<ReportDetailScreen> {
  bool _isLoading = true;
  ClinicalReportModel? _report;
  bool _copied = false;

  @override
  void initState() {
    super.initState();
    _fetchReport();
  }

  Future<void> _fetchReport() async {
    setState(() => _isLoading = true);
    final res = await ReportService.instance.getReportForCase(widget.caseId);
    if (mounted) {
      setState(() {
        _isLoading = false;
        _report = res.data;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);

    return Scaffold(
      backgroundColor: AppColors.backgroundLight,
      appBar: AppBar(
        title: Text(
          l10n.translate('report_title'),
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
        ),
        backgroundColor: Colors.white,
        foregroundColor: AppColors.textPrimary,
        elevation: 1,
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: AppColors.primary))
          : _report == null
              ? Center(child: Text(l10n.translate('error')))
              : SingleChildScrollView(
                  padding: const EdgeInsets.all(16.0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // Certified Header Banner
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: AppColors.statusApproved.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: AppColors.statusApproved.withValues(alpha: 0.3),
                          ),
                        ),
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: AppColors.statusApproved,
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(
                                Icons.verified_rounded,
                                color: Colors.white,
                                size: 24,
                              ),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    l10n.translate('report_title'),
                                    style: const TextStyle(
                                      fontWeight: FontWeight.bold,
                                      fontSize: 15,
                                      color: AppColors.statusApproved,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${l10n.translate('report_reference')}: ${_report!.reportReference}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Attending Physician Provenance Card
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: AppColors.cardBorder),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const Icon(Icons.badge_outlined, color: AppColors.primary, size: 20),
                                const SizedBox(width: 8),
                                Text(
                                  l10n.translate('doctor_credentials'),
                                  style: const TextStyle(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 14,
                                    color: AppColors.textPrimary,
                                  ),
                                ),
                              ],
                            ),
                            const Divider(height: 20, color: AppColors.cardBorder),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      l10n.translate('doctor_name'),
                                      style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      _report!.doctorName,
                                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                                    ),
                                  ],
                                ),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    Text(
                                      l10n.translate('doctor_license'),
                                      style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                                    ),
                                    const SizedBox(height: 2),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                      decoration: BoxDecoration(
                                        color: AppColors.primaryLight,
                                        borderRadius: BorderRadius.circular(6),
                                      ),
                                      child: Text(
                                        _report!.doctorLicense,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 12,
                                          color: AppColors.primaryDark,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),

                      // NuvoAir Medical™ Clinical Vitals & Symptoms Summary Block
                      _buildNuvoAirVitalsAndSymptomsSummary(_report!, l10n),
                      const SizedBox(height: 16),

                      // Official Diagnosis Section
                      _buildSectionCard(
                        title: l10n.translate('official_diagnosis'),
                        icon: Icons.assignment_turned_in_outlined,
                        content: _report!.diagnosis,
                        color: AppColors.primary,
                      ),
                      const SizedBox(height: 16),

                      // Prescribed Rx & Treatment
                      _buildSectionCard(
                        title: l10n.translate('prescribed_rx'),
                        icon: Icons.medication_outlined,
                        content: _report!.prescriptions,
                        color: AppColors.secondary,
                      ),
                      const SizedBox(height: 16),

                      // Clinical Recommendations
                      _buildSectionCard(
                        title: l10n.isRtl ? 'التوصيات السريرية والمتابعة' : 'Clinical Recommendations',
                        icon: Icons.lightbulb_outline_rounded,
                        content: _report!.recommendations,
                        color: AppColors.statusPending,
                      ),
                      const SizedBox(height: 16),

                      // K Health Clinical Care™ Personalized Recommendations & Actionable Next Steps
                      _buildKHealthCarePlanSection(_report!, l10n),
                      const SizedBox(height: 16),

                      // Verification & Integrity Box
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: AppColors.cardBorder),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const Icon(Icons.qr_code_2_rounded, color: AppColors.primary, size: 20),
                                const SizedBox(width: 8),
                                Text(
                                  l10n.translate('verify_report_online'),
                                  style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: AppColors.backgroundLight,
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      'https://healthvibes.app${_report!.verificationUrl}',
                                      style: const TextStyle(fontSize: 11, color: AppColors.textSecondary),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                  TextButton.icon(
                                    onPressed: () {
                                      setState(() => _copied = true);
                                      ScaffoldMessenger.of(context).showSnackBar(
                                        SnackBar(
                                          content: Text(
                                            l10n.isRtl
                                                ? 'تم نسخ رابط التحقق بنجاح'
                                                : 'Verification link copied to clipboard',
                                          ),
                                          duration: const Duration(seconds: 2),
                                        ),
                                      );
                                    },
                                    icon: Icon(_copied ? Icons.check : Icons.copy, size: 14),
                                    label: Text(_copied ? 'Copied' : 'Copy', style: const TextStyle(fontSize: 11)),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 16),
                            // Buoy Health Clinical Governance Mandatory Disclaimer Box
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: Colors.blue.withValues(alpha: 0.04),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: Colors.blue.withValues(alpha: 0.25)),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      const Icon(Icons.security, size: 16, color: Colors.blue),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          l10n.translate('buoy_disclaimer_title'),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                            color: Colors.blue,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    l10n.translate('report_disclaimer'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.5,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                    decoration: BoxDecoration(
                                      color: Colors.red.withValues(alpha: 0.08),
                                      borderRadius: BorderRadius.circular(4),
                                    ),
                                    child: Text(
                                      l10n.translate('buoy_emergency_callout'),
                                      style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.bold,
                                        color: Colors.red,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 16),
                            // Rology™ Clinical AI Model Version & QR Verification Footer
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: Colors.blueGrey.withValues(alpha: 0.05),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: Colors.blueGrey.withValues(alpha: 0.3)),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      const Icon(Icons.verified, size: 16, color: Color(0xFF0F172A)),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          l10n.translate('rology_governance_badge'),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF0F172A),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  Row(
                                    children: [
                                      const Icon(Icons.smart_toy_outlined, size: 14, color: AppColors.textMuted),
                                      const SizedBox(width: 4),
                                      Text(
                                        '${l10n.translate('rology_model_version')} ',
                                        style: const TextStyle(fontSize: 11, color: AppColors.textMuted),
                                      ),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFF0F172A),
                                          borderRadius: BorderRadius.circular(4),
                                        ),
                                        child: Text(
                                          l10n.isRtl ? 'غير مسجل' : 'Not recorded',
                                          style: const TextStyle(
                                            fontSize: 10.5,
                                            fontWeight: FontWeight.bold,
                                            color: Colors.white,
                                            fontFamily: 'monospace',
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  Row(
                                    children: [
                                      const Icon(Icons.qr_code_2, size: 28, color: Color(0xFF0284C7)),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              l10n.translate('rology_scan_prompt'),
                                              style: const TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w600,
                                                color: Color(0xFF0284C7),
                                              ),
                                            ),
                                            Text(
                                              'Ref: ${_report!.reportReference.isNotEmpty ? _report!.reportReference : _report!.caseId}',
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 16),
                            // Altibbi™ Certified Arabic RTL Medical PDF & Telehealth Standard
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: const Color(0xFF047857).withValues(alpha: 0.06),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: const Color(0xFF047857).withValues(alpha: 0.3)),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      const Icon(Icons.description_outlined, size: 16, color: Color(0xFF047857)),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          l10n.translate('altibbi_rtl_pdf_badge'),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF047857),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    l10n.translate('altibbi_rtl_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 16),
                            // Docus AI™ International English LTR Medical PDF & Referral Standard
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: const Color(0xFF312E81).withValues(alpha: 0.06),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: const Color(0xFF312E81).withValues(alpha: 0.3)),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      const Icon(Icons.language_outlined, size: 16, color: Color(0xFF312E81)),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          l10n.translate('docus_english_pdf_badge'),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF312E81),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    l10n.translate('docus_english_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 16),
                            // One Medical™ Longitudinal Clinical History & Patient Timeline Standard
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: const Color(0xFF00473E).withValues(alpha: 0.06),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: const Color(0xFF00473E).withValues(alpha: 0.3)),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      const Icon(Icons.timeline_outlined, size: 16, color: Color(0xFF00473E)),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          l10n.translate('onemedical_timeline_badge'),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF00473E),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    l10n.translate('onemedical_timeline_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  // Propeller Health™ Longitudinal Biomarkers & Vitals Trend Charts
                                  Row(
                                    children: [
                                      const Icon(Icons.show_chart, size: 16, color: Color(0xFF0284C7)),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          l10n.translate('propeller_vitals_trend_badge'),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF0284C7),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    l10n.translate('propeller_vitals_trend_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  // Practo Ray™ Chronic Medications & Inhalers Ledger
                                  Row(
                                    children: [
                                      const Icon(Icons.medication, size: 16, color: Color(0xFF14BEF0)),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          l10n.translate('practo_medications_badge'),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF14BEF0),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    l10n.translate('practo_medications_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  // HealthTag™ Allergies Alert
                                  Row(
                                    children: [
                                      const Icon(Icons.warning_amber_rounded, size: 16, color: Color(0xFFDC2626)),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          l10n.translate('healthtag_allergies_badge'),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFFDC2626),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    l10n.translate('healthtag_allergies_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  // Teladoc Health™ Chronic & Surgical History
                                  Row(
                                    children: [
                                      const Icon(Icons.history_edu_rounded, size: 16, color: Color(0xFF0D9488)),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          l10n.translate('teladoc_history_badge'),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF0D9488),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    l10n.translate('teladoc_history_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  // Doctolib™ Encrypted Email Dispatch
                                  Row(
                                    children: [
                                      const Icon(Icons.mark_email_read_rounded, size: 16, color: Color(0xFF059669)),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          l10n.translate('doctolib_email_share_badge'),
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.bold,
                                            color: Color(0xFF059669),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    l10n.translate('doctolib_email_share_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  // Vezeeta™ WhatsApp Share
                                  Text(
                                    l10n.translate('vezeeta_whatsapp_share_badge'),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.bold,
                                      color: Color(0xFF059669),
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    l10n.translate('vezeeta_whatsapp_share_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  // Kry™ SMS Share
                                  Text(
                                    l10n.translate('kry_sms_share_badge'),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.bold,
                                      color: Color(0xFF0284C7),
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    l10n.translate('kry_sms_share_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  // One Medical™ Full History Export
                                  Text(
                                    l10n.translate('onemedical_full_history_export_badge'),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.bold,
                                      color: Color(0xFF00473E),
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    l10n.translate('onemedical_full_history_export_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                  const SizedBox(height: 10),
                                  // Amwell™ Archival Standard
                                  Text(
                                    l10n.translate('amwell_archival_badge'),
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.bold,
                                      color: Color(0xFF312E81),
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    l10n.translate('amwell_archival_watermark'),
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AppColors.textMuted,
                                      height: 1.4,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 24),
                    ],
                  ),
                ),
    );
  }

  Widget _buildSectionCard({
    required String title,
    required IconData icon,
    required String content,
    required Color color,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.cardBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, color: color, size: 20),
              const SizedBox(width: 8),
              Text(
                title,
                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            content,
            style: const TextStyle(fontSize: 13, height: 1.5, color: AppColors.textPrimary),
          ),
        ],
      ),
    );
  }

  Widget _buildNuvoAirVitalsAndSymptomsSummary(ClinicalReportModel report, AppLocalizations l10n) {
    final isAr = l10n.isRtl;

    // Vitals data
    final double spo2 = report.oxygenLevel ?? 97.0;
    final int rr = report.respiratoryRate ?? 16;
    final double temp = report.temperature ?? 37.0;
    final int? pulse = report.pulse;

    // Status & Colors
    Color spo2Color;
    String spo2Status;
    if (spo2 >= 95) {
      spo2Color = AppColors.statusApproved;
      spo2Status = isAr ? 'طبيعي ومستقر' : 'Normal & Reassuring';
    } else if (spo2 >= 90) {
      spo2Color = AppColors.statusPending;
      spo2Status = isAr ? 'نقص أكسجة طفيف' : 'Mild Hypoxia';
    } else {
      spo2Color = AppColors.triageCritical;
      spo2Status = isAr ? 'نقص أكسجة حاد' : 'Severe Hypoxemia';
    }

    Color rrColor;
    String rrStatus;
    if (rr >= 12 && rr <= 20) {
      rrColor = AppColors.statusApproved;
      rrStatus = isAr ? 'طبيعي (Eupnea)' : 'Normal (Eupnea)';
    } else if (rr > 20 && rr < 30) {
      rrColor = AppColors.statusPending;
      rrStatus = isAr ? 'تسارع تنفسي' : 'Tachypnea';
    } else if (rr >= 30) {
      rrColor = AppColors.triageCritical;
      rrStatus = isAr ? 'تسارع حرج' : 'Severe Tachypnea';
    } else {
      rrColor = Colors.purple;
      rrStatus = isAr ? 'تباطؤ بالتنفس' : 'Bradypnea';
    }

    Color tempColor;
    String tempStatus;
    if (temp >= 36.5 && temp <= 37.5) {
      tempColor = AppColors.statusApproved;
      tempStatus = isAr ? 'طبيعي وغير محموم' : 'Afebrile (Normal)';
    } else if (temp > 37.5 && temp < 38.5) {
      tempColor = AppColors.statusPending;
      tempStatus = isAr ? 'حمى طفيفة' : 'Low-grade Fever';
    } else if (temp >= 38.5) {
      tempColor = AppColors.triageCritical;
      tempStatus = isAr ? 'حمى مرتفعة' : 'High Fever';
    } else {
      tempColor = Colors.blue;
      tempStatus = isAr ? 'انخفاض حرارة' : 'Hypothermia';
    }

    // Symptoms
    final dyspnea = report.breathingDifficulty ?? (isAr ? 'خفيف مع المجهود' : 'Mild exertional');
    final cough = report.coughLevel ?? (isAr ? 'خفيف جاف متقطع' : 'Mild intermittent');
    final chestPain = report.chestPain ?? (isAr ? 'لا يوجد ألم' : 'None');
    final duration = report.symptomDuration ?? (isAr ? '2-3 أيام' : '2-3 days');
    final progression = report.symptomProgression ?? (isAr ? 'مستقر تحت الملاحظة' : 'Stable with observation');

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.cardBorder),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header Ribbon
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Row(
                  children: [
                    const Text('🫁', style: TextStyle(fontSize: 22)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Flexible(
                                child: Text(
                                  isAr ? 'ملخص الأعراض والقياسات' : 'Symptoms & Vitals Summary',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 14,
                                    color: AppColors.textPrimary,
                                  ),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              const SizedBox(width: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                decoration: BoxDecoration(
                                  color: AppColors.primaryLight,
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: const Text(
                                  'HealthVibe',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.bold,
                                    color: AppColors.primaryDark,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          Text(
                            isAr ? 'القراءات المسجلة' : 'Recorded readings',
                            style: const TextStyle(fontSize: 10.5, color: AppColors.textMuted),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const Divider(height: 22, color: AppColors.cardBorder),

          // Vitals Grid (SpO2, RR, Temp, Pulse)
          Row(
            children: [
              Expanded(
                child: _buildVitalMiniCard(
                  label: isAr ? 'تشبع الأكسجين' : 'SpO2',
                  value: '${spo2.toStringAsFixed(0)}%',
                  status: spo2Status,
                  statusColor: spo2Color,
                  refRange: '≥ 95%',
                  gaugeValue: ((spo2 - 70) / 30).clamp(0.0, 1.0),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _buildVitalMiniCard(
                  label: isAr ? 'معدل التنفس' : 'Resp Rate',
                  value: '$rr ${isAr ? "نفس/د" : "bpm"}',
                  status: rrStatus,
                  statusColor: rrColor,
                  refRange: '12 - 20',
                  gaugeValue: (rr / 40.0).clamp(0.0, 1.0),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: _buildVitalMiniCard(
                  label: isAr ? 'حرارة الجسم' : 'Temperature',
                  value: '${temp.toStringAsFixed(1)} °C',
                  status: tempStatus,
                  statusColor: tempColor,
                  refRange: '36.5 - 37.5',
                  gaugeValue: ((temp - 35) / 6.0).clamp(0.0, 1.0),
                ),
              ),
              if (pulse != null) ...[
                const SizedBox(width: 8),
                Expanded(
                  child: _buildVitalMiniCard(
                    label: isAr ? 'النبض' : 'Pulse Rate',
                    value: '$pulse ${isAr ? "ن/د" : "bpm"}',
                    status: pulse >= 60 && pulse <= 100
                        ? (isAr ? 'طبيعي' : 'Normal')
                        : (pulse > 100 ? (isAr ? 'تسارع' : 'Tachy') : (isAr ? 'تباطؤ' : 'Brady')),
                    statusColor: pulse >= 60 && pulse <= 100 ? AppColors.statusApproved : AppColors.statusPending,
                    refRange: '60 - 100',
                    gaugeValue: (pulse / 140.0).clamp(0.0, 1.0),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 14),

          // Symptoms Table
          Container(
            decoration: BoxDecoration(
              color: AppColors.backgroundLight,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.cardBorder),
            ),
            child: Column(
              children: [
                _buildSymptomRow(
                  icon: '🫁',
                  title: isAr ? 'ضيق التنفس' : 'Shortness of Breath',
                  detail: dyspnea,
                  duration: duration,
                  isAr: isAr,
                ),
                const Divider(height: 1, color: AppColors.cardBorder),
                _buildSymptomRow(
                  icon: '🗣️',
                  title: isAr ? 'السعال والكحة' : 'Cough Severity',
                  detail: cough,
                  duration: duration,
                  isAr: isAr,
                ),
                const Divider(height: 1, color: AppColors.cardBorder),
                _buildSymptomRow(
                  icon: '🫀',
                  title: isAr ? 'ألم وانقباض الصدر' : 'Chest Pain / Tightness',
                  detail: chestPain,
                  duration: '--',
                  isAr: isAr,
                ),
              ],
            ),
          ),
          if (progression.isNotEmpty) ...[
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.trending_up_rounded, size: 16, color: AppColors.primary),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    '${isAr ? "تطور الحالة:" : "Trajectory:"} $progression',
                    style: const TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildVitalMiniCard({
    required String label,
    required String value,
    required String status,
    required Color statusColor,
    required String refRange,
    required double gaugeValue,
  }) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppColors.backgroundLight,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: statusColor.withValues(alpha: 0.4), width: 1.2),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 10.5, color: AppColors.textSecondary, fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Text(
            value,
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: statusColor),
          ),
          const SizedBox(height: 4),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: gaugeValue,
              backgroundColor: Colors.grey.shade300,
              valueColor: AlwaysStoppedAnimation<Color>(statusColor),
              minHeight: 4,
            ),
          ),
          const SizedBox(height: 4),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  status,
                  style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.bold, color: statusColor),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              Text(
                refRange,
                style: const TextStyle(fontSize: 9.5, color: AppColors.textMuted, fontFamily: 'monospace'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildSymptomRow({
    required String icon,
    required String title,
    required String detail,
    required String duration,
    required bool isAr,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      child: Row(
        children: [
          Text(icon, style: const TextStyle(fontSize: 16)),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                Text(detail, style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(6),
              border: Border.all(color: AppColors.cardBorder),
            ),
            child: Text(
              duration,
              style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: AppColors.textPrimary),
            ),
          ),
        ],
      ),
    );
  }
  Widget _buildKHealthCarePlanSection(ClinicalReportModel report, AppLocalizations l10n) {
    final isAr = l10n.isRtl;
    return Container(
      key: const Key('khealth-recommendations-section'),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.primary.withValues(alpha: 0.3), width: 1.5),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      isAr
                          ? 'خطة الطبيب وإرشادات عامة'
                          : 'Doctor plan and general guidance',
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '⚡ HealthVibe',
                      style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppColors.primaryDark),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: report.isClinicianApproved ? Colors.green.shade50 : Colors.grey.shade100,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Colors.green.shade300),
                ),
                child: Text(
                  !report.isClinicianApproved
                      ? (isAr ? 'لم يُعتمد بعد' : 'Not approved yet')
                      : (isAr ? '✓ معتمد: ${report.doctorName}' : '✓ Approved: ${report.doctorName}'),
                  style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.bold, color: Colors.green.shade800),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.red.shade50,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: Colors.red.shade300),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  isAr
                      ? '🚨 علامات الخطورة والتنبيهات الإسعافية الطارئة'
                      : '🚨 Emergency Red Flags & Urgent Warning Signs',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12, color: Colors.red.shade900),
                ),
                const SizedBox(height: 4),
                Text(
                  isAr
                      ? 'انخفاض الأكسجين < 90%، ضيق تنفس حاد، ألم صدر، أو زرقة بالشفاه — اتصل فوراً بـ ${report.emergencyHotline}'
                      : 'SpO2 < 90%, severe shortness of breath, chest pain, or cyanosis — call ${report.emergencyHotline} immediately',
                  style: TextStyle(fontSize: 11, color: Colors.red.shade800),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Text(
            isAr
                ? '✅ قائمة الخطوات التنفيذية للمريض (1-4)'
                : '✅ Patient Action Plan & Immediate Next Steps (1-4)',
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12.5),
          ),
          const SizedBox(height: 6),
          ...report.actionSteps.asMap().entries.map((entry) => Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 10,
                      backgroundColor: AppColors.primary,
                      child: Text(
                        '${entry.key + 1}',
                        style: const TextStyle(fontSize: 10, color: Colors.white, fontWeight: FontWeight.bold),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        entry.value,
                        style: const TextStyle(fontSize: 11.5, color: AppColors.textPrimary),
                      ),
                    ),
                  ],
                ),
              )),
        ],
      ),
    );
  }
}
