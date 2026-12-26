export interface WebhookConfig {
  url?: string;
  secret: string;
  timeoutMs: number;
  maxAttempts: number;
  backoffBaseMs: number;
  backoffMaxMs: number;
  pollMs: number;
}

export interface AppConfig {
  host: string;
  port: number;
  redisUrl: string;
  keyPrefix: string;
  maxAccuracyMeters: number;
  maxFutureSkewMs: number;
  webhook: WebhookConfig;
}

export type Environment = Record<string, string | undefined>;
