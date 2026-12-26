import { randomUUID } from 'node:crypto';
import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { APP_CONFIG } from '../../../../../shared/config/app-config.js';
import type { AppConfig } from '../../../../../shared/config/app-config.types.js';
import { RedisKeys } from '../../../../../shared/redis/redis-keys.js';
import {
  closeRedisClient,
  createRedisClient,
} from '../../../../../shared/redis/redis.factory.js';
import type { DeliveryQueue } from '../../../application/ports/out/delivery-queue.port.js';
import type { QueuedDelivery } from '../../../domain/delivery.types.js';
import { DEAD_LETTER_SCRIPT } from './dead-letter.script.js';
import type { PendingEntry, StreamEntry } from './redis-stream.types.js';
import {
  CONSUMER_NAME_PREFIX,
  GROUP_START_ID,
  PENDING_PAGE_SIZE,
  STREAM_EVENT_FIELD,
} from './webhook-stream.constants.js';

@Injectable()
export class RedisStreamQueue implements DeliveryQueue, OnApplicationShutdown {
  private readonly consumerName = `${CONSUMER_NAME_PREFIX}${randomUUID()}`;
  private readonly client: Redis;

  constructor(
    @Inject(APP_CONFIG) config: AppConfig,
    private readonly keys: RedisKeys,
  ) {
    this.client = createRedisClient(config.redisUrl, 'webhooks');
  }

  async ensureGroup(): Promise<void> {
    try {
      await this.client.xgroup(
        'CREATE',
        this.keys.webhookStream,
        this.keys.webhookGroup,
        GROUP_START_ID,
        'MKSTREAM',
      );
    } catch (error) {
      if (!(error as Error).message.startsWith('BUSYGROUP')) {
        throw error;
      }
    }
  }

  async claimDue(
    idleMsFor: (previousAttempts: number) => number,
    limit: number,
  ): Promise<QueuedDelivery[]> {
    const claimed: QueuedDelivery[] = [];
    let pageStart = '-';
    while (claimed.length < limit) {
      const page = await this.readPendingPage(pageStart, idleMsFor(1));
      for (const [entryId, , idleMs, deliveries] of page) {
        const requiredIdleMs = idleMsFor(deliveries);
        if (claimed.length >= limit || idleMs < requiredIdleMs) {
          continue;
        }
        const entries = await this.claim(entryId, requiredIdleMs);
        claimed.push(...this.toDeliveries(entries, deliveries + 1));
      }

      if (page.length < PENDING_PAGE_SIZE) {
        break;
      }
      const [lastEntryId] = page[page.length - 1];
      pageStart = `(${lastEntryId}`;
    }
    return claimed;
  }

  async readNew(limit: number, blockMs: number): Promise<QueuedDelivery[]> {
    const blockArguments = blockMs > 0 ? ['BLOCK', blockMs] : [];
    const reply = (await this.client.call(
      'XREADGROUP',
      'GROUP',
      this.keys.webhookGroup,
      this.consumerName,
      'COUNT',
      limit,
      ...blockArguments,
      'STREAMS',
      this.keys.webhookStream,
      '>',
    )) as [stream: string, entries: StreamEntry[]][] | null;

    const entries = reply?.[0]?.[1] ?? [];
    return this.toDeliveries(entries, 1);
  }

  async complete(entryId: string): Promise<void> {
    const { webhookStream, webhookGroup } = this.keys;
    await this.client
      .multi()
      .xack(webhookStream, webhookGroup, entryId)
      .xdel(webhookStream, entryId)
      .exec();
  }

  async deadLetter(delivery: QueuedDelivery, reason: string): Promise<void> {
    const keys = [this.keys.webhookDeadLetterStream, this.keys.webhookStream];
    await this.client.eval(
      DEAD_LETTER_SCRIPT,
      keys.length,
      ...keys,
      this.keys.webhookGroup,
      delivery.entryId,
      delivery.body,
      reason,
    );
  }

  async leaveGroup(): Promise<void> {
    const { webhookStream, webhookGroup } = this.keys;
    const ownPending = (await this.client.xpending(
      webhookStream,
      webhookGroup,
      '-',
      '+',
      1,
      this.consumerName,
    )) as PendingEntry[];

    if (ownPending.length === 0) {
      await this.client.xgroup(
        'DELCONSUMER',
        webhookStream,
        webhookGroup,
        this.consumerName,
      );
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await closeRedisClient(this.client);
  }

  private async readPendingPage(
    pageStart: string,
    minimumIdle: number,
  ): Promise<PendingEntry[]> {
    return (await this.client.xpending(
      this.keys.webhookStream,
      this.keys.webhookGroup,
      'IDLE',
      minimumIdle,
      pageStart,
      '+',
      PENDING_PAGE_SIZE,
    )) as PendingEntry[];
  }

  private async claim(
    entryId: string,
    requiredIdleMs: number,
  ): Promise<StreamEntry[]> {
    return (await this.client.xclaim(
      this.keys.webhookStream,
      this.keys.webhookGroup,
      this.consumerName,
      requiredIdleMs,
      entryId,
    )) as StreamEntry[];
  }

  private toDeliveries(
    entries: StreamEntry[],
    attempt: number,
  ): QueuedDelivery[] {
    return entries.flatMap((entry) => {
      const [entryId, fields] = entry ?? [];
      const fieldIndex = fields?.indexOf(STREAM_EVENT_FIELD) ?? -1;
      if (!fields || fieldIndex < 0) {
        return [];
      }
      return [{ entryId, body: fields[fieldIndex + 1], attempt }];
    });
  }
}
