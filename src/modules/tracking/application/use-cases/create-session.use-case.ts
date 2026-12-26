import { Inject, Injectable } from '@nestjs/common';
import { createSession } from '../../domain/session.js';
import type { CreateSessionInput } from '../dtos/create-session.input.js';
import type { SessionOutput } from '../dtos/session.output.js';
import { CLOCK, type Clock } from '../ports/out/clock.port.js';
import {
  ID_GENERATOR,
  type IdGenerator,
} from '../ports/out/id-generator.port.js';
import {
  SESSION_REPOSITORY,
  type SessionRepository,
} from '../ports/out/session-repository.port.js';
import type { CreateSession } from '../ports/in/create-session.port.js';

@Injectable()
export class CreateSessionUseCase implements CreateSession {
  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(ID_GENERATOR) private readonly idGenerator: IdGenerator,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(input: CreateSessionInput): Promise<SessionOutput> {
    const sessionId = this.idGenerator.generate();
    const checkpoints = input.checkpoints.map((checkpoint) => ({
      ...checkpoint,
      id: this.idGenerator.generate(),
    }));
    const session = createSession(sessionId, checkpoints, this.clock.now());

    await this.sessions.create(session);
    return session;
  }
}
