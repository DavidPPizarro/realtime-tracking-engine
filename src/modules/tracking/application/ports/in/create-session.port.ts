import type { CreateSessionInput } from '../../dtos/create-session.input.js';
import type { SessionOutput } from '../../dtos/session.output.js';

export const CREATE_SESSION = Symbol('CreateSession');

export interface CreateSession {
  execute(input: CreateSessionInput): Promise<SessionOutput>;
}
