import type {
  AppConfig,
  Environment,
  WebhookConfig,
} from './app-config.types.js';
import {
  CONFIG_DEFAULTS,
  KEY_NAMESPACE,
  MIN_SECRET_LENGTH,
  WEBHOOK_DEFAULTS,
} from './config.constants.js';

export const APP_CONFIG = Symbol('AppConfig');

export function loadConfig(environment: Environment): AppConfig {
  const keyPrefix = readKeyPrefix(environment);
  const url = environment.WEBHOOK_URL || undefined;
  const secret = environment.WEBHOOK_SECRET ?? '';
  if (url) {
    assertValidWebhook(url, secret);
  }

  return {
    host: environment.HOST || CONFIG_DEFAULTS.host,
    port: readInteger(environment, 'PORT', CONFIG_DEFAULTS.port),
    redisUrl: environment.REDIS_URL || CONFIG_DEFAULTS.redisUrl,
    keyPrefix,
    maxAccuracyMeters: readInteger(
      environment,
      'MAX_ACCURACY_METERS',
      CONFIG_DEFAULTS.maxAccuracyMeters,
    ),
    maxFutureSkewMs: readInteger(
      environment,
      'MAX_FUTURE_SKEW_MS',
      CONFIG_DEFAULTS.maxFutureSkewMs,
    ),
    webhook: readWebhookConfig(environment, url, secret),
  };
}

function readKeyPrefix(environment: Environment): string {
  const keyPrefix = environment.REDIS_KEY_PREFIX || KEY_NAMESPACE;
  if (!keyPrefix.startsWith(KEY_NAMESPACE)) {
    throw new Error(`REDIS_KEY_PREFIX must start with "${KEY_NAMESPACE}"`);
  }
  return keyPrefix;
}

function assertValidWebhook(url: string, secret: string): void {
  const parsedUrl = URL.parse(url);
  if (parsedUrl?.protocol !== 'http:' && parsedUrl?.protocol !== 'https:') {
    throw new Error('WEBHOOK_URL must be an http(s) URL');
  }
  if (parsedUrl.username || parsedUrl.password) {
    throw new Error('WEBHOOK_URL must not contain credentials');
  }
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `WEBHOOK_SECRET must have at least ${MIN_SECRET_LENGTH} characters`,
    );
  }
}

function readWebhookConfig(
  environment: Environment,
  url: string | undefined,
  secret: string,
): WebhookConfig {
  const readPositive = (name: string, fallback: number) =>
    readInteger(environment, name, fallback, 1);

  return {
    url,
    secret,
    timeoutMs: readPositive('WEBHOOK_TIMEOUT_MS', WEBHOOK_DEFAULTS.timeoutMs),
    maxAttempts: readPositive(
      'WEBHOOK_MAX_ATTEMPTS',
      WEBHOOK_DEFAULTS.maxAttempts,
    ),
    backoffBaseMs: readPositive(
      'WEBHOOK_BACKOFF_BASE_MS',
      WEBHOOK_DEFAULTS.backoffBaseMs,
    ),
    backoffMaxMs: readPositive(
      'WEBHOOK_BACKOFF_MAX_MS',
      WEBHOOK_DEFAULTS.backoffMaxMs,
    ),
    pollMs: readPositive('WEBHOOK_POLL_MS', WEBHOOK_DEFAULTS.pollMs),
  };
}

function readInteger(
  environment: Environment,
  name: string,
  fallback: number,
  minimum = 0,
): number {
  const rawValue = environment[name];
  if (rawValue === undefined || rawValue === '') {
    return fallback;
  }

  const value = Number(rawValue);
  if (!Number.isInteger(value) || value < minimum) {
    throw new Error(`${name} must be an integer >= ${minimum}`);
  }
  return value;
}
