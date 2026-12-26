import type { LocationResponse } from '../dtos/location.response.js';

export class LocationUpdatedResponse {
  sessionId: string;
  location: LocationResponse;
}

export class SessionStartedResponse {
  sessionId: string;
  startedAt: number;
}

export class SessionFinishedResponse {
  sessionId: string;
  finishedAt: number;
}
