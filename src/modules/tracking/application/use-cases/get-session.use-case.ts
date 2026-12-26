import { Inject, Injectable } from '@nestjs/common';
import type { SessionIdInput } from '../dtos/session-id.input.js';
import type { SessionOutput } from '../dtos/session.output.js';
import {
  SESSION_REPOSITORY,
  type SessionRepository,
} from '../ports/out/session-repository.port.js';
import { loadSession } from '../services/load-session.js';
import type { GetSession } from '../ports/in/get-session.port.js';

@Injectable()
export class GetSessionUseCase implements GetSession {
  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
  ) {}

  async execute({ sessionId }: SessionIdInput): Promise<SessionOutput> {
    const { session } = await loadSession(this.sessions, sessionId);
    return session;
  }
}
