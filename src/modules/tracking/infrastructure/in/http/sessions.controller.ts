import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  CREATE_SESSION,
  type CreateSession,
} from '../../../application/ports/in/create-session.port.js';
import {
  FINISH_SESSION,
  type FinishSession,
} from '../../../application/ports/in/finish-session.port.js';
import {
  GET_LATEST_LOCATION,
  type GetLatestLocation,
} from '../../../application/ports/in/get-latest-location.port.js';
import {
  RECORD_LOCATION,
  type RecordLocation,
} from '../../../application/ports/in/record-location.port.js';
import {
  START_SESSION,
  type StartSession,
} from '../../../application/ports/in/start-session.port.js';
import {
  toLocationResponse,
  toRecordLocationInput,
  toRecordLocationResponse,
} from '../dtos/location.mapper.js';
import { LocationRequest } from '../dtos/location.request.js';
import { CreateSessionRequest } from './create-session.request.js';
import { toCreateSessionInput, toSessionResponse } from './session.mapper.js';

@Controller('sessions')
export class SessionsController {
  constructor(
    @Inject(CREATE_SESSION) private readonly createSession: CreateSession,
    @Inject(START_SESSION) private readonly startSession: StartSession,
    @Inject(FINISH_SESSION) private readonly finishSession: FinishSession,
    @Inject(RECORD_LOCATION)
    private readonly recordLocationSample: RecordLocation,
    @Inject(GET_LATEST_LOCATION)
    private readonly getLatestLocation: GetLatestLocation,
  ) {}

  @Post()
  async create(@Body() body: CreateSessionRequest) {
    const session = await this.createSession.execute(
      toCreateSessionInput(body),
    );
    return toSessionResponse(session);
  }

  @Post(':id/start')
  @HttpCode(200)
  async start(@Param('id', ParseUUIDPipe) sessionId: string) {
    return toSessionResponse(await this.startSession.execute({ sessionId }));
  }

  @Post(':id/finish')
  @HttpCode(200)
  async finish(@Param('id', ParseUUIDPipe) sessionId: string) {
    return toSessionResponse(await this.finishSession.execute({ sessionId }));
  }

  @Post(':id/locations')
  @HttpCode(200)
  async recordLocation(
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() body: LocationRequest,
  ) {
    const result = await this.recordLocationSample.execute(
      toRecordLocationInput(sessionId, body),
    );
    return toRecordLocationResponse(result);
  }

  @Get(':id/location')
  async latestLocation(@Param('id', ParseUUIDPipe) sessionId: string) {
    return toLocationResponse(
      await this.getLatestLocation.execute({ sessionId }),
    );
  }
}
