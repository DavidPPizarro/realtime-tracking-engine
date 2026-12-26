export const PROCESS_WEBHOOK_QUEUE = Symbol('ProcessWebhookQueue');

export interface ProcessWebhookQueue {
  execute(): Promise<void>;
}
