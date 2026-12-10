import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseFhirR4Bundle, verifyHmacWebhookSignature } from '../fhir-r4.parser';

describe('FHIR R4 / ABDM bundle parser & HMAC webhook signature verifier', () => {
  it('parses ABDM/FHIR Patient, Encounter, CarePlan, MedicationRequest, Appointment, and Flag resources cleanly', () => {
    const parsed = parseFhirR4Bundle(
      {
        id: 'abdm-bundle-901',
        entry: [
          {
            resource: {
              resourceType: 'Patient',
              id: 'pat-901',
              birthDate: '1984-05-20',
              identifier: [
                {
                  system: 'https://abdm.gov.in/abha',
                  type: { text: 'ABHA' },
                  value: 'rakesh.sharma@abdm',
                },
                {
                  system: 'https://hospital.local/mrn',
                  type: { text: 'MRN' },
                  value: 'MRN-ABDM-901',
                },
              ],
            },
          },
          {
            resource: {
              resourceType: 'Encounter',
              id: 'enc-901',
              identifier: [{ value: 'ENC-2026-901' }],
              type: [{ text: 'Post-Appendectomy Discharge' }],
            },
          },
          {
            resource: {
              resourceType: 'Condition',
              code: { text: 'Laparoscopic appendectomy post-operative recovery' },
            },
          },
          {
            resource: {
              resourceType: 'CarePlan',
              id: 'cp-901',
              description: 'Monitor incision daily and avoid strenuous activity.',
              activity: [
                {
                  detail: {
                    code: { text: 'Wound care' },
                    description: 'Keep surgical wound dressing dry for 48 hours.',
                  },
                },
                {
                  detail: {
                    code: { text: 'Diet guidance' },
                    description: 'Maintain high-fiber balanced soft diet and hydration.',
                  },
                },
                {
                  detail: {
                    code: { text: 'Red flag warning' },
                    description: 'Fever over 38.5C or purulent wound drainage.',
                  },
                },
              ],
            },
          },
          {
            resource: {
              resourceType: 'Appointment',
              id: 'apt-901',
              status: 'booked',
              start: '2026-12-22T10:30:00Z',
              participant: [
                { actor: { reference: 'Practitioner/dr-rao', display: 'Dr. Ananya Rao' } },
                { actor: { reference: 'Location/surg-opd', display: 'Surgical OPD Room 3' } },
              ],
            },
          },
          {
            resource: {
              resourceType: 'MedicationRequest',
              id: 'med-901',
              medicationCodeableConcept: { text: 'Paracetamol 650mg' },
              dosageInstruction: [
                {
                  text: 'Take 1 tablet every 8 hours after food for pain',
                  route: { text: 'Oral' },
                  doseAndRate: [{ doseQuantity: { value: 650, unit: 'mg' } }],
                  timing: { repeat: { frequency: 3, period: 1, periodUnit: 'd' } },
                },
              ],
            },
          },
        ],
      },
      { facilityEmergencyPhone: '108' },
    );

    expect(parsed.externalPatientRef).toBe('MRN-ABDM-901');
    expect(parsed.abhaAddressHash).toMatch(/^[a-f0-9]{64}$/);
    expect(parsed.parsedBirthDate).toBe('1984-05-20');
    expect(parsed.encounterRef).toBe('ENC-2026-901');
    expect(parsed.pathway).toBe('Post-Appendectomy Discharge');
    expect(parsed.instructions.some((i) => i.category === 'WOUND_CARE')).toBe(true);
    expect(parsed.instructions.some((i) => i.category === 'DIET')).toBe(true);
    expect(parsed.warningSigns.some((w) => w.approvedText.includes('38.5C'))).toBe(true);
    expect(parsed.followUps[0]?.providerRef).toBe('Dr. Ananya Rao');
    expect(parsed.followUps[0]?.bookingStatus).toBe('CONFIRMED');
    expect(parsed.medications[0]?.listBucket).toBe('DISCHARGE');
    expect(parsed.medications[0]?.structuredFields.name).toBe('Paracetamol 650mg');
    expect(parsed.medications[0]?.structuredFields.dose).toBe('650 mg');
  });

  it('verifies timestamped v1 HMAC webhook signatures and rejects expired or tampered payloads', () => {
    const secret = 'test-webhook-secret-key-2026';
    const rawBody = Buffer.from('{"resourceType":"Bundle"}', 'utf8');
    const nowSec = 1796800000;
    const validSig = createHmac('sha256', secret)
      .update(`${nowSec}.${rawBody.toString('utf8')}`)
      .digest('hex');

    expect(
      verifyHmacWebhookSignature({
        signatureHeader: `t=${nowSec},v1=${validSig}`,
        rawBody,
        secret,
        nowEpochSeconds: nowSec + 10,
      }),
    ).toBe(true);

    expect(
      verifyHmacWebhookSignature({
        signatureHeader: `t=${nowSec - 600},v1=${validSig}`,
        rawBody,
        secret,
        nowEpochSeconds: nowSec,
      }),
    ).toBe(false);

    expect(
      verifyHmacWebhookSignature({
        signatureHeader: `t=${nowSec},v1=${'0'.repeat(64)}`,
        rawBody,
        secret,
        nowEpochSeconds: nowSec,
      }),
    ).toBe(false);
  });
});
