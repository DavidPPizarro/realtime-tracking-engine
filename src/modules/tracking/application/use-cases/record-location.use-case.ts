import { Inject, Injectable } from '@nestjs/common';
import type {
  Checkpoint,
  LocationSample,
} from '../../../checkpoints/domain/checkpoint.types.js';
import {
  CHECKPOINT_COMPLETED_EVENT,
  type CheckpointCompletedEvent,
  checkpointCompleted,
  locationUpdated,
} from '../../domain/tracking-events.js';
import { applyLocation } from '../../domain/session.js';
import type {
  LocationLimits,
  TrackingSession,
} from '../../domain/session.types.js';
import type { RecordLocationInput } from '../dtos/record-location.input.js';
import type { RecordLocationOutput } from '../dtos/record-location.output.js';
import { CLOCK, type Clock } from '../ports/out/clock.port.js';
import {
  ID_GENERATOR,
  type IdGenerator,
} from '../ports/out/id-generator.port.js';
import {
  SESSION_REPOSITORY,
  type SessionEffects,
  type SessionRepository,
} from '../ports/out/session-repository.port.js';
import { LOCATION_LIMITS } from '../ports/out/location-limits.port.js';
import {
  type SessionChange,
  updateSession,
} from '../services/update-session.js';
import type { RecordLocation } from '../ports/in/record-location.port.js';

@Injectable()
export class RecordLocationUseCase implements RecordLocation {
  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(ID_GENERATOR) private readonly idGenerator: IdGenerator,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(LOCATION_LIMITS) private readonly limits: LocationLimits,
  ) {}

  execute({
    sessionId,
    location,
  }: RecordLocationInput): Promise<RecordLocationOutput> {
    return updateSession(this.sessions, sessionId, (session) =>
      this.decide(session, location),
    );
  }

  private decide(
    session: TrackingSession,
    location: LocationSample,
  ): SessionChange<RecordLocationOutput> {
    const now = this.clock.now();
    const outcome = applyLocation(session, location, this.limits, now);
    if (!outcome.accepted) {
      return { result: { accepted: false, reason: outcome.reason } };
    }

    const { completedCheckpoint } = outcome;
    const effects = this.buildEffects(
      session.id,
      location,
      completedCheckpoint,
      now,
    );
    const result: RecordLocationOutput = { accepted: true };
    if (completedCheckpoint) {
      result.completedCheckpoint = completedCheckpoint;
    }
    return { result, write: { session: outcome.session, effects } };
  }

  private buildEffects(
    sessionId: string,
    location: LocationSample,
    completedCheckpoint: Checkpoint | null,
    occurredAt: number,
  ): SessionEffects {
    const locationEvent = locationUpdated(sessionId, location);
    if (!completedCheckpoint) {
      return { events: [], live: [locationEvent] };
    }

    const event: CheckpointCompletedEvent = {
      id: this.idGenerator.generate(),
      type: CHECKPOINT_COMPLETED_EVENT,
      occurredAt,
      data: { sessionId, checkpoint: completedCheckpoint, location },
    };
    return {
      events: [event],
      live: [locationEvent, checkpointCompleted(event)],
    };
  }
}
