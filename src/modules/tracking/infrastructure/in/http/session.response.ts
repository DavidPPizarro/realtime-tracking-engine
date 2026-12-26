import type { SessionStatus } from '../../../domain/session.types.js';
import type { CheckpointResponse } from '../dtos/checkpoint.response.js';
import type { LocationResponse } from '../dtos/location.response.js';

export class SessionResponse {
  id: string;
  status: SessionStatus;
  checkpoints: CheckpointResponse[];
  completedCheckpointIds: string[];
  latestLocation: LocationResponse | null;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
}
