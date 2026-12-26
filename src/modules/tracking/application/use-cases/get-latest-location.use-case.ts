import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../../shared/domain/domain-error.js';
import type { SessionIdInput } from '../dtos/session-id.input.js';
import type { LocationOutput } from '../dtos/location.output.js';
import {
  SESSION_REPOSITORY,
  type SessionRepository,
} from '../ports/out/session-repository.port.js';
import { loadSession } from '../services/load-session.js';
import type { GetLatestLocation } from '../ports/in/get-latest-location.port.js';

@Injectable()
export class GetLatestLocationUseCase implements GetLatestLocation {
  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
  ) {}

  async execute({ sessionId }: SessionIdInput): Promise<LocationOutput> {
    const { session } = await loadSession(this.sessions, sessionId);
    if (!session.latestLocation) {
      throw new DomainError('LOCATION_NOT_FOUND', 'No location received yet');
    }
    return session.latestLocation;
  }
}
