import { describe, expect, it } from 'vitest';
import { computeDetailedPlanDiff, computePlanVersionDiff } from '../care-plans.domain';

describe('computePlanVersionDiff', () => {
  it('accurately summarizes changes between CarePlanVersions', () => {
    const diff = computePlanVersionDiff(
      {
        reasonForVisitApproved: 'Post-appendectomy recovery',
        instructions: [{ category: 'WOUND_CARE', approvedText: 'Keep dressing dry for 48 hours' }],
        warningSigns: [{ approvedText: 'Fever above 101F' }],
      },
      {
        reasonForVisitApproved: 'Post-appendectomy recovery',
        instructions: [
          { category: 'WOUND_CARE', approvedText: 'Keep dressing dry for 48 hours' },
          { category: 'ACTIVITY', approvedText: 'Avoid lifting over 5kg for 2 weeks' },
        ],
        warningSigns: [{ approvedText: 'Fever above 101F or spreading redness' }],
      },
    );

    expect(diff).toEqual({
      reasonChanged: false,
      instructionsAdded: 1,
      instructionsRemoved: 0,
      warningSignsChanged: true,
    });
  });

  it('produces human-readable change summaries and item deltas', () => {
    const detailed = computeDetailedPlanDiff(
      {
        reasonForVisitApproved: 'Recovering from gallbladder surgery',
        instructions: [{ category: 'WOUND_CARE', approvedText: 'Keep dressing dry 24 hours.' }],
        warningSigns: [{ approvedText: 'Fever above 38C' }],
      },
      {
        reasonForVisitApproved: 'Recovering from gallbladder surgery',
        instructions: [
          { category: 'WOUND_CARE', approvedText: 'Keep dressing dry 48 hours.' },
          { category: 'DIET', approvedText: 'Light low-fat meals for 10 days.' },
        ],
        warningSigns: [{ approvedText: 'Fever above 38C' }],
      },
    );

    expect(detailed.addedInstructions).toHaveLength(2);
    expect(detailed.removedInstructions).toHaveLength(1);
    expect(detailed.summaryText).toContain('WOUND_CARE');
    expect(detailed.summaryText).toContain('DIET');
  });
});
