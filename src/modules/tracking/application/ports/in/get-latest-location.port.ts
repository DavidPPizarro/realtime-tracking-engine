import type { LocationOutput } from '../../dtos/location.output.js';
import type { SessionIdInput } from '../../dtos/session-id.input.js';

export const GET_LATEST_LOCATION = Symbol('GetLatestLocation');

export interface GetLatestLocation {
  execute(input: SessionIdInput): Promise<LocationOutput>;
}
