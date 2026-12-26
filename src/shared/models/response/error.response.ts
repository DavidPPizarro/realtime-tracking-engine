export class ErrorResponse {
  readonly success: false;
  readonly statusCode: number;
  readonly message: string | string[];
  readonly code?: string;
  readonly error?: string;
}
