import { REDIS_CHANNELS } from './redis-channels.constants.js';

export class RedisKeys {
  constructor(private readonly prefix: string) {}

  session(sessionId: string): string {
    return `${this.prefix}session:${sessionId}`;
  }

  get webhookStream(): string {
    return `${this.prefix}webhooks`;
  }

  get webhookDeadLetterStream(): string {
    return `${this.prefix}webhooks:dead`;
  }

  get webhookGroup(): string {
    return `${this.prefix}webhook-workers`;
  }

  get liveChannel(): string {
    return `${this.prefix}${REDIS_CHANNELS.trackingEvents}`;
  }
}
