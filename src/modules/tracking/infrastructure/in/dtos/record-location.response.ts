import type { RejectionReason } from '../../../domain/session.types.js';
import type { CheckpointResponse } from './checkpoint.response.js';

export class RecordLocationResponse {
  accepted: boolean;
  reason?: RejectionReason;
  completedCheckpoint?: CheckpointResponse;
}
