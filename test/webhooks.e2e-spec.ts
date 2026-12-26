import { randomUUID } from 'node:crypto';
import { Redis } from 'ioredis';
import { RedisSessionRepository } from '../src/modules/tracking/infrastructure/out/redis/redis-session.repository.js';
import type { TrackingSession } from '../src/modules/tracking/domain/session.types.js';
import { RedisKeys } from '../src/shared/redis/redis-keys.js';
import {
  REDIS_URL,
  removeKeys,
  startApp,
  startReceiver,
  testPrefix,
} from './helpers.js';

// Estas pruebas alimentan Redis directamente, así que ejercitan el
// almacenamiento y la entrega sin depender de las reglas de puntos de control.
describe('atomic commit and durable delivery', () => {
  const redis = new Redis(REDIS_URL);
  let prefix: string;
  let keys: RedisKeys;
  let receiver: Awaited<ReturnType<typeof startReceiver>>;
  let instance: Awaited<ReturnType<typeof startApp>> | undefined;

  beforeEach(async () => {
    prefix = testPrefix();
    keys = new RedisKeys(prefix);
    receiver = await startReceiver();
  });

  afterEach(async () => {
    await instance?.app.close();
    instance = undefined;
    await receiver.close();
    await removeKeys(redis, prefix);
  });

  afterAll(async () => {
    await redis.quit();
  });

  const start = async (env: Record<string, string> = {}) => {
    instance = await startApp({
      REDIS_KEY_PREFIX: prefix,
      WEBHOOK_URL: receiver.url,
      ...env,
    });
  };

  const newEvent = () => ({
    id: randomUUID(),
    type: 'checkpoint.completed' as const,
    occurredAt: Date.now(),
    data: {} as never,
  });

  const enqueue = async () => {
    const event = newEvent();
    await redis.xadd(keys.webhookStream, '*', 'event', JSON.stringify(event));
    return event;
  };

  const expectDrained = async () => {
    expect(await redis.xlen(keys.webhookStream)).toBe(0);
    const [pending] = (await redis.xpending(
      keys.webhookStream,
      keys.webhookGroup,
    )) as [number];
    expect(pending).toBe(0);
  };

  it('lets only one of many concurrent writers queue its event', async () => {
    const repository = new RedisSessionRepository(redis, keys);
    const session = { id: randomUUID() } as TrackingSession;
    await repository.create(session);

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        repository.commit(session, '1', { events: [newEvent()] }),
      ),
    );

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await redis.xlen(keys.webhookStream)).toBe(1);
  });

  it('delivers, with a valid signature, events queued while off', async () => {
    const event = await enqueue();
    await start();
    await vi.waitFor(expectDrained, { timeout: 5000 });
    expect(receiver.received).toHaveLength(1);
    expect(receiver.received[0].signatureValid).toBe(true);
    expect(receiver.received[0].headers['x-rte-event-id']).toBe(event.id);
  });

  it('retries with growing delays and keeps the event id', async () => {
    const times: number[] = [];
    receiver.state.status = (delivery) => {
      times.push(Date.now());
      return delivery < 3 ? 500 : 200;
    };
    await start();
    const event = await enqueue();
    await vi.waitFor(() => expect(receiver.received).toHaveLength(3), {
      timeout: 5000,
    });
    await vi.waitFor(expectDrained);
    expect(receiver.received.map((delivery) => delivery.event.id)).toEqual(
      Array(3).fill(event.id),
    );
    // Tiempo límite (500) más la espera (100 y luego 200).
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(580);
    expect(times[2] - times[1]).toBeGreaterThanOrEqual(680);
    expect(await redis.xlen(keys.webhookDeadLetterStream)).toBe(0);
  });

  it('dead-letters after the last attempt, treating a timeout as failure', async () => {
    receiver.state.status = () => 500;
    await start();
    await enqueue();
    await vi.waitFor(
      async () =>
        expect(await redis.xlen(keys.webhookDeadLetterStream)).toBe(1),
      { timeout: 8000 },
    );
    expect(receiver.received).toHaveLength(3);
    await expectDrained();
  });

  it('keeps the event pending when the dead letter cannot be stored', async () => {
    // Una cadena donde debería haber un stream hace fallar XADD con WRONGTYPE.
    await redis.set(keys.webhookDeadLetterStream, 'not a stream');
    receiver.state.status = () => 500;
    await start({ WEBHOOK_MAX_ATTEMPTS: '1' });
    const event = await enqueue();

    // Esperar un segundo intento de consumo, posterior al traslado fallido.
    await vi.waitFor(
      async () => {
        const [entry] = (await redis.xpending(
          keys.webhookStream,
          keys.webhookGroup,
          '-',
          '+',
          1,
        )) as [string, string, number, number][];
        expect(entry?.[3]).toBeGreaterThanOrEqual(2);
      },
      { timeout: 5000 },
    );
    expect(await redis.xlen(keys.webhookStream)).toBe(1);

    await redis.del(keys.webhookDeadLetterStream);
    await vi.waitFor(
      async () =>
        expect(await redis.xlen(keys.webhookDeadLetterStream)).toBe(1),
      { timeout: 5000 },
    );
    await expectDrained();
    const [[, fields]] = await redis.xrange(
      keys.webhookDeadLetterStream,
      '-',
      '+',
    );
    expect(JSON.parse(fields[1]).id).toBe(event.id);
    expect(receiver.received).toHaveLength(1);
  });

  it('reclaims entries left pending by a crashed consumer', async () => {
    await redis.xgroup(
      'CREATE',
      keys.webhookStream,
      keys.webhookGroup,
      '0',
      'MKSTREAM',
    );
    const event = await enqueue();
    await redis.xreadgroup(
      'GROUP',
      keys.webhookGroup,
      'crashed-consumer',
      'STREAMS',
      keys.webhookStream,
      '>',
    );

    await start();
    await vi.waitFor(() => expect(receiver.received).toHaveLength(1), {
      timeout: 5000,
    });
    await vi.waitFor(expectDrained);
    expect(receiver.received[0].event.id).toBe(event.id);
  });
});
