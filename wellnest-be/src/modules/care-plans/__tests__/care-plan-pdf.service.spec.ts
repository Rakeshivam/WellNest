import { describe, expect, it } from 'vitest';
import { CarePlanPdfService } from '../care-plan-pdf.service';

describe('CarePlanPdfService', () => {
  it('generates a valid PDF binary honoring caregiver Hide-Meds boundaries', async () => {
    const pdfService = new CarePlanPdfService();

    const fullPdf = await pdfService.generateCarePlanSummaryPdf({
      facilityName: 'Lotus Medical Center',
      emergencyPhone: '108',
      afterHoursRoute: '24/7 Duty Surgical Registrar',
      pathway: 'Post-Appendectomy Recovery',
      versionNumber: 2,
      verificationState: 'CLINICIAN_CONFIRMED',
      authorName: 'Dr. Meera Shah',
      authorRole: 'CLINICIAN',
      publishedAtIso: '2026-12-09T10:30:00Z',
      reasonForVisitApproved: 'Routine post-op wound recovery and oral hydration plan.',
      instructions: [
        {
          category: 'WOUND_CARE',
          approvedText: 'Keep dressing clean and dry for 48 hours.',
          sourceRef: 'Discharge Packet p.2',
        },
      ],
      warningSigns: [
        {
          approvedText: 'Fever above 38.5 C or redness spreading around incision',
          actionText: 'Call clinic triage desk immediately',
          contactRoute: '080-4110-1080',
        },
      ],
      includeMedications: true,
      medications: [
        {
          name: 'Paracetamol',
          strength: '500 mg',
          dose: '1 tablet',
          frequency: 'Every 8 hours after food',
          reconciliationAction: 'CONTINUE',
          verificationState: 'VERIFIED',
        },
      ],
      followUps: [],
    });

    expect(fullPdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(fullPdf.length).toBeGreaterThan(1000);

    const hiddenMedsPdf = await pdfService.generateCarePlanSummaryPdf({
      facilityName: 'Lotus Medical Center',
      emergencyPhone: '108',
      afterHoursRoute: '24/7 Duty Surgical Registrar',
      pathway: 'Post-Appendectomy Recovery',
      versionNumber: 2,
      verificationState: 'CLINICIAN_CONFIRMED',
      authorName: 'Dr. Meera Shah',
      authorRole: 'CLINICIAN',
      publishedAtIso: '2026-12-09T10:30:00Z',
      reasonForVisitApproved: 'Routine post-op wound recovery and oral hydration plan.',
      instructions: [],
      warningSigns: [],
      includeMedications: false,
      medications: [
        {
          name: 'ConfidentialSensitiveDrugXYZ',
          verificationState: 'VERIFIED',
        },
      ],
      followUps: [],
    });

    expect(hiddenMedsPdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(hiddenMedsPdf.toString('latin1')).not.toContain('ConfidentialSensitiveDrugXYZ');
  });
});
