import { type ClassConstructor, plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PayloadValidation } from './validation.types.js';

export async function validatePayload<Payload extends object>(
  payloadClass: ClassConstructor<Payload>,
  payload: unknown,
): Promise<PayloadValidation<Payload>> {
  if (typeof payload !== 'object' || payload === null) {
    return { errors: ['payload must be an object'] };
  }

  const instance = plainToInstance(payloadClass, payload);
  const failures = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (failures.length === 0) {
    return { value: instance };
  }

  const errors = failures.flatMap((failure) =>
    Object.values(failure.constraints ?? {}),
  );
  return { errors };
}
