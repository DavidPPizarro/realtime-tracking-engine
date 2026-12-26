import type { SessionStatus } from '../../domain/session.types.js';
import type { CheckpointOutput } from './checkpoint.output.js';
import type { LocationOutput } from './location.output.js';

export interface SessionOutput {
  id: string;
  status: SessionStatus;
  checkpoints: CheckpointOutput[];
  completedCheckpointIds: string[];
  latestLocation: LocationOutput | null;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
}
