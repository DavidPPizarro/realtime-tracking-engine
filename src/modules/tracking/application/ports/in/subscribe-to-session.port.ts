import type { SessionSubscriptionOutput } from '../../dtos/session-subscription.output.js';
import type { SubscribeToSessionInput } from '../../dtos/subscribe-to-session.input.js';

export const SUBSCRIBE_TO_SESSION = Symbol('SubscribeToSession');
                                   
export interface SubscribeToSession {
  execute(input: SubscribeToSessionInput): Promise<SessionSubscriptionOutput>;
}
