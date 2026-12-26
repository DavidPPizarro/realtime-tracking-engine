import type { RecordLocationInput } from '../../dtos/record-location.input.js';
import type { RecordLocationOutput } from '../../dtos/record-location.output.js';

export const RECORD_LOCATION = Symbol('RecordLocation');

export interface RecordLocation {
  execute(input: RecordLocationInput): Promise<RecordLocationOutput>;
}
