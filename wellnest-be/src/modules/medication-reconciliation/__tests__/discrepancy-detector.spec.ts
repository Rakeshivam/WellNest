import { describe, expect, it } from 'vitest';
import { detectMedicationDiscrepancies } from '../discrepancy-detector';

describe('detectMedicationDiscrepancies', () => {
  it('flags omitted home meds, dose/frequency conflicts, and new discharge meds without auto-merging', () => {
    const discrepancies = detectMedicationDiscrepancies({
      homeList: [
        {
          id: 'h1',
          structuredFields: { name: 'Metformin', strength: '500mg', frequency: 'Twice daily' },
        },
        {
          id: 'h2',
          structuredFields: { name: 'Amlodipine', strength: '5mg', frequency: 'Once daily' },
        },
      ],
      dischargeList: [
        {
          id: 'd1',
          structuredFields: { name: 'Metformin', strength: '1000mg', frequency: 'Once daily' },
        },
        {
          id: 'd2',
          structuredFields: { name: 'Cefuroxime', strength: '500mg', frequency: 'Twice daily' },
        },
      ],
    });

    expect(discrepancies).toEqual([
      {
        homeStatementId: 'h1',
        dischargeStatementId: 'd1',
        discrepancyType: 'DOSE_OR_FREQUENCY_CONFLICT',
        drugKey: 'metformin',
      },
      {
        homeStatementId: 'h2',
        dischargeStatementId: null,
        discrepancyType: 'HOME_MED_OMITTED_FROM_DISCHARGE',
        drugKey: 'amlodipine',
      },
      {
        homeStatementId: null,
        dischargeStatementId: 'd2',
        discrepancyType: 'UNRECONCILED_NEW_DISCHARGE_MED',
        drugKey: 'cefuroxime',
      },
    ]);
  });
});
