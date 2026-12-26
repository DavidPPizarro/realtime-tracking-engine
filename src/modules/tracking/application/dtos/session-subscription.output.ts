import type { SessionStatus } from '../../domain/session.types.js';
import type { LocationOutput } from './location.output.js';

export interface SessionSubscriptionOutput {
  sessionId: string;
  status: SessionStatus;
  latestLocation: LocationOutput | null;
}
