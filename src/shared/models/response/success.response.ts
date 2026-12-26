export class SuccessResponse<Data> {
  readonly success = true;
  readonly data: Data;

  constructor(data: Data) {
    this.data = data;
  }
}
