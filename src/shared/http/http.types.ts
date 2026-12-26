export interface JsonResponse {
  status(code: number): { json(body: unknown): void };
}
