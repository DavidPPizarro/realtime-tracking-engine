import type { TrackingEvent } from '../../../domain/tracking-events.js';

export const LIVE_EVENT_SUBSCRIBER = Symbol('LiveEventSubscriber');

export interface LiveEventSubscriber {
  onEvent(listener: (event: TrackingEvent) => void): void;
}
