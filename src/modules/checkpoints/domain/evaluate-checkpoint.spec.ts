import type { Checkpoint, LocationSample } from './checkpoint.types.js';
import {
  evaluateLocation,
  haversineMeters,
  nextPendingCheckpoint,
} from './evaluate-checkpoint.js';

/** Admite cualquier elección razonable del radio terrestre. */
const expectDistance = (actual: number, expected: number) => {
  expect(actual).toBeGreaterThan(expected * 0.995);
  expect(actual).toBeLessThan(expected * 1.005);
};

const checkpoint = (sequence: number): Checkpoint => ({
  id: `cp-${sequence}`,
  sequence,
  latitude: 10,
  longitude: 10,
  radiusMeters: 50,
});

describe('haversineMeters', () => {
  it('is zero for identical points', () => {
    const point = { latitude: 48.8566, longitude: 2.3522 };
    expect(haversineMeters(point, point)).toBe(0);
  });

  it('measures one degree of latitude', () => {
    expectDistance(
      haversineMeters(
        { latitude: 0, longitude: 0 },
        { latitude: 1, longitude: 0 },
      ),
      111_195,
    );
  });

  it('shrinks a degree of longitude away from the equator', () => {
    expectDistance(
      haversineMeters(
        { latitude: 60, longitude: 0 },
        { latitude: 60, longitude: 1 },
      ),
      55_597,
    );
  });

  it('matches a known city pair and is symmetric', () => {
    const paris = { latitude: 48.8566, longitude: 2.3522 };
    const london = { latitude: 51.5074, longitude: -0.1278 };
    expectDistance(haversineMeters(paris, london), 343_556);
    expect(haversineMeters(paris, london)).toBeCloseTo(
      haversineMeters(london, paris),
      6,
    );
  });

  it('takes the short way across the antimeridian', () => {
    expectDistance(
      haversineMeters(
        { latitude: 0, longitude: 179.5 },
        { latitude: 0, longitude: -179.5 },
      ),
      111_195,
    );
  });
});

describe('nextPendingCheckpoint', () => {
  const unordered = [checkpoint(3), checkpoint(1), checkpoint(2)];

  it('returns the lowest sequence regardless of input order', () => {
    expect(nextPendingCheckpoint(unordered, [])?.id).toBe('cp-1');
  });

  it('skips completed checkpoints', () => {
    expect(nextPendingCheckpoint(unordered, ['cp-1'])?.id).toBe('cp-2');
    expect(nextPendingCheckpoint(unordered, ['cp-2', 'cp-1'])?.id).toBe('cp-3');
  });

  it('returns null when everything is completed', () => {
    expect(
      nextPendingCheckpoint(unordered, ['cp-1', 'cp-2', 'cp-3']),
    ).toBeNull();
    expect(nextPendingCheckpoint([], [])).toBeNull();
  });

  it('does not modify its input', () => {
    const input = [...unordered];
    nextPendingCheckpoint(input, []);
    expect(input).toEqual(unordered);
  });
});

describe('evaluateLocation', () => {
  const inside: LocationSample = {
    latitude: 10,
    longitude: 10,
    accuracy: 10,
    timestamp: 2000,
  };
  const evaluate = (
    location: Partial<LocationSample> = {},
    lastTimestamp: number | null = 1000,
  ) =>
    evaluateLocation({
      location: { ...inside, ...location },
      checkpoint: checkpoint(1),
      lastTimestamp,
      maxAccuracyMeters: 50,
    });

  it('reaches a checkpoint from inside its radius', () => {
    expect(evaluate()).toBe('reached');
    expect(evaluate({}, null)).toBe('reached');
  });

  it('is outside when too far away', () => {
    expect(evaluate({ latitude: 10.01 })).toBe('outside');
  });

  it('counts a distance equal to the radius as reached', () => {
    const location = { ...inside, latitude: 10.001 };
    const distance = haversineMeters(location, checkpoint(1));
    const evaluateWithRadius = (radiusMeters: number) =>
      evaluateLocation({
        location,
        checkpoint: { ...checkpoint(1), radiusMeters },
        lastTimestamp: null,
        maxAccuracyMeters: 50,
      });
    expect(evaluateWithRadius(distance)).toBe('reached');
    expect(evaluateWithRadius(distance - 0.001)).toBe('outside');
  });

  it('ignores accuracy strictly worse than the limit', () => {
    expect(evaluate({ accuracy: 50.1 })).toBe('ignored_accuracy');
    expect(evaluate({ accuracy: 50 })).toBe('reached');
  });

  it('ignores timestamps that are not newer than the last one', () => {
    expect(evaluate({ timestamp: 1000 })).toBe('ignored_stale');
    expect(evaluate({ timestamp: 999 })).toBe('ignored_stale');
    expect(evaluate({ timestamp: 1001 })).toBe('reached');
  });

  it('checks accuracy before staleness', () => {
    expect(evaluate({ accuracy: 80, timestamp: 1 })).toBe('ignored_accuracy');
  });
});
