import { EARTH_RADIUS_METERS } from './checkpoint.constants.js';
import type {
  Checkpoint,
  Coordinate,
  EvaluateLocationInput,
  LocationVerdict,
} from './checkpoint.types.js';

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export function haversineMeters(from: Coordinate, to: Coordinate): number {
  const deltaLatitude = toRadians(to.latitude - from.latitude);
  const deltaLongitude = toRadians(to.longitude - from.longitude);

  const haversine =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(deltaLongitude / 2) ** 2;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(haversine));
}

export function nextPendingCheckpoint(
  checkpoints: Checkpoint[],
  completedIds: string[],
): Checkpoint | null {
  const pendingCheckpoints = checkpoints.filter(
    (checkpoint) => !completedIds.includes(checkpoint.id),
  );

  const orderedCheckpoints = pendingCheckpoints.sort(
    (first, second) => first.sequence - second.sequence,
  );

  return orderedCheckpoints[0] ?? null;
}

export function evaluateLocation(
  input: EvaluateLocationInput,
): LocationVerdict {
  const { location, checkpoint, lastTimestamp, maxAccuracyMeters } = input;

  if (location.accuracy > maxAccuracyMeters) {
    return 'ignored_accuracy';
  }

  if (lastTimestamp !== null && location.timestamp <= lastTimestamp) {
    return 'ignored_stale';
  }

  const distanceMeters = haversineMeters(location, checkpoint);
  return distanceMeters <= checkpoint.radiusMeters ? 'reached' : 'outside';
}
