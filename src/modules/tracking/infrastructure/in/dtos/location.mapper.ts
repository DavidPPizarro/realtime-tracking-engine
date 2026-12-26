import type { CheckpointOutput } from '../../../application/dtos/checkpoint.output.js';
import type { LocationOutput } from '../../../application/dtos/location.output.js';
import type { RecordLocationInput } from '../../../application/dtos/record-location.input.js';
import type { RecordLocationOutput } from '../../../application/dtos/record-location.output.js';
import type { CheckpointResponse } from './checkpoint.response.js';
import type { LocationRequest } from './location.request.js';
import type { LocationResponse } from './location.response.js';
import type { RecordLocationResponse } from './record-location.response.js';

export function toRecordLocationInput(
  sessionId: string,
  { latitude, longitude, accuracy, timestamp }: LocationRequest,
): RecordLocationInput {
  return { sessionId, location: { latitude, longitude, accuracy, timestamp } };
}

export function toCheckpointResponse({
  id,
  latitude,
  longitude,
  radiusMeters,
  sequence,
}: CheckpointOutput): CheckpointResponse {
  return { id, latitude, longitude, radiusMeters, sequence };
}

export function toLocationResponse({
  latitude,
  longitude,
  accuracy,
  timestamp,
}: LocationOutput): LocationResponse {
  return { latitude, longitude, accuracy, timestamp };
}

export function toNullableLocationResponse(
  location: LocationOutput | null,
): LocationResponse | null {
  return location ? toLocationResponse(location) : null;
}

export function toRecordLocationResponse({
  accepted,
  reason,
  completedCheckpoint,
}: RecordLocationOutput): RecordLocationResponse {
  return {
    accepted,
    ...(reason && { reason }),
    ...(completedCheckpoint && {
      completedCheckpoint: toCheckpointResponse(completedCheckpoint),
    }),
  };
}
