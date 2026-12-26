import { Injectable, Logger } from '@nestjs/common';
import type { DeliveryLogger } from '../../../application/ports/out/delivery-logger.port.js';

@Injectable()
export class NestDeliveryLogger implements DeliveryLogger {
  private readonly logger = new Logger('DeliverWebhooks');

  warn(message: string): void {
    this.logger.warn(message);
  }

  error(message: string): void {
    this.logger.error(message);
  }
}
