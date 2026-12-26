import type { TrackingEvent } from '../../../domain/tracking-events.js';

export const CLIENT_NOTIFIER = Symbol('ClientNotifier');

export interface ClientNotifier {
  join(clientId: string, sessionId: string): Promise<void>;
  notifyClient(clientId: string, event: TrackingEvent): void;
  notifySession(event: TrackingEvent): void;
}
