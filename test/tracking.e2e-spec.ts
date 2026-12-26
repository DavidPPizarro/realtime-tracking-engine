import { Redis } from 'ioredis';
import { io, type Socket } from 'socket.io-client';
import {
  api,
  REDIS_URL,
  removeKeys,
  startApp,
  startReceiver,
  testPrefix,
} from './helpers.js';

const checkpoints = [1, 2, 3].map((sequence) => ({
  sequence,
  latitude: 10 + sequence / 100,
  longitude: 10,
  radiusMeters: 50,
}));

let clock = Date.now() - 30_000;
const sample = (sequence: number, accuracy = 5) => ({
  latitude: 10 + sequence / 100,
  longitude: 10,
  accuracy,
  timestamp: ++clock,
});

describe('tracking across two app instances', () => {
  const prefix = testPrefix();
  const redis = new Redis(REDIS_URL);
  let receiver: Awaited<ReturnType<typeof startReceiver>>;
  let firstInstance: Awaited<ReturnType<typeof startApp>>;
  let secondInstance: Awaited<ReturnType<typeof startApp>>;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    receiver = await startReceiver();
    const env = { REDIS_KEY_PREFIX: prefix, WEBHOOK_URL: receiver.url };
    firstInstance = await startApp(env);
    secondInstance = await startApp(env);
  });

  afterEach(() => {
    sockets.splice(0).forEach((socket) => socket.disconnect());
    receiver.received.length = 0;
  });

  afterAll(async () => {
    await firstInstance?.app.close();
    await secondInstance?.app.close();
    await receiver?.close();
    await removeKeys(redis, prefix);
    await redis.quit();
  });

  async function connect(url: string) {
    const socket = io(url, { transports: ['websocket'] });
    sockets.push(socket);
    const events: { name: string; data: any }[] = [];
    socket.onAny((name: string, data: unknown) => events.push({ name, data }));
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
    });
    const send = (name: string, data: unknown) =>
      socket.timeout(5000).emitWithAck(name, data) as Promise<any>;
    const named = (name: string) =>
      events.filter((received) => received.name === name);
    return { send, named };
  }

  async function newSession(start = true) {
    const { body } = await api(firstInstance.url, 'POST', '/sessions', {
      checkpoints,
    });
    if (start)
      await api(firstInstance.url, 'POST', `/sessions/${body.data.id}/start`);
    return body.data.id as string;
  }

  it('rejects invalid input', async () => {
    for (const body of [
      { checkpoints: [] },
      { checkpoints: [[]] },
      { checkpoints: [[checkpoints[0], checkpoints[1]]] },
      { checkpoints: [{ ...checkpoints[0], latitude: 91 }] },
      { checkpoints: [checkpoints[0], checkpoints[0]] },
      { checkpoints, webhookUrl: 'http://attacker.invalid' },
    ]) {
      expect(
        (await api(firstInstance.url, 'POST', '/sessions', body)).status,
      ).toBe(400);
    }
    const sessionId = await newSession();
    const bad = await api(
      firstInstance.url,
      'POST',
      `/sessions/${sessionId}/locations`,
      {
        latitude: '10',
      },
    );
    expect(bad.status).toBe(400);
    expect(bad.body).toMatchObject({ success: false, statusCode: 400 });

    const client = await connect(firstInstance.url);
    const ack = await client.send('location.publish', { sessionId: 'nope' });
    expect(ack).toMatchObject({
      ok: false,
      error: { code: 'INVALID_PAYLOAD' },
    });
  });

  it('enforces state transitions', async () => {
    const sessionId = await newSession(false);
    const post = (path: string, body?: unknown) =>
      api(secondInstance.url, 'POST', `/sessions/${sessionId}/${path}`, body);

    expect((await post('finish')).status).toBe(409);
    expect((await post('locations', sample(1))).status).toBe(409);
    expect((await post('start')).body.data.status).toBe('IN_PROGRESS');
    expect((await post('start')).status).toBe(409);
    expect((await post('finish')).body.data.status).toBe('COMPLETED');
    expect((await post('finish')).status).toBe(409);
    expect((await post('locations', sample(1))).status).toBe(409);

    const unknown = '00000000-0000-4000-8000-000000000000';
    const missing = await api(
      firstInstance.url,
      'POST',
      `/sessions/${unknown}/start`,
    );
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({
      success: false,
      statusCode: 404,
      code: 'SESSION_NOT_FOUND',
    });
  });

  it('runs the full flow with live events and a signed webhook', async () => {
    const sessionId = await newSession();
    const watcher = await connect(secondInstance.url);
    expect(
      await watcher.send('session.subscribe', { sessionId }),
    ).toMatchObject({ ok: true, status: 'IN_PROGRESS', latestLocation: null });
    const device = await connect(firstInstance.url);
    const publish = (location: ReturnType<typeof sample>) =>
      device.send('location.publish', { sessionId, ...location });

    expect(await publish(sample(1, 500))).toMatchObject({
      ok: true,
      accepted: false,
      reason: 'inaccurate',
    });
    // El punto de control 2 antes del 1 no cuenta.
    const early = await publish(sample(2));
    expect(early).toMatchObject({ ok: true, accepted: true });
    expect(early.completedCheckpoint).toBeUndefined();

    const inside = sample(1);
    expect((await publish(inside)).completedCheckpoint.sequence).toBe(1);
    expect(await publish(inside)).toMatchObject({ reason: 'stale' });

    await vi.waitFor(() => {
      expect(receiver.received).toHaveLength(1);
      expect(watcher.named('location.updated')).toHaveLength(2);
      expect(watcher.named('checkpoint.completed')).toHaveLength(1);
    });
    const [delivery] = receiver.received;
    expect(delivery.signatureValid).toBe(true);
    expect(delivery.headers['x-rte-event-id']).toBe(delivery.event.id);
    expect(delivery.event).toMatchObject({
      type: 'checkpoint.completed',
      data: { sessionId, checkpoint: { sequence: 1 }, location: inside },
    });

    const latest = await api(
      secondInstance.url,
      'GET',
      `/sessions/${sessionId}/location`,
    );
    expect(latest.body).toEqual({ success: true, data: inside });

    const late = await connect(firstInstance.url);
    const snapshot = await late.send('session.subscribe', { sessionId });
    expect(snapshot.latestLocation).toEqual(inside);
    await vi.waitFor(() =>
      expect(late.named('location.updated')).toHaveLength(1),
    );

    const finished = await api(
      firstInstance.url,
      'POST',
      `/sessions/${sessionId}/finish`,
    );
    expect(finished.body.data.status).toBe('COMPLETED');
  });

  it('emits session start and finish once on every instance', async () => {
    const sessionId = await newSession(false);
    const watchers = [
      await connect(firstInstance.url),
      await connect(secondInstance.url),
    ];
    for (const watcher of watchers) {
      await watcher.send('session.subscribe', { sessionId });
    }
    const post = (url: string, action: 'start' | 'finish') =>
      api(url, 'POST', `/sessions/${sessionId}/${action}`);

    const started = await post(firstInstance.url, 'start');
    // Una transición rechazada no publica nada.
    expect((await post(secondInstance.url, 'start')).status).toBe(409);
    const finished = await post(secondInstance.url, 'finish');
    expect((await post(firstInstance.url, 'finish')).status).toBe(409);

    await vi.waitFor(() => {
      for (const watcher of watchers) {
        expect(watcher.named('session.finished')).not.toHaveLength(0);
      }
    });
    // Margen para que aparezca un posible duplicado.
    await new Promise((resolve) => setTimeout(resolve, 200));

    for (const watcher of watchers) {
      expect(watcher.named('session.started')).toEqual([
        {
          name: 'session.started',
          data: { sessionId, startedAt: started.body.data.startedAt },
        },
      ]);
      expect(watcher.named('session.finished')).toEqual([
        {
          name: 'session.finished',
          data: { sessionId, finishedAt: finished.body.data.finishedAt },
        },
      ]);
    }
    expect(receiver.received).toHaveLength(0);
    expect(await redis.xlen(`${prefix}webhooks`)).toBe(0);
  });

  it('completes each checkpoint exactly once under concurrency', async () => {
    const sessionId = await newSession();
    const watcher = await connect(secondInstance.url);
    await watcher.send('session.subscribe', { sessionId });

    for (const { sequence } of checkpoints) {
      const results = await Promise.all(
        Array.from({ length: 30 }, (_, index) =>
          api(
            index % 2 ? firstInstance.url : secondInstance.url,
            'POST',
            `/sessions/${sessionId}/locations`,
            sample(sequence),
          ),
        ),
      );
      expect(results.map((response) => response.status)).toEqual(
        Array(30).fill(200),
      );
      expect(
        results.filter((response) => response.body.data.completedCheckpoint),
      ).toHaveLength(1);
    }

    await vi.waitFor(async () => {
      expect(await redis.xlen(`${prefix}webhooks`)).toBe(0);
      expect(watcher.named('checkpoint.completed')).toHaveLength(3);
    });
    expect(
      receiver.received
        .map((response) => response.event.data.checkpoint.sequence as number)
        .sort((first, second) => first - second),
    ).toEqual([1, 2, 3]);
    expect(
      new Set(receiver.received.map((response) => response.event.id)).size,
    ).toBe(3);
  });
});
