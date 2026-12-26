import { DomainError } from '../../../../shared/domain/domain-error.js';
import type {
  SessionRepository,
  VersionedSession,
} from '../ports/out/session-repository.port.js';

export async function loadSession(
  repository: SessionRepository,
  sessionId: string,
): Promise<VersionedSession> {
  const found = await repository.find(sessionId);
  if (!found) {
    throw new DomainError(
      'SESSION_NOT_FOUND',
      `Session ${sessionId} not found`,
    );
  }
  return found;
}
