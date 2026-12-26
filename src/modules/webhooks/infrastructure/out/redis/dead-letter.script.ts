import {
  STREAM_EVENT_FIELD,
  STREAM_REASON_FIELD,
} from './webhook-stream.constants.js';

/**
 * Un MULTI confirmaría y borraría aunque fallara su XADD. Un script se detiene
 * en el primer error: la entrada sigue pendiente si no se guardó el dead letter.
 *
 * KEYS: stream de mensajes fallidos, stream de webhooks
 * ARGV: grupo, id de la entrada, evento, motivo
 */
export const DEAD_LETTER_SCRIPT = `
redis.call('XADD', KEYS[1], '*', '${STREAM_EVENT_FIELD}', ARGV[3], '${STREAM_REASON_FIELD}', ARGV[4])
redis.call('XACK', KEYS[2], ARGV[1], ARGV[2])
redis.call('XDEL', KEYS[2], ARGV[2])
`;
