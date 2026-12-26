import { Module } from '@nestjs/common';
import { APP_CONFIG } from '../../shared/config/app-config.js';
import type { AppConfig } from '../../shared/config/app-config.types.js';
import { CREATE_SESSION } from './application/ports/in/create-session.port.js';
import { FINISH_SESSION } from './application/ports/in/finish-session.port.js';
import { GET_LATEST_LOCATION } from './application/ports/in/get-latest-location.port.js';
import { GET_SESSION } from './application/ports/in/get-session.port.js';
import { RECORD_LOCATION } from './application/ports/in/record-location.port.js';
import { START_SESSION } from './application/ports/in/start-session.port.js';
import { SUBSCRIBE_TO_SESSION } from './application/ports/in/subscribe-to-session.port.js';
import { CLIENT_NOTIFIER } from './application/ports/out/client-notifier.port.js';
import { CLOCK } from './application/ports/out/clock.port.js';
import { ID_GENERATOR } from './application/ports/out/id-generator.port.js';
import { LIVE_EVENT_SUBSCRIBER } from './application/ports/out/live-event-subscriber.port.js';
import { LOCATION_LIMITS } from './application/ports/out/location-limits.port.js';
import { SESSION_REPOSITORY } from './application/ports/out/session-repository.port.js';
import { TrackingEventsService } from './application/services/tracking-events.service.js';
import { CreateSessionUseCase } from './application/use-cases/create-session.use-case.js';
import { FinishSessionUseCase } from './application/use-cases/finish-session.use-case.js';
import { GetLatestLocationUseCase } from './application/use-cases/get-latest-location.use-case.js';
import { GetSessionUseCase } from './application/use-cases/get-session.use-case.js';
import { RecordLocationUseCase } from './application/use-cases/record-location.use-case.js';
import { StartSessionUseCase } from './application/use-cases/start-session.use-case.js';
import { SessionsController } from './infrastructure/in/http/sessions.controller.js';
import { RedisLiveEventSubscriber } from './infrastructure/in/redis/redis-live-event.subscriber.js';
import { SocketClientNotifier } from './infrastructure/in/websocket/socket-client-notifier.js';
import { TrackingGateway } from './infrastructure/in/websocket/tracking.gateway.js';
import { RedisSessionRepository } from './infrastructure/out/redis/redis-session.repository.js';
import { SystemClock } from './infrastructure/out/system/system-clock.js';
import { UuidGenerator } from './infrastructure/out/system/uuid-generator.js';

const inPorts = [
  { provide: CREATE_SESSION, useClass: CreateSessionUseCase },
  { provide: START_SESSION, useClass: StartSessionUseCase },
  { provide: FINISH_SESSION, useClass: FinishSessionUseCase },
  { provide: RECORD_LOCATION, useClass: RecordLocationUseCase },
  { provide: GET_SESSION, useClass: GetSessionUseCase },
  { provide: GET_LATEST_LOCATION, useClass: GetLatestLocationUseCase },
  { provide: SUBSCRIBE_TO_SESSION, useClass: TrackingEventsService },
];

const outPorts = [
  { provide: SESSION_REPOSITORY, useClass: RedisSessionRepository },
  { provide: CLOCK, useClass: SystemClock },
  { provide: ID_GENERATOR, useClass: UuidGenerator },
  { provide: LIVE_EVENT_SUBSCRIBER, useClass: RedisLiveEventSubscriber },
  { provide: CLIENT_NOTIFIER, useExisting: SocketClientNotifier },
  {
    provide: LOCATION_LIMITS,
    inject: [APP_CONFIG],
    useFactory: (config: AppConfig) => config,
  },
];

@Module({
  controllers: [SessionsController],
  providers: [...inPorts, ...outPorts, SocketClientNotifier, TrackingGateway],
})
export class TrackingModule {}
