import { DomainError } from '../../../shared/domain/domain-error.js';
import type { Checkpoint } from './checkpoint.types.js';

export function assertValidCheckpoints(checkpoints: Checkpoint[]): void {
  if (checkpoints.length === 0) {
    throw new DomainError(
      'INVALID_CHECKPOINTS',
      'At least one checkpoint is required',
    );
  }

  const uniqueSequences = new Set(
    checkpoints.map((checkpoint) => checkpoint.sequence),
  );
  if (uniqueSequences.size !== checkpoints.length) {
    throw new DomainError(
      'INVALID_CHECKPOINTS',
      'Checkpoint sequences must be unique',
    );
  }
}
