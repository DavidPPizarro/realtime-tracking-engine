export const DELIVERY_LOGGER = Symbol('DeliveryLogger');

export interface DeliveryLogger {
  warn(message: string): void;
  error(message: string): void;
}
