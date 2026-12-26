import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsObject,
  ValidateNested,
} from 'class-validator';
import { CHECKPOINT_LIMITS } from '../../config/validation-limits.constants.js';
import { CheckpointRequest } from './checkpoint.request.js';

export class CreateSessionRequest {
  @IsArray()
  @ArrayMinSize(CHECKPOINT_LIMITS.minPerSession)
  @ArrayMaxSize(CHECKPOINT_LIMITS.maxPerSession)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => CheckpointRequest)
  checkpoints: CheckpointRequest[];
}
