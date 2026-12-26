import { backoffDelayMs } from './retry-policy.js';
import { signPayload } from './signature.js';

describe('backoffDelayMs', () => {
  it('doubles per attempt up to the maximum', () => {
    expect(
      [1, 2, 3, 4, 5].map((attempt) => backoffDelayMs(attempt, 100, 500)),
    ).toEqual([100, 200, 400, 500, 500]);
  });
});

describe('signPayload', () => {
  it('depends on the secret, the timestamp and the body', () => {
    const signature = signPayload('secret', '1', 'body');
    expect(signature).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(signPayload('secret', '1', 'body')).toBe(signature);
    expect(signPayload('other', '1', 'body')).not.toBe(signature);
    expect(signPayload('secret', '2', 'body')).not.toBe(signature);
    expect(signPayload('secret', '1', 'Body')).not.toBe(signature);
  });
});
