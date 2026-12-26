import type { SessionIdInput } from '../../dtos/session-id.input.js';
import type { SessionOutput } from '../../dtos/session.output.js';

export const FINISH_SESSION = Symbol('FinishSession');

export interface FinishSession {
  execute(input: SessionIdInput): Promise<SessionOutput>;
}
