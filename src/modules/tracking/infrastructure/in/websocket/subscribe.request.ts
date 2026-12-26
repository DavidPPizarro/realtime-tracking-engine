import { IsUUID } from 'class-validator';

export class SubscribeRequest {
  @IsUUID()
  sessionId: string;
}
