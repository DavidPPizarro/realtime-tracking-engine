import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../../../../shared/config/app-config.js';
import type { AppConfig } from '../../../../../shared/config/app-config.types.js';
import type { WebhookSender } from '../../../application/ports/out/webhook-sender.port.js';
import { signPayload } from '../../../domain/signature.js';
import { WEBHOOK_HEADERS } from './webhook-headers.constants.js';

@Injectable()
export class HttpWebhookSender implements WebhookSender {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  async send(body: string): Promise<void> {
    const { url, secret, timeoutMs } = this.config.webhook;
    if (!url) {
      throw new Error('WEBHOOK_URL is not configured');
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: this.buildHeaders(body, secret),
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    });
    await response.body?.cancel();
    if (!response.ok) {
      throw new Error(`Receiver answered ${response.status}`);
    }
  }

  private buildHeaders(body: string, secret: string): Record<string, string> {
    const event = JSON.parse(body) as { id: string; type: string };
    const timestamp = String(Math.floor(Date.now() / 1000));
    return {
      'content-type': 'application/json',
      [WEBHOOK_HEADERS.eventId]: event.id,
      [WEBHOOK_HEADERS.eventType]: event.type,
      [WEBHOOK_HEADERS.timestamp]: timestamp,
      [WEBHOOK_HEADERS.signature]: signPayload(secret, timestamp, body),
    };
  }
}
