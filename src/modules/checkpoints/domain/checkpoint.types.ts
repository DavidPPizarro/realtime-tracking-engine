export interface Coordinate {
  latitude: number;
  longitude: number;
}

export interface LocationSample extends Coordinate {
  accuracy: number;
  timestamp: number;
}

export interface Checkpoint extends Coordinate {
  id: string;
  radiusMeters: number;
  sequence: number;
}

export type LocationVerdict =
  'ignored_accuracy' | 'ignored_stale' | 'outside' | 'reached';

export interface EvaluateLocationInput {
  location: LocationSample;
  checkpoint: Checkpoint;
  lastTimestamp: number | null;
  maxAccuracyMeters: number;
}
