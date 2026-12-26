export type PayloadValidation<Payload> =
  { value: Payload } | { errors: string[] };
