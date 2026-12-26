import type {
  CheckpointCompletedEvent,
  TrackingEvent,
} from '../../../domain/tracking-events.js';
import type { TrackingSession } from '../../../domain/session.types.js';

export const SESSION_REPOSITORY = Symbol('SessionRepository');

export interface VersionedSession {
  session: TrackingSession;
  version: string;
}

export interface SessionEffects {
  events?: CheckpointCompletedEvent[];
  live?: TrackingEvent[];
}

export interface SessionRepository {
  create(session: TrackingSession): Promise<void>;
  find(sessionId: string): Promise<VersionedSession | null>;

  commit(
    session: TrackingSession,
    expectedVersion: string,
    effects?: SessionEffects,
  ): Promise<boolean>;
}
