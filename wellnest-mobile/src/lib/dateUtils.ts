export interface DateWindowOption {
  readonly key: string;
  readonly label: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Generates an ordered list of local date selector chips relative to `anchorDate`.
 */
export function buildDateWindow(
  startOffsetDays: number,
  count: number,
  anchorDate: Date = new Date(),
  localeTag = 'en-IN',
): DateWindowOption[] {
  const options: DateWindowOption[] = [];
  for (let i = 0; i < count; i += 1) {
    const target = new Date(anchorDate.getTime() + (startOffsetDays + i) * MS_PER_DAY);
    options.push({
      key: target.toISOString().slice(0, 10),
      label: target.toLocaleDateString(localeTag, { weekday: 'short', day: '2-digit' }),
    });
  }
  return options;
}

export function formatRecoveryHeaderLabel(now: Date = new Date(), localeTag = 'en-IN'): string {
  const weekday = now.toLocaleDateString(localeTag, { weekday: 'long' }).toUpperCase();
  const datePart = now.toLocaleDateString(localeTag, { day: '2-digit', month: 'long' }).toUpperCase();
  return `${weekday}, ${datePart}`;
}

export function getRecoveryDayLabel(
  startedAtIso?: string,
  now: Date = new Date(),
  dayWord = 'DAY',
): string {
  if (!startedAtIso) return `${dayWord} 01`;
  const start = new Date(startedAtIso);
  const diffDays = Math.max(1, Math.floor((now.getTime() - start.getTime()) / MS_PER_DAY) + 1);
  return `${dayWord} ${String(diffDays).padStart(2, '0')}`;
}
