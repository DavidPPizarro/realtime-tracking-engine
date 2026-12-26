import type {
  Checkpoint,
  LocationSample,
} from '../../checkpoints/domain/checkpoint.types.js';

export type SessionStatus = 'CREATED' | 'IN_PROGRESS' | 'COMPLETED';

export interface TrackingSession {
  id: string;
  status: SessionStatus;
  checkpoints: Checkpoint[];
  completedCheckpointIds: string[];
  latestLocation: LocationSample | null;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
}

export interface LocationLimits {
  maxAccuracyMeters: number;
  maxFutureSkewMs: number;
}

export type RejectionReason = 'inaccurate' | 'future' | 'stale';

export type LocationOutcome =
  | { accepted: false; reason: RejectionReason }
  | {
      accepted: true;
      session: TrackingSession;
      completedCheckpoint: Checkpoint | null;
    };
