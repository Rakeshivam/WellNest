import type { MedicationStructuredPayload } from '../../database/schema';

export interface MedicationCandidate {
  readonly id: string;
  readonly structuredFields: MedicationStructuredPayload;
}

export type DiscrepancyKind =
  | 'HOME_MED_OMITTED_FROM_DISCHARGE'
  | 'DOSE_OR_FREQUENCY_CONFLICT'
  | 'UNRECONCILED_NEW_DISCHARGE_MED';

export interface DetectedMedicationDiscrepancy {
  readonly homeStatementId: string | null;
  readonly dischargeStatementId: string | null;
  readonly discrepancyType: DiscrepancyKind;
  readonly drugKey: string;
}

function normalizeDrugKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function signature(fields: MedicationStructuredPayload): string {
  return [
    fields.strength ?? '',
    fields.dose ?? '',
    fields.route ?? '',
    fields.frequency ?? '',
  ]
    .map((v) => v.trim().toLowerCase())
    .join('|');
}

/**
 * Compares Home and Discharge medication lists to surface discrepancies for
 * human pharmacist/clinician resolution. Never auto-merges or alters doses.
 */
export function detectMedicationDiscrepancies(params: {
  readonly homeList: readonly MedicationCandidate[];
  readonly dischargeList: readonly MedicationCandidate[];
}): DetectedMedicationDiscrepancy[] {
  const discrepancies: DetectedMedicationDiscrepancy[] = [];
  const dischargeByDrug = new Map<string, MedicationCandidate[]>();

  for (const med of params.dischargeList) {
    const key = normalizeDrugKey(med.structuredFields.name);
    const list = dischargeByDrug.get(key) ?? [];
    list.push(med);
    dischargeByDrug.set(key, list);
  }

  const matchedDischargeIds = new Set<string>();

  for (const homeMed of params.homeList) {
    const key = normalizeDrugKey(homeMed.structuredFields.name);
    const matchingDischarge = dischargeByDrug.get(key);

    if (!matchingDischarge || matchingDischarge.length === 0) {
      discrepancies.push({
        homeStatementId: homeMed.id,
        dischargeStatementId: null,
        discrepancyType: 'HOME_MED_OMITTED_FROM_DISCHARGE',
        drugKey: key,
      });
      continue;
    }

    for (const dMed of matchingDischarge) {
      matchedDischargeIds.add(dMed.id);
      if (signature(homeMed.structuredFields) !== signature(dMed.structuredFields)) {
        discrepancies.push({
          homeStatementId: homeMed.id,
          dischargeStatementId: dMed.id,
          discrepancyType: 'DOSE_OR_FREQUENCY_CONFLICT',
          drugKey: key,
        });
      }
    }
  }

  for (const dMed of params.dischargeList) {
    if (!matchedDischargeIds.has(dMed.id)) {
      discrepancies.push({
        homeStatementId: null,
        dischargeStatementId: dMed.id,
        discrepancyType: 'UNRECONCILED_NEW_DISCHARGE_MED',
        drugKey: normalizeDrugKey(dMed.structuredFields.name),
      });
    }
  }

  return discrepancies;
}
