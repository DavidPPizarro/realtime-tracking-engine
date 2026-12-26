import type { QueuedDelivery } from '../../../domain/delivery.types.js';

export const DELIVERY_QUEUE = Symbol('DeliveryQueue');

export interface DeliveryQueue {

  claimDue(
    idleMsFor: (previousAttempts: number) => number,
    limit: number,
  ): Promise<QueuedDelivery[]>;
  readNew(limit: number, blockMs: number): Promise<QueuedDelivery[]>;
  complete(entryId: string): Promise<void>;
  deadLetter(delivery: QueuedDelivery, reason: string): Promise<void>;
}
