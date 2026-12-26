import { IsUUID } from 'class-validator';
import { LocationRequest } from '../dtos/location.request.js';

export class PublishLocationRequest extends LocationRequest {
  @IsUUID()
  sessionId: string;
}
