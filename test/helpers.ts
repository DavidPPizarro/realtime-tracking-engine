import { createHmac, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Redis } from 'ioredis';
import { AppModule } from '../src/app.module.js';
import { loadConfig } from '../src/shared/config/app-config.js';

export const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:16381';
export const SECRET = 'e2e-secret-not-for-production';

export const testPrefix = () => `rte:test:${randomUUID()}:`;

export async function removeKeys(redis: Redis, prefix: string) {
  if (!prefix.startsWith('rte:test:')) throw new Error('Unsafe prefix');
  let cursor = '0';
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', `${prefix}*`);
    if (keys.length > 0) await redis.del(...keys);
    cursor = next;
  } while (cursor !== '0');
}

export async function startApp(env: Record<string, string>) {
  const config = loadConfig({
    REDIS_URL,
    PORT: '0',
    WEBHOOK_SECRET: SECRET,
    WEBHOOK_TIMEOUT_MS: '500',
    WEBHOOK_BACKOFF_BASE_MS: '100',
    WEBHOOK_POLL_MS: '50',
    WEBHOOK_MAX_ATTEMPTS: '3',
    ...env,
  });
  const app: INestApplication = await NestFactory.create(
    AppModule.register(config),
    { logger: false },
  );
  await app.listen(0, '127.0.0.1');
  return { app, url: await app.getUrl() };
}

export interface Received {
  headers: IncomingHttpHeaders;
  body: string;
  event: { id: string; type: string; data: any };
  signatureValid: boolean;
}

export async function startReceiver() {
  const received: Received[] = [];
  const state = { status: (_delivery: number): number => 200 };
  const server = createServer((request, response) => {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', (chunk: string) => (body += chunk));
    request.on('end', () => {
      const timestamp = request.headers['x-rte-timestamp'] as string;
      const expected = `sha256=${createHmac('sha256', SECRET)
        .update(`${timestamp}.${body}`)
        .digest('hex')}`;
      received.push({
        headers: request.headers,
        body,
        event: JSON.parse(body) as Received['event'],
        signatureValid: request.headers['x-rte-signature'] === expected,
      });
      response.writeHead(state.status(received.length)).end();
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/hook`,
    received,
    state,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

export async function api(
  url: string,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
) {
  const response = await fetch(`${url}${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : {},
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  return { status: response.status, body: (await response.json()) as any };
}
