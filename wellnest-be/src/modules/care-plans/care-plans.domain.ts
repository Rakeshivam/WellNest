export interface PlanSectionSnapshot {
  readonly reasonForVisitApproved: string;
  readonly instructions: readonly { category: string; approvedText: string }[];
  readonly warningSigns: readonly { approvedText: string }[];
}

export interface PlanVersionDiff {
  readonly reasonChanged: boolean;
  readonly instructionsAdded: number;
  readonly instructionsRemoved: number;
  readonly warningSignsChanged: boolean;
}

export interface DetailedPlanVersionDiff extends PlanVersionDiff {
  readonly summaryText: string;
  readonly addedInstructions: readonly { category: string; approvedText: string }[];
  readonly removedInstructions: readonly { category: string; approvedText: string }[];
}

export function computePlanVersionDiff(
  prev: PlanSectionSnapshot | null,
  next: PlanSectionSnapshot,
): PlanVersionDiff {
  if (!prev) {
    return {
      reasonChanged: true,
      instructionsAdded: next.instructions.length,
      instructionsRemoved: 0,
      warningSignsChanged: next.warningSigns.length > 0,
    };
  }

  const prevSet = new Set(prev.instructions.map((i) => `${i.category}::${i.approvedText}`));
  const nextSet = new Set(next.instructions.map((i) => `${i.category}::${i.approvedText}`));

  let instructionsAdded = 0;
  for (const key of nextSet) {
    if (!prevSet.has(key)) instructionsAdded++;
  }

  let instructionsRemoved = 0;
  for (const key of prevSet) {
    if (!nextSet.has(key)) instructionsRemoved++;
  }

  const prevWarnings = prev.warningSigns.map((w) => w.approvedText).join('|');
  const nextWarnings = next.warningSigns.map((w) => w.approvedText).join('|');

  return {
    reasonChanged: prev.reasonForVisitApproved !== next.reasonForVisitApproved,
    instructionsAdded,
    instructionsRemoved,
    warningSignsChanged: prevWarnings !== nextWarnings,
  };
}

export function computeDetailedPlanDiff(
  prev: PlanSectionSnapshot | null,
  next: PlanSectionSnapshot,
): DetailedPlanVersionDiff {
  const counts = computePlanVersionDiff(prev, next);
  if (!prev) {
    return {
      ...counts,
      summaryText: 'Initial discharge plan published by your care team.',
      addedInstructions: next.instructions,
      removedInstructions: [],
    };
  }

  const prevKeys = new Set(prev.instructions.map((i) => `${i.category}::${i.approvedText}`));
  const nextKeys = new Set(next.instructions.map((i) => `${i.category}::${i.approvedText}`));

  const addedInstructions = next.instructions.filter(
    (i) => !prevKeys.has(`${i.category}::${i.approvedText}`),
  );
  const removedInstructions = prev.instructions.filter(
    (i) => !nextKeys.has(`${i.category}::${i.approvedText}`),
  );

  const parts: string[] = [];
  if (counts.reasonChanged) parts.push('Recovery summary updated');
  if (addedInstructions.length > 0) {
    const categories = Array.from(new Set(addedInstructions.map((i) => i.category))).join(', ');
    parts.push(`${addedInstructions.length} instruction update(s) in ${categories}`);
  }
  if (removedInstructions.length > 0) {
    parts.push(`${removedInstructions.length} superseded instruction(s) replaced`);
  }
  if (counts.warningSignsChanged) parts.push('Red-flag warning signs revised');

  return {
    ...counts,
    summaryText: parts.length > 0 ? `${parts.join('. ')}.` : 'Care team republished plan confirmation.',
    addedInstructions,
    removedInstructions,
  };
}
