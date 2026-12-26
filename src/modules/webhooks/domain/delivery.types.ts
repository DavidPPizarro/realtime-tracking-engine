export interface QueuedDelivery {
  entryId: string;
  body: string;
  attempt: number;
}

export interface DeliveryPolicy {
  timeoutMs: number;
  maxAttempts: number;
  backoffBaseMs: number;
  backoffMaxMs: number;
  pollMs: number;
}
