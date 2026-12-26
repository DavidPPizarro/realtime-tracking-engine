import type { DeliveryPolicy } from './delivery.types.js';

export function backoffDelayMs(
  attempt: number,
  baseMs: number,
  maxMs: number,
): number {
  return Math.min(maxMs, baseMs * 2 ** (attempt - 1));
}

export function minimumIdleMs(
  previousAttempts: number,
  policy: DeliveryPolicy,
): number {
  const { timeoutMs, backoffBaseMs, backoffMaxMs } = policy;
  return (
    timeoutMs + backoffDelayMs(previousAttempts, backoffBaseMs, backoffMaxMs)
  );
}
