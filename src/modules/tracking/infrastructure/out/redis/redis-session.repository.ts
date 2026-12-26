import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { RedisKeys } from '../../../../../shared/redis/redis-keys.js';
import { REDIS } from '../../../../../shared/redis/redis.module.js';
import type {
  SessionEffects,
  SessionRepository,
  VersionedSession,
} from '../../../application/ports/out/session-repository.port.js';
import type { TrackingSession } from '../../../domain/session.types.js';
import { COMMIT_SESSION_SCRIPT } from './commit-session.script.js';

@Injectable()
export class RedisSessionRepository implements SessionRepository {
  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    private readonly keys: RedisKeys,
  ) {}

  async create(session: TrackingSession): Promise<void> {
    await this.redis.hset(this.keys.session(session.id), {
      version: 1,
      state: JSON.stringify(session),
    });
  }

  async find(sessionId: string): Promise<VersionedSession | null> {
    const [version, state] = await this.redis.hmget(
      this.keys.session(sessionId),
      'version',
      'state',
    );
    if (!version || !state) {
      return null;
    }
    return { version, session: JSON.parse(state) as TrackingSession };
  }

  async commit(
    session: TrackingSession,
    expectedVersion: string,
    { events = [], live = [] }: SessionEffects = {},
  ): Promise<boolean> {
    const keys = [this.keys.session(session.id), this.keys.webhookStream];
    const scriptArguments = [
      expectedVersion,
      JSON.stringify(session),
      this.keys.liveChannel,
      events.length,
      ...events.map((event) => JSON.stringify(event)),
      ...live.map((message) => JSON.stringify(message)),
    ];

    const committed = await this.redis.eval(
      COMMIT_SESSION_SCRIPT,
      keys.length,
      ...keys,
      ...scriptArguments,
    );
    return committed === 1;
  }
}
