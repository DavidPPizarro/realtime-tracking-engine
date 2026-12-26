import { Logger } from '@nestjs/common';
import { Redis } from 'ioredis';
import { REDIS_CLIENT_OPTIONS } from './redis.constants.js';

export function createRedisClient(url: string, connectionName: string): Redis {
  const client = new Redis(url, { ...REDIS_CLIENT_OPTIONS });
  const logger = new Logger(`Redis:${connectionName}`);
  client.on('error', (error: Error) => logger.error(error.message));
  return client;
}

export async function closeRedisClient(client: Redis): Promise<void> {
  try {
    await client.quit();
  } catch {
    client.disconnect();
  }
}
