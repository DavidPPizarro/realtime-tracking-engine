import { IsInt, IsNumber, Max, Min } from 'class-validator';
import { COORDINATE_LIMITS } from '../../config/validation-limits.constants.js';

export class LocationRequest {
  @IsNumber()
  @Min(COORDINATE_LIMITS.minLatitude)
  @Max(COORDINATE_LIMITS.maxLatitude)
  latitude: number;

  @IsNumber()
  @Min(COORDINATE_LIMITS.minLongitude)
  @Max(COORDINATE_LIMITS.maxLongitude)
  longitude: number;

  @IsNumber()
  @Min(0)
  accuracy: number;

  @IsInt()
  @Min(0)
  timestamp: number;
}
