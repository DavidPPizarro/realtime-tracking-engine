import type { SessionStatus } from '../../../domain/session.types.js';
import type { LocationResponse } from '../dtos/location.response.js';

export class SubscriptionResponse {
  sessionId: string;
  status: SessionStatus;
  latestLocation: LocationResponse | null;
}
