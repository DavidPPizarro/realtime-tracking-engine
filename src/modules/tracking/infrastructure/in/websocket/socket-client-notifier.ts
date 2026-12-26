import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';
import type { ClientNotifier } from '../../../application/ports/out/client-notifier.port.js';
import type { TrackingEvent } from '../../../domain/tracking-events.js';
import { SESSION_ROOM_PREFIX } from './socket.constants.js';
import { toEventPayload } from './tracking.mapper.js';

@Injectable()
export class SocketClientNotifier implements ClientNotifier {
  private server?: Server;

  attach(server: Server): void {
    this.server = server;
  }

  async join(clientId: string, sessionId: string): Promise<void> {
    this.server?.local.in(clientId).socketsJoin(roomFor(sessionId));
  }

  notifyClient(clientId: string, event: TrackingEvent): void {
    this.emit(clientId, event);
  }

  notifySession(event: TrackingEvent): void {
    this.emit(roomFor(event.sessionId), event);
  }

  private emit(room: string, event: TrackingEvent): void {
    this.server?.local.to(room).emit(event.event, toEventPayload(event));
  }
}

function roomFor(sessionId: string): string {
  return `${SESSION_ROOM_PREFIX}${sessionId}`;
}
