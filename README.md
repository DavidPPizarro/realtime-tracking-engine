# Realtime Tracking Engine

A v0.1 starter for tracking a moving device through an ordered route: live positions over Socket.IO, geofence checkpoints, and signed, retried webhooks. Built with NestJS, TypeScript and Redis.

> **Not safe to expose.** v0.1 has no authentication, authorization or rate limiting. It binds to `127.0.0.1` by default; keep it that way. Anyone who can reach the port can create sessions and, knowing a session id, read and fake its positions.

> **Socket.IO clients only.** The realtime API uses Socket.IO. Plain WebSocket clients (browser `WebSocket`, `ws`, `wscat`) cannot connect; use a Socket.IO client library such as `socket.io-client`.

## Quick start

Requires Node.js 22.12+ and Redis 7.

```bash
npm install
npm run build
npm start          # reads .env if present; see .env.example
```

`REDIS_URL` defaults to `redis://127.0.0.1:16381`. Set it to your Redis, for example `redis://127.0.0.1:6379`.

With Docker instead (app plus its own Redis, published on host loopback only):

```bash
docker compose up --build
```

To send webhooks from the container to a receiver on your host, use `host.docker.internal` in `WEBHOOK_URL`, not `127.0.0.1`. The receiver must listen on a non-loopback address (for example `0.0.0.0`): one bound to `127.0.0.1` is unreachable from the container on Linux. That can also expose it to your network, so firewall it and keep verifying signatures.

See the whole flow (create, start, GPS, checkpoints, signed webhooks, finish) against a local receiver:

```bash
npm run demo
```

## HTTP API

| Method and path | Body | `data` in the response |
| --- | --- | --- |
| `POST /sessions` | `{ "checkpoints": [...] }` | 201, the session (`CREATED`) |
| `POST /sessions/:id/start` | none | `IN_PROGRESS` |
| `POST /sessions/:id/finish` | none | `COMPLETED` |
| `POST /sessions/:id/locations` | a location | `{ accepted, reason?, completedCheckpoint? }` |
| `GET /sessions/:id/location` | none | latest accepted location, or 404 |

Every HTTP response uses the same envelope. A success wraps the result:

```json
{ "success": true, "data": { "accepted": true } }
```

A failure keeps its status code and describes itself. Domain errors carry a `code`; errors raised by the framework (validation, unknown route) carry an `error` name, and `message` can be a list:

```json
{ "success": false, "statusCode": 404, "code": "SESSION_NOT_FOUND", "message": "Session ... not found" }
```

Socket.IO acknowledgements and events do not use this envelope.

The body of `POST /sessions`:

```json
{
  "checkpoints": [
    { "sequence": 1, "latitude": 10.0, "longitude": 10.0, "radiusMeters": 50 }
  ]
}
```

A location (`accuracy` in meters, `timestamp` in epoch milliseconds):

```json
{ "latitude": 10.0, "longitude": 10.0, "accuracy": 5, "timestamp": 1760000000000 }
```

- Transitions are `CREATED` -> `IN_PROGRESS` -> `COMPLETED`; anything else answers 409, as does a location outside `IN_PROGRESS`.
- A session takes 1 to 100 checkpoints with unique `sequence` values. The server assigns each an `id`.
- Ignored samples answer 200 with `data.accepted: false` and a `reason`: `inaccurate`, `stale`, or `future` (more than `MAX_FUTURE_SKEW_MS` ahead of the server clock).

## Socket.IO API

| Client emits | Payload | Acknowledgement |
| --- | --- | --- |
| `session.subscribe` | `{ sessionId }` | `{ ok, sessionId, status, latestLocation }` |
| `location.publish` | `{ sessionId, ...location }` | `{ ok, accepted, reason?, completedCheckpoint? }` |

| Server emits (to subscribers) | Payload |
| --- | --- |
| `location.updated` | `{ sessionId, location }` |
| `checkpoint.completed` | the same event object the webhook sends |
| `session.started` | `{ sessionId, startedAt }` |
| `session.finished` | `{ sessionId, finishedAt }` |

Failures are acknowledged as `{ ok: false, error: { code, message } }`. On subscribe, the latest known location is also emitted as `location.updated`; a live update can arrive around the same time, so keep the one with the newest `timestamp`.

```js
import { io } from 'socket.io-client';

const socket = io('http://127.0.0.1:3000');
socket.on('location.updated', ({ location }) => console.log(location));
await socket.emitWithAck('session.subscribe', { sessionId });
```

## Webhooks

Set `WEBHOOK_URL` and `WEBHOOK_SECRET` (16+ characters) on the server; clients cannot choose either. Each completed checkpoint is POSTed as:

```json
{
  "id": "<event id>",
  "type": "checkpoint.completed",
  "occurredAt": 1760000000000,
  "data": { "sessionId": "...", "checkpoint": {}, "location": {} }
}
```

| Header | Value |
| --- | --- |
| `X-RTE-Event-Id` | event id, identical across retries |
| `X-RTE-Event-Type` | `checkpoint.completed` |
| `X-RTE-Timestamp` | send time, epoch seconds |
| `X-RTE-Signature` | `sha256=` + hex HMAC-SHA256 of `<timestamp>.<raw body>` |

Receiver checklist:

- [ ] Verify the signature over the raw body, with a constant-time comparison.
- [ ] Reject old timestamps.
- [ ] Deduplicate by event id: delivery is at-least-once.
- [ ] Answer 2xx quickly. Anything else, including a redirect or a timeout, is retried.

Retry number n starts no sooner than `WEBHOOK_TIMEOUT_MS` + `min(WEBHOOK_BACKOFF_BASE_MS * 2^(n-1), WEBHOOK_BACKOFF_MAX_MS)` after the previous attempt started. After `WEBHOOK_MAX_ATTEMPTS` the event moves to the `rte:webhooks:dead` stream. Without `WEBHOOK_URL`, events wait in `rte:webhooks`.

## How it works

| Concern | Approach |
| --- | --- |
| Exactly one completion per checkpoint | A Lua compare-and-set on the session version; losers re-read and decide again |
| No lost events | The same script appends the event to a Redis Stream |
| Live fan-out between instances | Redis Pub/Sub into each instance's local Socket.IO rooms (no Socket.IO Redis adapter) |
| Durable delivery | Consumer group; pending entries, including a crashed instance's, are reclaimed |

```text
src/
  modules/
    checkpoints/domain/
    tracking/{domain,application,infrastructure}/
    webhooks/{domain,application,infrastructure}/
  shared/
```

Each module follows a hexagonal layout, with dependencies pointing inwards (`infrastructure` -> `application` -> `domain`), enforced by `src/architecture.spec.ts`:

- `domain` holds entities, rules and domain events. It imports neither NestJS nor Redis.
- `application` holds use cases behind driving ports (`ports/in`) and depends on the outside only through driven ports (`ports/out`).
- `infrastructure` holds the adapters: HTTP, Socket.IO, the Redis subscriber and the webhook worker on the way in; Redis, outgoing HTTP, clock and logger on the way out.

Realtime event names live in `src/modules/tracking/domain/tracking-events.ts`. See [docs/arquitectura.md](docs/arquitectura.md) (in Spanish) for the folder tree, the ports and adapters, the events and the path of one location.

With several instances, load balancers must either use sticky sessions or clients must connect with `transports: ['websocket']`, as Socket.IO long polling needs to reach the same instance.

## Configuration

All settings are environment variables, listed with defaults in [`.env.example`](.env.example). Every Redis key and channel starts with `rte:`.

## Tests

`npm run test:e2e` uses `REDIS_URL`, writes only under a random `rte:test:` prefix, and deletes those keys afterwards.

## Known limitations

- One checkpoint at most is completed per sample, and only the sample itself is checked (no path interpolation between samples).
- A sample that arrives after a newer one is ignored, even if it was inside a checkpoint.
- Webhooks can arrive out of order. A slow receiver delays the next batch.
- Sessions and dead-lettered events never expire; there is no dead-letter replay.
- One Redis server; Redis Cluster is not supported. Durability follows your Redis persistence settings (`appendfsync everysec` can lose about a second).
- Live messages are not replayed to a client that was disconnected.
- If the Redis connection drops after a write was applied but before the reply arrived, the client resends it. A successful operation can then be reported as `stale` (location) or 409 (start, finish).

## License

[MIT](LICENSE)
