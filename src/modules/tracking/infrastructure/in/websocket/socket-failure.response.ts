/** Confirmación cuando un mensaje de Socket.IO no se pudo atender. */
export class SocketFailureResponse {
  readonly ok = false;
  readonly error: { code: string; message: string };

  constructor(code: string, message: string) {
    this.error = { code, message };
  }
}
