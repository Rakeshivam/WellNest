import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';

export interface CarePlanPdfInstructionItem {
  readonly category: string;
  readonly approvedText: string;
  readonly sourceRef: string;
}

export interface CarePlanPdfWarningItem {
  readonly approvedText: string;
  readonly actionText: string;
  readonly contactRoute: string;
}

export interface CarePlanPdfMedicationItem {
  readonly name: string;
  readonly strength?: string;
  readonly dose?: string;
  readonly frequency?: string;
  readonly duration?: string;
  readonly reconciliationAction?: string | null;
  readonly verificationState: string;
}

export interface CarePlanPdfFollowUpItem {
  readonly providerRef: string;
  readonly locationText: string;
  readonly appointmentAt: string | null;
  readonly bookingStatus: string;
  readonly contactInstructions: string;
}

export interface CarePlanPdfInput {
  readonly facilityName: string;
  readonly emergencyPhone: string;
  readonly afterHoursRoute: string;
  readonly pathway: string;
  readonly versionNumber: number;
  readonly verificationState: string;
  readonly authorName: string;
  readonly authorRole: string;
  readonly publishedAtIso: string;
  readonly reasonForVisitApproved: string;
  readonly instructions: readonly CarePlanPdfInstructionItem[];
  readonly warningSigns: readonly CarePlanPdfWarningItem[];
  readonly includeMedications: boolean;
  readonly medications: readonly CarePlanPdfMedicationItem[];
  readonly followUps: readonly CarePlanPdfFollowUpItem[];
}

/**
 * Generates deterministic, printable A4 clinician-confirmed discharge summary
 * PDFs while strictly enforcing caregiver Hide-Meds boundaries.
 */
@Injectable()
export class CarePlanPdfService {
  async generateCarePlanSummaryPdf(input: CarePlanPdfInput): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 44,
        info: {
          Title: `Wellnest Care Plan v${input.versionNumber} - ${input.facilityName}`,
          Author: `${input.authorName} (${input.authorRole})`,
          Subject: 'Hospital Discharge Care Plan Summary',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header bar
      doc
        .rect(44, 40, doc.page.width - 88, 62)
        .fill('#132641');
      doc
        .fillColor('#D9F2E5')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('WELLNEST DISCHARGE CARE PLAN SUMMARY', 58, 52);
      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(16)
        .text(input.facilityName, 58, 68);

      doc.y = 114;

      // Urgent emergency bar
      doc
        .rect(44, doc.y, doc.page.width - 88, 44)
        .fill('#FFF5F6');
      doc
        .fillColor('#96382E')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(
          `URGENT SYMPTOMS: Call ${input.emergencyPhone} immediately. ${input.afterHoursRoute}.`,
          56,
          doc.y + 10,
          { width: doc.page.width - 112 },
        );
      doc.moveDown(1.8);

      // Provenance metadata
      doc
        .fillColor('#235D50')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`Version v${input.versionNumber} · ${input.verificationState}`, 44);
      doc
        .fillColor('#536576')
        .font('Helvetica')
        .fontSize(10)
        .text(
          `Pathway: ${input.pathway}  |  Signed off by: ${input.authorName} (${input.authorRole})  |  Published: ${new Date(input.publishedAtIso).toUTCString()}`,
        );
      doc.moveDown(0.8);

      // Reason for visit
      this.writeSectionTitle(doc, 'Reason for Visit & Overview');
      doc
        .fillColor('#192D44')
        .font('Helvetica')
        .fontSize(10.5)
        .text(input.reasonForVisitApproved, { lineGap: 3 });
      doc.moveDown(0.8);

      // Care instructions
      this.writeSectionTitle(doc, 'Approved Recovery Instructions');
      for (const inst of input.instructions) {
        doc
          .fillColor('#132641')
          .font('Helvetica-Bold')
          .fontSize(10)
          .text(inst.category.replace(/_/g, ' '));
        doc
          .fillColor('#192D44')
          .font('Helvetica')
          .fontSize(10)
          .text(`${inst.approvedText} (Source: ${inst.sourceRef})`, { lineGap: 2 });
        doc.moveDown(0.4);
      }

      doc.moveDown(0.4);

      // Warning signs
      this.writeSectionTitle(doc, 'When to Seek Immediate Help (Warning Signs)');
      for (const sign of input.warningSigns) {
        doc
          .fillColor('#96382E')
          .font('Helvetica-Bold')
          .fontSize(10)
          .text(`• ${sign.approvedText}`);
        doc
          .fillColor('#192D44')
          .font('Helvetica')
          .fontSize(9.5)
          .text(`Action: ${sign.actionText} · Contact: ${sign.contactRoute}`, { indent: 12 });
        doc.moveDown(0.3);
      }

      doc.moveDown(0.5);

      // Medications (caregiver Hide-Meds safe)
      this.writeSectionTitle(doc, 'Medication Summary');
      if (!input.includeMedications) {
        doc
          .fillColor('#536576')
          .font('Helvetica-Oblique')
          .fontSize(10)
          .text(
            'Medication details are omitted in accordance with the patient’s caregiver privacy settings.',
          );
      } else if (input.medications.length === 0) {
        doc
          .fillColor('#536576')
          .font('Helvetica')
          .fontSize(10)
          .text('No discharge medications recorded in this version.');
      } else {
        for (const med of input.medications) {
          const detail = [med.strength, med.dose, med.frequency, med.duration]
            .filter(Boolean)
            .join(' · ');
          doc
            .fillColor('#132641')
            .font('Helvetica-Bold')
            .fontSize(10)
            .text(`${med.name}${med.reconciliationAction ? ` [${med.reconciliationAction}]` : ''}`);
          doc
            .fillColor('#192D44')
            .font('Helvetica')
            .fontSize(9.5)
            .text(`${detail || 'See discharge prescription'} · Status: ${med.verificationState}`);
          doc.moveDown(0.3);
        }
      }

      doc.moveDown(0.5);

      // Follow-up visits
      if (input.followUps.length > 0) {
        this.writeSectionTitle(doc, 'Scheduled Follow-Up Visits');
        for (const visit of input.followUps) {
          const dateStr = visit.appointmentAt
            ? new Date(visit.appointmentAt).toUTCString()
            : 'Pending scheduling';
          doc
            .fillColor('#132641')
            .font('Helvetica-Bold')
            .fontSize(10)
            .text(`${visit.providerRef} (${visit.bookingStatus})`);
          doc
            .fillColor('#192D44')
            .font('Helvetica')
            .fontSize(9.5)
            .text(`${dateStr} · ${visit.locationText} · ${visit.contactInstructions}`);
          doc.moveDown(0.3);
        }
      }

      doc.moveDown(0.8);
      doc
        .fillColor('#536576')
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          `Wellnest Care Transition Summary · Printed ${new Date().toISOString()} · Do not alter medications without consulting ${input.facilityName}.`,
          44,
        );

      doc.end();
    });
  }

  private writeSectionTitle(doc: PDFKit.PDFDocument, heading: string): void {
    doc
      .fillColor('#132641')
      .font('Helvetica-Bold')
      .fontSize(12)
      .text(heading);
    doc
      .moveTo(44, doc.y + 2)
      .lineTo(doc.page.width - 44, doc.y + 2)
      .lineWidth(0.8)
      .stroke('#DDE4DF');
    doc.moveDown(0.4);
  }
}
