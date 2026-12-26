import type { SessionIdInput } from '../../dtos/session-id.input.js';
import type { SessionOutput } from '../../dtos/session.output.js';

export const START_SESSION = Symbol('StartSession');

export interface StartSession {
  execute(input: SessionIdInput): Promise<SessionOutput>;
}
