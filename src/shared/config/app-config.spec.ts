import { loadConfig } from './app-config.js';

describe('loadConfig', () => {
  it('defaults to loopback and the local Redis', () => {
    expect(loadConfig({})).toMatchObject({
      host: '127.0.0.1',
      redisUrl: 'redis://127.0.0.1:16381',
      keyPrefix: 'rte:',
    });
  });

  it('refuses a key prefix outside "rte:"', () => {
    expect(() => loadConfig({ REDIS_KEY_PREFIX: 'queue:' })).toThrow('rte:');
  });

  it('refuses credentials in the webhook URL without echoing them', () => {
    for (const userInfo of ['user:hunter2', 'user', ':hunter2']) {
      expect(() =>
        loadConfig({
          WEBHOOK_URL: `https://${userInfo}@example.test/hook`,
          WEBHOOK_SECRET: 'x'.repeat(16),
        }),
      ).toThrow(/^WEBHOOK_URL must not contain credentials$/);
    }
  });

  it('refuses a webhook URL without a strong secret', () => {
    const url = 'http://127.0.0.1:9/hook';
    expect(() => loadConfig({ WEBHOOK_URL: url })).toThrow('WEBHOOK_SECRET');
    expect(() =>
      loadConfig({ WEBHOOK_URL: 'file:///x', WEBHOOK_SECRET: 'x'.repeat(16) }),
    ).toThrow('WEBHOOK_URL');
  });
});
