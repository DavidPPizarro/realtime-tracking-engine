import type { SessionSubscriptionOutput } from '../../../application/dtos/session-subscription.output.js';
import {
  CHECKPOINT_COMPLETED_EVENT,
  LOCATION_UPDATED_EVENT,
  SESSION_FINISHED_EVENT,
  SESSION_STARTED_EVENT,
  type CheckpointCompletedEvent,
  type TrackingEvent,
} from '../../../domain/tracking-events.js';
import {
  toLocationResponse,
  toNullableLocationResponse,
} from '../dtos/location.mapper.js';
import type { SubscriptionResponse } from './subscription.response.js';
import type {
  LocationUpdatedResponse,
  SessionFinishedResponse,
  SessionStartedResponse,
} from './tracking-event.response.js';

type EventPayload =
  | LocationUpdatedResponse
  | CheckpointCompletedEvent
  | SessionStartedResponse
  | SessionFinishedResponse;

export function toSubscriptionResponse({
  sessionId,
  status,
  latestLocation,
}: SessionSubscriptionOutput): SubscriptionResponse {
  return {
    sessionId,
    status,
    latestLocation: toNullableLocationResponse(latestLocation),
  };
}

export function toEventPayload(event: TrackingEvent): EventPayload {
  switch (event.event) {
    case LOCATION_UPDATED_EVENT:
      return {
        sessionId: event.data.sessionId,
        location: toLocationResponse(event.data.location),
      };
    case CHECKPOINT_COMPLETED_EVENT:
      return event.data;
    case SESSION_STARTED_EVENT:
    case SESSION_FINISHED_EVENT:
      return event.data;
  }
}
