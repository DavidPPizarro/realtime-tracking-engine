export const COORDINATE_LIMITS = {
  minLatitude: -90,
  maxLatitude: 90,
  minLongitude: -180,
  maxLongitude: 180,
} as const;

export const CHECKPOINT_LIMITS = {
  minRadiusMeters: 1,
  maxRadiusMeters: 100_000,
  minPerSession: 1,
  maxPerSession: 100,
} as const;
