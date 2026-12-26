import { Injectable } from '@nestjs/common';
import type { Clock } from '../../../application/ports/out/clock.port.js';

@Injectable()
export class SystemClock implements Clock {
  now(): number {
    return Date.now();
  }
}
