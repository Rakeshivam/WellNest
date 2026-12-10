import { createHmac, timingSafeEqual } from 'node:crypto';
import type {
  FollowUpBookingStatus,
  InstructionCategory,
  MedicationBucket,
} from '@wellnest/validation';
import { sha256Hex } from '../../common/security/crypto.util';
import type { MedicationStructuredPayload } from '../../database/schema';

export interface ParsedInstructionDraft {
  readonly category: InstructionCategory;
  readonly approvedText: string;
  readonly sourceRef: string;
  readonly displayOrder: number;
}

export interface ParsedWarningSignDraft {
  readonly approvedText: string;
  readonly actionText: string;
  readonly contactRoute: string;
  readonly displayOrder: number;
}

export interface ParsedFollowUpDraft {
  readonly providerRef: string;
  readonly locationText: string;
  readonly appointmentAt: string | null;
  readonly bookingStatus: FollowUpBookingStatus;
  readonly contactInstructions: string;
  readonly sourceRef: string;
}

export interface ParsedMedicationDraft {
  readonly listBucket: MedicationBucket;
  readonly rawSourceText: string;
  readonly structuredFields: MedicationStructuredPayload;
}

export interface ParsedFhirBundle {
  readonly externalPatientRef: string;
  readonly abhaAddressHash: string | null;
  readonly parsedBirthDate: string | null;
  readonly encounterRef: string;
  readonly pathway: string;
  readonly reasonForVisitApproved: string;
  readonly sourceRef: string;
  readonly instructions: readonly ParsedInstructionDraft[];
  readonly warningSigns: readonly ParsedWarningSignDraft[];
  readonly followUps: readonly ParsedFollowUpDraft[];
  readonly medications: readonly ParsedMedicationDraft[];
  readonly sourceDocumentTitle: string;
  readonly sourceDocumentText: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stripHtmlMarkup(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyInstructionCategory(hint: string): InstructionCategory {
  const lower = hint.toLowerCase();
  if (lower.includes('wound') || lower.includes('incision') || lower.includes('dressing')) {
    return 'WOUND_CARE';
  }
  if (
    lower.includes('activity') ||
    lower.includes('walk') ||
    lower.includes('lift') ||
    lower.includes('exercise') ||
    lower.includes('mobility')
  ) {
    return 'ACTIVITY';
  }
  if (
    lower.includes('diet') ||
    lower.includes('nutrition') ||
    lower.includes('fluid') ||
    lower.includes('hydrat')
  ) {
    return 'DIET';
  }
  return 'GENERAL';
}

function isWarningPrecautionHint(hint: string): boolean {
  const lower = hint.toLowerCase();
  return (
    lower.includes('warning') ||
    lower.includes('precaution') ||
    lower.includes('red flag') ||
    lower.includes('emergency') ||
    lower.includes('return immediately')
  );
}

function extractCodingDisplay(node: unknown): string | null {
  if (!isRecord(node)) return null;
  const direct = asString(node.text);
  if (direct) return direct;
  for (const item of asArray(node.coding)) {
    if (isRecord(item)) {
      const display = asString(item.display) ?? asString(item.code);
      if (display) return display;
    }
  }
  return null;
}

/**
 * Verifies signed integration webhook payloads using HMAC-SHA256 in constant time.
 * Supports either `t=<unix-seconds>,v1=<hex>` timestamped signatures (with 5-minute replay
 * window) or `sha256=<hex>` direct body digests.
 */
export function verifyHmacWebhookSignature(params: {
  readonly signatureHeader: string | undefined;
  readonly timestampHeader?: string;
  readonly rawBody: Buffer;
  readonly secret: string;
  readonly nowEpochSeconds?: number;
}): boolean {
  const header = params.signatureHeader?.trim();
  if (!header || !params.secret) {
    return false;
  }

  const nowSec = params.nowEpochSeconds ?? Math.floor(Date.now() / 1000);

  if (header.includes('t=') && header.includes('v1=')) {
    const parts = new Map<string, string>();
    for (const segment of header.split(',')) {
      const eqIdx = segment.indexOf('=');
      if (eqIdx > 0) {
        parts.set(segment.slice(0, eqIdx).trim(), segment.slice(eqIdx + 1).trim());
      }
    }
    const tsRaw = parts.get('t') ?? params.timestampHeader;
    const providedHex = parts.get('v1');
    if (!tsRaw || !providedHex || !/^[a-f0-9]{64}$/i.test(providedHex)) {
      return false;
    }
    const tsNum = Number(tsRaw);
    if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
      return false;
    }
    const signedPayload = `${tsRaw}.${params.rawBody.toString('utf8')}`;
    const expectedHex = createHmac('sha256', params.secret).update(signedPayload).digest('hex');
    return timingSafeEqual(
      Buffer.from(providedHex.toLowerCase(), 'hex'),
      Buffer.from(expectedHex, 'hex'),
    );
  }

  const normalizedHex = header.startsWith('sha256=') ? header.slice('sha256='.length) : header;
  if (!/^[a-f0-9]{64}$/i.test(normalizedHex)) {
    return false;
  }

  if (params.timestampHeader) {
    const tsNum = Number(params.timestampHeader);
    if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
      return false;
    }
  }

  const expectedHex = createHmac('sha256', params.secret).update(params.rawBody).digest('hex');
  return timingSafeEqual(
    Buffer.from(normalizedHex.toLowerCase(), 'hex'),
    Buffer.from(expectedHex, 'hex'),
  );
}

/**
 * Maps an HL7 FHIR R4 or ABDM Discharge Summary / CarePlan Bundle into normalized Wellnest
 * clinical staging objects strictly scoped for `IMPORTED_UNVERIFIED` review.
 */
export function parseFhirR4Bundle(
  bundle: {
    readonly id?: string;
    readonly entry: readonly { readonly fullUrl?: string; readonly resource: Record<string, unknown> }[];
  },
  overrides?: {
    readonly pathway?: string;
    readonly facilityEmergencyPhone?: string;
  },
): ParsedFhirBundle {
  let externalPatientRef: string | null = null;
  let abhaAddressHash: string | null = null;
  let parsedBirthDate: string | null = null;
  let encounterRef: string | null = null;
  let pathway: string | null = overrides?.pathway ?? null;
  let reasonForVisitApproved: string | null = null;
  let sourceRef = bundle.id ? `FHIR · Bundle/${bundle.id}` : 'FHIR R4 External Bundle';

  const instructions: ParsedInstructionDraft[] = [];
  const warningSigns: ParsedWarningSignDraft[] = [];
  const followUps: ParsedFollowUpDraft[] = [];
  const medications: ParsedMedicationDraft[] = [];
  const narrativeSections: string[] = [];
  let sourceDocumentTitle = 'External_FHIR_Discharge_Summary.txt';
  const emergencyPhone = overrides?.facilityEmergencyPhone ?? '108';

  for (const entry of bundle.entry) {
    const resource = entry.resource;
    const resourceType = asString(resource.resourceType);
    if (!resourceType) continue;
    const resourceId = asString(resource.id) ?? 'imported';

    if (resourceType === 'Patient') {
      for (const ident of asArray(resource.identifier)) {
        if (!isRecord(ident)) continue;
        const val = asString(ident.value);
        if (!val) continue;
        const system = (asString(ident.system) ?? '').toLowerCase();
        const typeText = (extractCodingDisplay(ident.type) ?? '').toLowerCase();
        if (system.includes('abdm') || system.includes('ndhm') || typeText.includes('abha')) {
          abhaAddressHash = sha256Hex(val.toLowerCase());
        }
        if (!externalPatientRef) {
          externalPatientRef = val;
        } else if (typeText.includes('mr') || system.includes('mrn')) {
          externalPatientRef = val;
        }
      }
      if (!externalPatientRef) {
        externalPatientRef = `FHIR-PAT-${resourceId}`;
      }
      const birthDate = asString(resource.birthDate);
      if (birthDate && /^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
        parsedBirthDate = birthDate;
      }
      continue;
    }

    if (resourceType === 'Encounter') {
      for (const ident of asArray(resource.identifier)) {
        if (!isRecord(ident)) continue;
        const val = asString(ident.value);
        if (val) {
          encounterRef = val;
          break;
        }
      }
      if (!encounterRef) {
        encounterRef = `FHIR-ENC-${resourceId}`;
      }
      if (!pathway) {
        const types = asArray(resource.type);
        const firstType = types.length > 0 ? extractCodingDisplay(types[0]) : null;
        pathway = firstType ?? extractCodingDisplay(resource.serviceType) ?? null;
      }
      continue;
    }

    if (resourceType === 'Condition') {
      const codeText = extractCodingDisplay(resource.code);
      if (codeText && !reasonForVisitApproved) {
        reasonForVisitApproved = codeText;
      }
      continue;
    }

    if (resourceType === 'CarePlan') {
      sourceRef = `FHIR · CarePlan/${resourceId}`;
      const title = asString(resource.title);
      const description = asString(resource.description);
      if (!pathway && title) {
        pathway = title;
      }
      if (!reasonForVisitApproved && (description || title)) {
        reasonForVisitApproved = description ?? title;
      }
      if (description) {
        instructions.push({
          category: 'GENERAL',
          approvedText: description,
          sourceRef: `${sourceRef} · Overview`,
          displayOrder: instructions.length + 1,
        });
      }
      for (const act of asArray(resource.activity)) {
        if (!isRecord(act) || !isRecord(act.detail)) continue;
        const detail = act.detail;
        const detailCode = extractCodingDisplay(detail.code) ?? '';
        const detailText = asString(detail.description) ?? detailCode;
        if (!detailText) continue;

        const hint = `${detailCode} ${detailText}`;
        if (isWarningPrecautionHint(hint)) {
          warningSigns.push({
            approvedText: detailText,
            actionText: `Contact your care team desk or call ${emergencyPhone} immediately.`,
            contactRoute: emergencyPhone,
            displayOrder: warningSigns.length + 1,
          });
        } else {
          instructions.push({
            category: classifyInstructionCategory(hint),
            approvedText: detailText,
            sourceRef: `${sourceRef} · Activity`,
            displayOrder: instructions.length + 1,
          });
        }
      }
      continue;
    }

    if (resourceType === 'Flag') {
      const flagText = extractCodingDisplay(resource.code);
      if (flagText) {
        warningSigns.push({
          approvedText: flagText,
          actionText: `Escalate promptly to discharge duty desk or call ${emergencyPhone}.`,
          contactRoute: emergencyPhone,
          displayOrder: warningSigns.length + 1,
        });
      }
      continue;
    }

    if (resourceType === 'Appointment') {
      const startIso = asString(resource.start);
      let validAppointmentIso: string | null = null;
      if (startIso) {
        const parsedDate = new Date(startIso);
        if (!Number.isNaN(parsedDate.getTime())) {
          validAppointmentIso = parsedDate.toISOString();
        }
      }
      let providerRef = 'Clinic Follow-Up Provider';
      let locationText = 'Outpatient Follow-up Clinic';
      for (const part of asArray(resource.participant)) {
        if (!isRecord(part) || !isRecord(part.actor)) continue;
        const display = asString(part.actor.display);
        const ref = asString(part.actor.reference) ?? '';
        if (!display) continue;
        if (ref.toLowerCase().includes('location')) {
          locationText = display;
        } else if (ref.toLowerCase().includes('practitioner') || ref.toLowerCase().includes('careteam')) {
          providerRef = display;
        }
      }
      followUps.push({
        providerRef,
        locationText,
        appointmentAt: validAppointmentIso,
        bookingStatus: asString(resource.status)?.toLowerCase() === 'booked' ? 'CONFIRMED' : 'PENDING',
        contactInstructions:
          asString(resource.description) ??
          asString(resource.comment) ??
          'Bring updated medication list to follow-up clinic visit.',
        sourceRef: `FHIR · Appointment/${resourceId}`,
      });
      continue;
    }

    if (resourceType === 'MedicationRequest' || resourceType === 'MedicationStatement') {
      const medName = extractCodingDisplay(resource.medicationCodeableConcept);
      if (!medName) continue;

      const dosageList =
        resourceType === 'MedicationRequest'
          ? asArray(resource.dosageInstruction)
          : asArray(resource.dosage);
      const firstDosage = dosageList.length > 0 && isRecord(dosageList[0]) ? dosageList[0] : null;
      const dosageText = firstDosage ? asString(firstDosage.text) : null;
      const route = firstDosage ? extractCodingDisplay(firstDosage.route) ?? undefined : undefined;

      let dose: string | undefined;
      if (firstDosage) {
        const doseRates = asArray(firstDosage.doseAndRate);
        if (doseRates.length > 0 && isRecord(doseRates[0]) && isRecord(doseRates[0].doseQuantity)) {
          const qty = doseRates[0].doseQuantity;
          const val = qty.value;
          const unit = asString(qty.unit) ?? '';
          if (typeof val === 'number' || typeof val === 'string') {
            dose = `${val}${unit ? ` ${unit}` : ''}`.trim();
          }
        }
      }

      let frequency: string | undefined;
      if (firstDosage && isRecord(firstDosage.timing)) {
        frequency = extractCodingDisplay(firstDosage.timing.code) ?? undefined;
        if (!frequency && isRecord(firstDosage.timing.repeat)) {
          const rep = firstDosage.timing.repeat;
          if (typeof rep.frequency === 'number' && typeof rep.period === 'number') {
            frequency = `${rep.frequency}x per ${rep.period} ${asString(rep.periodUnit) ?? 'd'}`.trim();
          }
        }
      }

      const categoryHint = extractCodingDisplay(asArray(resource.category)[0]) ?? '';
      const listBucket: MedicationBucket =
        resourceType === 'MedicationStatement' || categoryHint.toLowerCase().includes('community')
          ? 'HOME'
          : 'DISCHARGE';

      medications.push({
        listBucket,
        rawSourceText: dosageText ?? `${medName}${dose ? ` ${dose}` : ''}${frequency ? ` · ${frequency}` : ''}`,
        structuredFields: {
          name: medName,
          ...(dose ? { dose } : {}),
          ...(route ? { route } : {}),
          ...(frequency ? { frequency } : {}),
        },
      });
      continue;
    }

    if (resourceType === 'DocumentReference') {
      const contentArr = asArray(resource.content);
      for (const contentItem of contentArr) {
        if (!isRecord(contentItem) || !isRecord(contentItem.attachment)) continue;
        const att = contentItem.attachment;
        const title = asString(att.title) ?? asString(resource.description);
        if (title) {
          sourceDocumentTitle = title.slice(0, 140);
        }
        const b64 = asString(att.data);
        if (b64) {
          try {
            const decoded = Buffer.from(b64, 'base64').toString('utf8').trim();
            if (decoded.length > 0) {
              narrativeSections.push(decoded);
            }
          } catch {
            // Skip malformed base64 narrative chunks safely
          }
        }
      }
      continue;
    }

    if (resourceType === 'Composition') {
      const title = asString(resource.title);
      if (title) {
        sourceDocumentTitle = `${title.slice(0, 120)}.txt`;
        if (!reasonForVisitApproved) {
          reasonForVisitApproved = title;
        }
      }
      for (const section of asArray(resource.section)) {
        if (!isRecord(section)) continue;
        const secTitle = asString(section.title) ?? 'Section';
        const secDiv = isRecord(section.text) ? asString(section.text.div) : null;
        if (secDiv) {
          narrativeSections.push(`${secTitle}: ${stripHtmlMarkup(secDiv)}`);
        }
      }
    }
  }

  if (instructions.length === 0) {
    instructions.push({
      category: 'GENERAL',
      approvedText:
        reasonForVisitApproved ??
        'Imported EHR discharge summary awaiting clinician review before patient release.',
      sourceRef,
      displayOrder: 1,
    });
  }

  if (warningSigns.length === 0) {
    warningSigns.push({
      approvedText: 'Fever above 38.5 C, worsening pain, shortness of breath, or active bleeding.',
      actionText: `Seek urgent medical attention or call emergency support (${emergencyPhone}).`,
      contactRoute: emergencyPhone,
      displayOrder: 1,
    });
  }

  const synthesizedDocument =
    narrativeSections.length > 0
      ? narrativeSections.join('\n\n')
      : [
          `FHIR R4 / ABDM DISCHARGE IMPORT (${sourceRef})`,
          `Patient Ref: ${externalPatientRef ?? 'SYNTH-FHIR-UNKNOWN'}`,
          `Encounter Ref: ${encounterRef ?? `FHIR-ENC-${bundle.id ?? 'LATEST'}`}`,
          `Reason for Visit: ${reasonForVisitApproved ?? 'Hospital care transition follow-up'}`,
          ...instructions.map((ins, idx) => `[p1 · R0${idx + 1}] ${ins.category}: ${ins.approvedText}`),
          ...medications.map((m) => `MED (${m.listBucket}): ${m.rawSourceText}`),
        ].join('\n');

  return {
    externalPatientRef: externalPatientRef ?? `FHIR-PAT-${bundle.id ?? 'IMPORTED'}`,
    abhaAddressHash,
    parsedBirthDate,
    encounterRef: encounterRef ?? `FHIR-ENC-${bundle.id ?? 'IMPORTED'}`,
    pathway: pathway ?? 'External EHR Transition Pathway',
    reasonForVisitApproved: reasonForVisitApproved ?? 'Hospital care transition follow-up',
    sourceRef,
    instructions,
    warningSigns,
    followUps,
    medications,
    sourceDocumentTitle,
    sourceDocumentText: synthesizedDocument,
  };
}
