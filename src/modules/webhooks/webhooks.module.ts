import { Module } from '@nestjs/common';
import { APP_CONFIG } from '../../shared/config/app-config.js';
import type { AppConfig } from '../../shared/config/app-config.types.js';
import { DELIVER_WEBHOOK } from './application/ports/in/deliver-webhook.port.js';
import { PROCESS_WEBHOOK_QUEUE } from './application/ports/in/process-webhook-queue.port.js';
import { DELIVERY_LOGGER } from './application/ports/out/delivery-logger.port.js';
import { DELIVERY_POLICY } from './application/ports/out/delivery-policy.port.js';
import { DELIVERY_QUEUE } from './application/ports/out/delivery-queue.port.js';
import { WEBHOOK_SENDER } from './application/ports/out/webhook-sender.port.js';
import { DeliverWebhookUseCase } from './application/use-cases/deliver-webhook.use-case.js';
import { ProcessWebhookQueueUseCase } from './application/use-cases/process-webhook-queue.use-case.js';
import { WebhookWorker } from './infrastructure/in/worker/webhook.worker.js';
import { HttpWebhookSender } from './infrastructure/out/http/http-webhook.sender.js';
import { NestDeliveryLogger } from './infrastructure/out/logger/nest-delivery.logger.js';
import { RedisStreamQueue } from './infrastructure/out/redis/redis-stream.queue.js';

const inPorts = [
  { provide: DELIVER_WEBHOOK, useClass: DeliverWebhookUseCase },
  { provide: PROCESS_WEBHOOK_QUEUE, useClass: ProcessWebhookQueueUseCase },
];

const outPorts = [
  { provide: DELIVERY_QUEUE, useExisting: RedisStreamQueue },
  { provide: WEBHOOK_SENDER, useClass: HttpWebhookSender },
  { provide: DELIVERY_LOGGER, useClass: NestDeliveryLogger },
  {
    provide: DELIVERY_POLICY,
    inject: [APP_CONFIG],
    useFactory: (config: AppConfig) => config.webhook,
  },
];

@Module({
  providers: [...inPorts, ...outPorts, RedisStreamQueue, WebhookWorker],
})
export class WebhooksModule {}
