import { describe, expect, it } from 'vitest';
import { computePlanVersionDiff } from '../care-plans.domain';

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
});
