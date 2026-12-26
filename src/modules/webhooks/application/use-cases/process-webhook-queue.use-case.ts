import { Inject, Injectable } from '@nestjs/common';
import type {
  DeliveryPolicy,
  QueuedDelivery,
} from '../../domain/delivery.types.js';
import { minimumIdleMs } from '../../domain/retry-policy.js';
import { DELIVERY_BATCH_SIZE } from '../../domain/delivery.constants.js';
import {
  DELIVERY_LOGGER,
  type DeliveryLogger,
} from '../ports/out/delivery-logger.port.js';
import { DELIVERY_POLICY } from '../ports/out/delivery-policy.port.js';
import {
  DELIVERY_QUEUE,
  type DeliveryQueue,
} from '../ports/out/delivery-queue.port.js';
import {
  DELIVER_WEBHOOK,
  type DeliverWebhook,
} from '../ports/in/deliver-webhook.port.js';
import type { ProcessWebhookQueue } from '../ports/in/process-webhook-queue.port.js';

@Injectable()
export class ProcessWebhookQueueUseCase implements ProcessWebhookQueue {
  constructor(
    @Inject(DELIVERY_QUEUE) private readonly queue: DeliveryQueue,
    @Inject(DELIVERY_POLICY) private readonly policy: DeliveryPolicy,
    @Inject(DELIVERY_LOGGER) private readonly logger: DeliveryLogger,
    @Inject(DELIVER_WEBHOOK) private readonly deliverWebhook: DeliverWebhook,
  ) {}

  async execute(): Promise<void> {
    const retries = await this.queue.claimDue(
      (previousAttempts) => minimumIdleMs(previousAttempts, this.policy),
      DELIVERY_BATCH_SIZE,
    );
    await this.deliverAll(retries);

    const blockMs = retries.length > 0 ? 0 : this.policy.pollMs;
    const newDeliveries = await this.queue.readNew(
      DELIVERY_BATCH_SIZE,
      blockMs,
    );
    await this.deliverAll(newDeliveries);
  }

  private async deliverAll(deliveries: QueuedDelivery[]): Promise<void> {
    await Promise.all(
      deliveries.map((delivery) => this.deliverSafely(delivery)),
    );
  }

  private async deliverSafely(delivery: QueuedDelivery): Promise<void> {
    try {
      await this.deliverWebhook.execute(delivery);
    } catch (error) {
      this.logger.error(
        `Delivery ${delivery.entryId} left pending: ${(error as Error).message}`,
      );
    }
  }
}
