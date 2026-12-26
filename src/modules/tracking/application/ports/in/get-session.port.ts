import type { SessionIdInput } from '../../dtos/session-id.input.js';
import type { SessionOutput } from '../../dtos/session.output.js';

export const GET_SESSION = Symbol('GetSession');

export interface GetSession {
  execute(input: SessionIdInput): Promise<SessionOutput>;
}
