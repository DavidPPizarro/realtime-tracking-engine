import type { Checkpoint } from '../../../checkpoints/domain/checkpoint.types.js';

export interface CreateSessionInput {
  checkpoints: Omit<Checkpoint, 'id'>[];
}
