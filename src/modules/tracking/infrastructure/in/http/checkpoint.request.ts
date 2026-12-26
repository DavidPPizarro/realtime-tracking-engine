import { IsInt, IsNumber, Max, Min } from 'class-validator';
import {
  CHECKPOINT_LIMITS,
  COORDINATE_LIMITS,
} from '../../config/validation-limits.constants.js';

export class CheckpointRequest {
  @IsNumber()
  @Min(COORDINATE_LIMITS.minLatitude)
  @Max(COORDINATE_LIMITS.maxLatitude)
  latitude: number;

  @IsNumber()
  @Min(COORDINATE_LIMITS.minLongitude)
  @Max(COORDINATE_LIMITS.maxLongitude)
  longitude: number;

  @IsNumber()
  @Min(CHECKPOINT_LIMITS.minRadiusMeters)
  @Max(CHECKPOINT_LIMITS.maxRadiusMeters)
  radiusMeters: number;

  @IsInt()
  @Min(0)
  sequence: number;
}
