import { DomainError } from '../../../shared/domain/domain-error.js';
import {
  applyLocation,
  createSession,
  finishSession,
  startSession,
} from './session.js';
import type { TrackingSession } from './session.types.js';

const limits = { maxAccuracyMeters: 50, maxFutureSkewMs: 60_000 };
const NOW = 1_000_000;

const checkpoints = [2, 1].map((sequence) => ({
  id: `cp-${sequence}`,
  sequence,
  latitude: 10 + sequence / 100,
  longitude: 10,
  radiusMeters: 50,
}));

const sampleAt = (sequence: number, timestamp: number) => ({
  latitude: 10 + sequence / 100,
  longitude: 10,
  accuracy: 5,
  timestamp,
});

const created = () => createSession('s1', checkpoints, NOW);
const running = () => startSession(created(), NOW);

const errorCode = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    return error instanceof DomainError ? error.code : error;
  }
  return undefined;
};

describe('session transitions', () => {
  it('goes CREATED -> IN_PROGRESS -> COMPLETED', () => {
    expect(created().status).toBe('CREATED');
    expect(running().status).toBe('IN_PROGRESS');
    expect(finishSession(running(), NOW).status).toBe('COMPLETED');
  });

  it('rejects every other transition', () => {
    const completed = finishSession(running(), NOW);
    for (const action of [
      () => finishSession(created(), NOW),
      () => startSession(running(), NOW),
      () => startSession(completed, NOW),
      () => finishSession(completed, NOW),
    ]) {
      expect(errorCode(action)).toBe('INVALID_TRANSITION');
    }
  });

  it('only accepts locations while IN_PROGRESS', () => {
    for (const session of [created(), finishSession(running(), NOW)]) {
      expect(
        errorCode(() => applyLocation(session, sampleAt(1, NOW), limits, NOW)),
      ).toBe('SESSION_NOT_IN_PROGRESS');
    }
  });

  it('requires at least one checkpoint with unique sequences', () => {
    expect(errorCode(() => createSession('s', [], NOW))).toBe(
      'INVALID_CHECKPOINTS',
    );
    expect(
      errorCode(() =>
        createSession('s', [checkpoints[0], checkpoints[0]], NOW),
      ),
    ).toBe('INVALID_CHECKPOINTS');
  });
});

describe('applyLocation', () => {
  const apply = (session: TrackingSession, sequence: number, time: number) => {
    const outcome = applyLocation(
      session,
      sampleAt(sequence, time),
      limits,
      NOW,
    );
    if (!outcome.accepted) throw new Error(outcome.reason);
    return outcome;
  };

  it('rejects timestamps too far in the future', () => {
    expect(
      applyLocation(running(), sampleAt(1, NOW + 60_001), limits, NOW),
    ).toEqual({
      accepted: false,
      reason: 'future',
    });
  });

  it('completes checkpoints once each, in sequence order', () => {
    const early = apply(running(), 2, 1);
    expect(early.completedCheckpoint).toBeNull();

    const first = apply(early.session, 1, 2);
    expect(first.completedCheckpoint?.id).toBe('cp-1');
    expect(apply(first.session, 1, 3).completedCheckpoint).toBeNull();

    const second = apply(first.session, 2, 4);
    expect(second.session.completedCheckpointIds).toEqual(['cp-1', 'cp-2']);
    expect(apply(second.session, 2, 5).completedCheckpoint).toBeNull();
  });

  it('keeps inaccurate and stale samples out of the session', () => {
    const { session } = apply(running(), 2, 10);
    expect(applyLocation(session, sampleAt(1, 10), limits, NOW)).toEqual({
      accepted: false,
      reason: 'stale',
    });
    expect(
      applyLocation(session, { ...sampleAt(1, 11), accuracy: 51 }, limits, NOW),
    ).toEqual({ accepted: false, reason: 'inaccurate' });
  });
});
