/**
 * Generates an idempotency key for state-changing clinical and personal routine API calls.
 */
export function makeIdempotencyKey(): string {
  const randomUuid = globalThis.crypto?.randomUUID?.();
  if (randomUuid) return randomUuid;
  return `wn-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
