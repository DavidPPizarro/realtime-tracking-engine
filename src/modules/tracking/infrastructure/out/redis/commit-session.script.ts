/**
 * Compara la versión de la sesión y, en el mismo script atómico, encola los
 * eventos de webhook y publica los mensajes en vivo: un punto de control
 * confirmado nunca pierde su evento. Los eventos se agregan primero para que,
 * si fallan, el estado no cambie.
 *
 * KEYS: hash de la sesión, stream de webhooks
 * ARGV: versión esperada, estado, canal, cantidad de eventos, eventos...,
 * mensajes...
 */
export const COMMIT_SESSION_SCRIPT = `
local version = redis.call('HGET', KEYS[1], 'version')
if version ~= ARGV[1] then return 0 end
local lastEventIndex = 4 + tonumber(ARGV[4])
for index = 5, lastEventIndex do
  redis.call('XADD', KEYS[2], '*', 'event', ARGV[index])
end
redis.call('HSET', KEYS[1], 'version', tonumber(version) + 1, 'state', ARGV[2])
for index = lastEventIndex + 1, #ARGV do
  redis.call('PUBLISH', ARGV[3], ARGV[index])
end
return 1
`;
