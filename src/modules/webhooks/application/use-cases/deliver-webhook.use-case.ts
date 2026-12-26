import { Inject, Injectable } from '@nestjs/common';
import type {
  DeliveryPolicy,
  QueuedDelivery,
} from '../../domain/delivery.types.js';
import { ATTEMPTS_EXHAUSTED_REASON } from '../../domain/delivery.constants.js';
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
  WEBHOOK_SENDER,
  type WebhookSender,
} from '../ports/out/webhook-sender.port.js';
import type { DeliverWebhook } from '../ports/in/deliver-webhook.port.js';

@Injectable()
export class DeliverWebhookUseCase implements DeliverWebhook {
  constructor(
    @Inject(DELIVERY_QUEUE) private readonly queue: DeliveryQueue,
    @Inject(WEBHOOK_SENDER) private readonly sender: WebhookSender,
    @Inject(DELIVERY_POLICY) private readonly policy: DeliveryPolicy,
    @Inject(DELIVERY_LOGGER) private readonly logger: DeliveryLogger,
  ) {}

  async execute(delivery: QueuedDelivery): Promise<void> {
    if (delivery.attempt > this.policy.maxAttempts) {
      await this.queue.deadLetter(delivery, ATTEMPTS_EXHAUSTED_REASON);
      return;
    }

    try {
      await this.sender.send(delivery.body);
    } catch (error) {
      await this.handleFailure(delivery, (error as Error).message);
      return;
    }
    await this.queue.complete(delivery.entryId);
  }

  private async handleFailure(
    delivery: QueuedDelivery,
    reason: string,
  ): Promise<void> {
    const { entryId, attempt } = delivery;
    const { maxAttempts } = this.policy;
    this.logger.warn(
      `Delivery ${entryId} attempt ${attempt}/${maxAttempts} failed: ${reason}`,
    );
    if (attempt >= maxAttempts) {
      await this.queue.deadLetter(delivery, reason);
    }
  }
}
