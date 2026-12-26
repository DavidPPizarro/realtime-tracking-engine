import type { CreateSessionInput } from '../../../application/dtos/create-session.input.js';
import type { SessionOutput } from '../../../application/dtos/session.output.js';
import {
  toCheckpointResponse,
  toNullableLocationResponse,
} from '../dtos/location.mapper.js';
import type { CreateSessionRequest } from './create-session.request.js';
import type { SessionResponse } from './session.response.js';

export function toCreateSessionInput(
  request: CreateSessionRequest,
): CreateSessionInput {
  return {
    checkpoints: request.checkpoints.map(
      ({ latitude, longitude, radiusMeters, sequence }) => ({
        latitude,
        longitude,
        radiusMeters,
        sequence,
      }),
    ),
  };
}

export function toSessionResponse(output: SessionOutput): SessionResponse {
  return {
    id: output.id,
    status: output.status,
    checkpoints: output.checkpoints.map(toCheckpointResponse),
    completedCheckpointIds: output.completedCheckpointIds,
    latestLocation: toNullableLocationResponse(output.latestLocation),
    createdAt: output.createdAt,
    startedAt: output.startedAt,
    finishedAt: output.finishedAt,
  };
}
