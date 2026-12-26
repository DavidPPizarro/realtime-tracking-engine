import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import type { Redis } from 'ioredis';
import { APP_CONFIG } from '../../../../../shared/config/app-config.js';
import type { AppConfig } from '../../../../../shared/config/app-config.types.js';
import { RedisKeys } from '../../../../../shared/redis/redis-keys.js';
import {
  closeRedisClient,
  createRedisClient,
} from '../../../../../shared/redis/redis.factory.js';
import type { LiveEventSubscriber } from '../../../application/ports/out/live-event-subscriber.port.js';
import type { TrackingEvent } from '../../../domain/tracking-events.js';

@Injectable()
export class RedisLiveEventSubscriber
  implements LiveEventSubscriber, OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new Logger(RedisLiveEventSubscriber.name);
  private readonly client: Redis;
  private listener: (event: TrackingEvent) => void = () => {};

  constructor(
    @Inject(APP_CONFIG) config: AppConfig,
    private readonly keys: RedisKeys,
  ) {
    this.client = createRedisClient(config.redisUrl, 'subscriber');
  }

  onEvent(listener: (event: TrackingEvent) => void): void {
    this.listener = listener;
  }

  async onModuleInit(): Promise<void> {
    this.client.on('message', (_channel: string, payload: string) => {
      try {
        this.listener(JSON.parse(payload) as TrackingEvent);
      } catch (error) {
        this.logger.error(`Dropped live message: ${(error as Error).message}`);
      }
    });
    await this.client.subscribe(this.keys.liveChannel);
  }

  async onApplicationShutdown(): Promise<void> {
    await closeRedisClient(this.client);
  }
}
