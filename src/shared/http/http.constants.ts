import type { DomainErrorCode } from '../domain/domain-error.types.js';

export const HTTP_STATUS_BY_ERROR_CODE: Record<DomainErrorCode, number> = {
  SESSION_NOT_FOUND: 404,
  LOCATION_NOT_FOUND: 404,
  INVALID_TRANSITION: 409,
  SESSION_NOT_IN_PROGRESS: 409,
  INVALID_CHECKPOINTS: 400,
  CONCURRENT_UPDATE: 503,
};
