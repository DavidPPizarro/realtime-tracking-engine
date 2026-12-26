import type { LocationSample } from '../../../checkpoints/domain/checkpoint.types.js';

export interface RecordLocationInput {
  sessionId: string;
  location: LocationSample;
}
