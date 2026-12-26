import { assertValidCheckpoints } from '../../checkpoints/domain/assert-valid-checkpoints.js';
import type {
  Checkpoint,
  LocationSample,
} from '../../checkpoints/domain/checkpoint.types.js';
import {
  evaluateLocation,
  nextPendingCheckpoint,
} from '../../checkpoints/domain/evaluate-checkpoint.js';
import { DomainError } from '../../../shared/domain/domain-error.js';
import type {
  LocationLimits,
  LocationOutcome,
  SessionStatus,
  TrackingSession,
} from './session.types.js';

export function createSession(
  sessionId: string,
  checkpoints: Checkpoint[],
  now: number,
): TrackingSession {
  assertValidCheckpoints(checkpoints);
  return {
    id: sessionId,
    status: 'CREATED',
    checkpoints,
    completedCheckpointIds: [],
    latestLocation: null,
    createdAt: now,
    startedAt: null,
    finishedAt: null,
  };
}

export function startSession(
  session: TrackingSession,
  now: number,
): TrackingSession {
  assertStatus(session, 'CREATED', 'IN_PROGRESS');
  return { ...session, status: 'IN_PROGRESS', startedAt: now };
}

export function finishSession(
  session: TrackingSession,
  now: number,
): TrackingSession {
  assertStatus(session, 'IN_PROGRESS', 'COMPLETED');
  return { ...session, status: 'COMPLETED', finishedAt: now };
}

export function applyLocation(
  session: TrackingSession,
  location: LocationSample,
  limits: LocationLimits,
  now: number,
): LocationOutcome {
  assertAcceptsLocations(session);

  if (location.timestamp > now + limits.maxFutureSkewMs) {
    return { accepted: false, reason: 'future' };
  }

  const pendingCheckpoint = nextPendingCheckpoint(
    session.checkpoints,
    session.completedCheckpointIds,
  );

  const verdict = evaluateLocation({
    location,
    checkpoint: pendingCheckpoint ?? session.checkpoints[0],
    lastTimestamp: session.latestLocation?.timestamp ?? null,
    maxAccuracyMeters: limits.maxAccuracyMeters,
  });

  if (verdict === 'ignored_accuracy') {
    return { accepted: false, reason: 'inaccurate' };
  }
  if (verdict === 'ignored_stale') {
    return { accepted: false, reason: 'stale' };
  }

  const completedCheckpoint = verdict === 'reached' ? pendingCheckpoint : null;
  return {
    accepted: true,
    completedCheckpoint,
    session: advanceSession(session, location, completedCheckpoint),
  };
}

function advanceSession(
  session: TrackingSession,
  location: LocationSample,
  completedCheckpoint: Checkpoint | null,
): TrackingSession {
  const completedCheckpointIds = completedCheckpoint
    ? [...session.completedCheckpointIds, completedCheckpoint.id]
    : session.completedCheckpointIds;

  return { ...session, latestLocation: location, completedCheckpointIds };
}

function assertStatus(
  session: TrackingSession,
  expectedStatus: SessionStatus,
  targetStatus: SessionStatus,
): void {
  if (session.status !== expectedStatus) {
    throw new DomainError(
      'INVALID_TRANSITION',
      `Cannot move a session from ${session.status} to ${targetStatus}`,
    );
  }
}

function assertAcceptsLocations(session: TrackingSession): void {
  if (session.status !== 'IN_PROGRESS') {
    throw new DomainError(
      'SESSION_NOT_IN_PROGRESS',
      `Session is ${session.status}; locations are only accepted while IN_PROGRESS`,
    );
  }
}
