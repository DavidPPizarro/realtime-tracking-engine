import { createHmac } from 'node:crypto';

const SIGNATURE_ALGORITHM = 'sha256';

export function signPayload(
  secret: string,
  timestamp: string,
  body: string,
): string {
  const digest = createHmac(SIGNATURE_ALGORITHM, secret)
    .update(`${timestamp}.${body}`)
    .digest('hex');
  return `${SIGNATURE_ALGORITHM}=${digest}`;
}
