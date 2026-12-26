import { Inject, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { DomainError } from '../../../../../shared/domain/domain-error.js';
import { validatePayload } from '../../../../../shared/validation/validate-payload.js';
import {
  RECORD_LOCATION,
  type RecordLocation,
} from '../../../application/ports/in/record-location.port.js';
import {
  SUBSCRIBE_TO_SESSION,
  type SubscribeToSession,
} from '../../../application/ports/in/subscribe-to-session.port.js';
import {
  toRecordLocationInput,
  toRecordLocationResponse,
} from '../dtos/location.mapper.js';
import { PublishLocationRequest } from './publish-location.request.js';
import { SocketClientNotifier } from './socket-client-notifier.js';
import { SocketFailureResponse } from './socket-failure.response.js';
import {
  PUBLISH_LOCATION_MESSAGE,
  SUBSCRIBE_MESSAGE,
} from './socket.constants.js';
import { SubscribeRequest } from './subscribe.request.js';
import { toSubscriptionResponse } from './tracking.mapper.js';

@WebSocketGateway()
export class TrackingGateway implements OnGatewayInit {
  private readonly logger = new Logger(TrackingGateway.name);

  constructor(
    @Inject(SUBSCRIBE_TO_SESSION)
    private readonly subscribeToSession: SubscribeToSession,
    @Inject(RECORD_LOCATION) private readonly recordLocation: RecordLocation,
    private readonly notifier: SocketClientNotifier,
  ) {}

  afterInit(server: Server): void {
    this.notifier.attach(server);
  }

  @SubscribeMessage(SUBSCRIBE_MESSAGE)
  async subscribe(
    @MessageBody() payload: unknown,
    @ConnectedSocket() client: Socket,
  ) {
    const validation = await validatePayload(SubscribeRequest, payload);
    if ('errors' in validation) {
      return invalidPayload(validation.errors);
    }

    const { sessionId } = validation.value;
    return this.reply(async () =>
      toSubscriptionResponse(
        await this.subscribeToSession.execute({
          sessionId,
          clientId: client.id,
        }),
      ),
    );
  }

  @SubscribeMessage(PUBLISH_LOCATION_MESSAGE)
  async publishLocation(@MessageBody() payload: unknown) {
    const validation = await validatePayload(PublishLocationRequest, payload);
    if ('errors' in validation) {
      return invalidPayload(validation.errors);
    }

    const request = validation.value;
    const input = toRecordLocationInput(request.sessionId, request);
    return this.reply(async () =>
      toRecordLocationResponse(await this.recordLocation.execute(input)),
    );
  }

  private async reply<Result extends object>(action: () => Promise<Result>) {
    try {
      return { ok: true as const, ...(await action()) };
    } catch (error) {
      if (error instanceof DomainError) {
        return new SocketFailureResponse(error.code, error.message);
      }
      this.logger.error(error);
      return new SocketFailureResponse('INTERNAL_ERROR', 'Internal error');
    }
  }
}

function invalidPayload(errors: string[]): SocketFailureResponse {
  return new SocketFailureResponse('INVALID_PAYLOAD', errors.join('; '));
}
