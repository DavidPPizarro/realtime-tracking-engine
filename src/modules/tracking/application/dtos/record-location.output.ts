import type { RejectionReason } from '../../domain/session.types.js';
import type { CheckpointOutput } from './checkpoint.output.js';

export interface RecordLocationOutput {
  accepted: boolean;
  reason?: RejectionReason;
  completedCheckpoint?: CheckpointOutput;
}
