import type {
  Checkpoint,
  LocationSample,
} from '../../checkpoints/domain/checkpoint.types.js';

export const LOCATION_UPDATED_EVENT = 'location.updated';
export const CHECKPOINT_COMPLETED_EVENT = 'checkpoint.completed';
export const SESSION_STARTED_EVENT = 'session.started';
export const SESSION_FINISHED_EVENT = 'session.finished';

export interface CheckpointCompletedEvent {
  id: string;
  type: typeof CHECKPOINT_COMPLETED_EVENT;
  occurredAt: number;
  data: {
    sessionId: string;
    checkpoint: Checkpoint;
    location: LocationSample;
  };
}

export type TrackingEvent =
  | {
      event: typeof LOCATION_UPDATED_EVENT;
      sessionId: string;
      data: { sessionId: string; location: LocationSample };
    }
  | {
      event: typeof CHECKPOINT_COMPLETED_EVENT;
      sessionId: string;
      data: CheckpointCompletedEvent;
    }
  | {
      event: typeof SESSION_STARTED_EVENT;
      sessionId: string;
      data: { sessionId: string; startedAt: number };
    }
  | {
      event: typeof SESSION_FINISHED_EVENT;
      sessionId: string;
      data: { sessionId: string; finishedAt: number };
    };

export function locationUpdated(
  sessionId: string,
  location: LocationSample,
): TrackingEvent {
  return {
    event: LOCATION_UPDATED_EVENT,
    sessionId,
    data: { sessionId, location },
  };
}

export function checkpointCompleted(
  completion: CheckpointCompletedEvent,
): TrackingEvent {
  return {
    event: CHECKPOINT_COMPLETED_EVENT,
    sessionId: completion.data.sessionId,
    data: completion,
  };
}

export function sessionStarted(
  sessionId: string,
  startedAt: number,
): TrackingEvent {
  return {
    event: SESSION_STARTED_EVENT,
    sessionId,
    data: { sessionId, startedAt },
  };
}

export function sessionFinished(
  sessionId: string,
  finishedAt: number,
): TrackingEvent {
  return {
    event: SESSION_FINISHED_EVENT,
    sessionId,
    data: { sessionId, finishedAt },
  };
}
