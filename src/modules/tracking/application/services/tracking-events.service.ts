import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { locationUpdated } from '../../domain/tracking-events.js';
import type { SessionSubscriptionOutput } from '../dtos/session-subscription.output.js';
import type { SubscribeToSessionInput } from '../dtos/subscribe-to-session.input.js';
import { GET_SESSION, type GetSession } from '../ports/in/get-session.port.js';
import type { SubscribeToSession } from '../ports/in/subscribe-to-session.port.js';
import {
  CLIENT_NOTIFIER,
  type ClientNotifier,
} from '../ports/out/client-notifier.port.js';
import {
  LIVE_EVENT_SUBSCRIBER,
  type LiveEventSubscriber,
} from '../ports/out/live-event-subscriber.port.js';

/** Punto único de entrega de los eventos en tiempo real a los clientes. */
@Injectable()
export class TrackingEventsService implements SubscribeToSession, OnModuleInit {
  constructor(
    @Inject(LIVE_EVENT_SUBSCRIBER)
    private readonly liveEvents: LiveEventSubscriber,
    @Inject(CLIENT_NOTIFIER) private readonly notifier: ClientNotifier,
    @Inject(GET_SESSION) private readonly getSession: GetSession,
  ) {}

  onModuleInit(): void {
    // Cada instancia notifica solo a sus clientes: Redis Pub/Sub es la única
    // vía entre instancias, así no hay duplicados.
    this.liveEvents.onEvent((event) => this.notifier.notifySession(event));
  }

  async execute({
    sessionId,
    clientId,
  }: SubscribeToSessionInput): Promise<SessionSubscriptionOutput> {
    await this.getSession.execute({ sessionId });
    await this.notifier.join(clientId, sessionId);

    const { status, latestLocation } = await this.getSession.execute({
      sessionId,
    });
    if (latestLocation) {
      this.notifier.notifyClient(
        clientId,
        locationUpdated(sessionId, latestLocation),
      );
    }
    return { sessionId, status, latestLocation };
  }
}
