import { setTimeout as sleep } from 'node:timers/promises';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { APP_CONFIG } from '../../../../../shared/config/app-config.js';
import type { AppConfig } from '../../../../../shared/config/app-config.types.js';
import {
  PROCESS_WEBHOOK_QUEUE,
  type ProcessWebhookQueue,
} from '../../../application/ports/in/process-webhook-queue.port.js';
import { RedisStreamQueue } from '../../out/redis/redis-stream.queue.js';

@Injectable()
export class WebhookWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WebhookWorker.name);
  private running = false;
  private loop: Promise<void> = Promise.resolve();

  constructor(
    @Inject(PROCESS_WEBHOOK_QUEUE)
    private readonly processQueue: ProcessWebhookQueue,
    private readonly queue: RedisStreamQueue,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.config.webhook.url) {
      this.logger.warn('WEBHOOK_URL is not set: events are queued, not sent');
      return;
    }
    await this.queue.ensureGroup();
    this.running = true;
    this.loop = this.run();
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.running) {
      return;
    }
    this.running = false;
    await this.loop;
    await this.queue
      .leaveGroup()
      .catch((error: Error) => this.logger.warn(error.message));
  }

  private async run(): Promise<void> {
    while (this.running) {
      try {
        await this.processQueue.execute();
      } catch (error) {
        await this.recover(error as Error);
      }
    }
  }

  private async recover(error: Error): Promise<void> {
    this.logger.error(error.message);
    await sleep(this.config.webhook.pollMs);
    // El stream se eliminó mientras estaba en uso: hay que recrear el grupo.
    if (error.message.startsWith('NOGROUP')) {
      await this.queue.ensureGroup().catch(() => {});
    }
  }
}
