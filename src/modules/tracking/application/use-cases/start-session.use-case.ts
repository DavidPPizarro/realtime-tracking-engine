import { Inject, Injectable } from '@nestjs/common';
import { startSession } from '../../domain/session.js';
import { sessionStarted } from '../../domain/tracking-events.js';
import type { SessionIdInput } from '../dtos/session-id.input.js';
import type { SessionOutput } from '../dtos/session.output.js';
import { CLOCK, type Clock } from '../ports/out/clock.port.js';
import {
  SESSION_REPOSITORY,
  type SessionRepository,
} from '../ports/out/session-repository.port.js';
import { updateSession } from '../services/update-session.js';
import type { StartSession } from '../ports/in/start-session.port.js';

@Injectable()
export class StartSessionUseCase implements StartSession {
  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  execute({ sessionId }: SessionIdInput): Promise<SessionOutput> {
    return updateSession(this.sessions, sessionId, (current) => {
      const now = this.clock.now();
      const session = startSession(current, now);
      const effects = { live: [sessionStarted(sessionId, now)] };
      return { result: session, write: { session, effects } };
    });
  }
}
