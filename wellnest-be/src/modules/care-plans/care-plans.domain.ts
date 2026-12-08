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
