import type { QueuedDelivery } from '../../../domain/delivery.types.js';

export const DELIVER_WEBHOOK = Symbol('DeliverWebhook');

export interface DeliverWebhook {
  execute(delivery: QueuedDelivery): Promise<void>;
}
