/** Toda clave y canal de Redis debe empezar así para no tocar datos ajenos. */
export const KEY_NAMESPACE = 'rte:';

export const MIN_SECRET_LENGTH = 16;

export const CONFIG_DEFAULTS = {
  host: '127.0.0.1',
  port: 3000,
  redisUrl: 'redis://127.0.0.1:16381',
  maxAccuracyMeters: 50,
  maxFutureSkewMs: 60_000,
} as const;

export const WEBHOOK_DEFAULTS = {
  timeoutMs: 5000,
  maxAttempts: 5,
  backoffBaseMs: 1000,
  backoffMaxMs: 60_000,
  pollMs: 500,
} as const;
