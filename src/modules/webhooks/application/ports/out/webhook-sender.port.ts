export const WEBHOOK_SENDER = Symbol('WebhookSender');

export interface WebhookSender {
  send(body: string): Promise<void>;
}
