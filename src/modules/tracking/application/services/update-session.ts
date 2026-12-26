import { DomainError } from '../../../../shared/domain/domain-error.js';
import type { TrackingSession } from '../../domain/session.types.js';
import { loadSession } from './load-session.js';
import type {
  SessionEffects,
  SessionRepository,
} from '../ports/out/session-repository.port.js';

// Cada conflicto implica que otro escritor avanzó; este tope solo se alcanza
// con una contención extrema sobre una misma sesión.
const MAX_COMMIT_ATTEMPTS = 100;

export interface SessionChange<Result> {
  result: Result;
  /** Se omite cuando no hay nada que escribir. */
  write?: { session: TrackingSession; effects?: SessionEffects };
}

/**
 * Lee, decide y confirma con control optimista. `decide` puede ejecutarse varias
 * veces, por lo que no debe tener efectos secundarios.
 */
export async function updateSession<Result>(
  repository: SessionRepository,
  sessionId: string,
  decide: (session: TrackingSession) => SessionChange<Result>,
): Promise<Result> {
  for (let attempt = 0; attempt < MAX_COMMIT_ATTEMPTS; attempt++) {
    const { session, version } = await loadSession(repository, sessionId);
    const { result, write } = decide(session);
    if (!write) {
      return result;
    }

    const committed = await repository.commit(
      write.session,
      version,
      write.effects,
    );
    if (committed) {
      return result;
    }
  }

  throw new DomainError(
    'CONCURRENT_UPDATE',
    'Session is being updated concurrently; retry the request',
  );
}
