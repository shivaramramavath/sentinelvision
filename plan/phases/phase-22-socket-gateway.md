# Phase 22: Socket gateway

**Part 4: Cameras and streaming** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Authenticated realtime channel to the web, scaled through Redis.

## Ready when (definition of ready)
- Phases 05, 15, 21 done

## Updated in this version (latest decisions)
- Websocket base classes in `libs/infrastructure/websocket`; per-feature gateways only where realtime events exist; worker emits through the Redis emitter.

## Architecture delta (what this phase changes in the system)
- Adds the realtime layer: Socket.IO gateway with Redis adapter and a typed event catalogue.

## Features delivered
- Authenticated sockets, rooms with permission checks, live device updates, connection indicator.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- Socket namespace `/realtime`. Server events: `candidate.created`, `candidate.updated`, `camera.status`, `camera.sighting`, `journey.updated`, `alert.new`, `review.completed`, `device.pending`, `device.updated`, `case.updated`, `reference.updated`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis: Socket.IO adapter keys.

## Folder structure (files created or changed in this phase)
```text
backend/libs/infrastructure/websocket/{websocket.module,websocket.constants,websocket.config}.ts
backend/libs/infrastructure/websocket/base/{base.gateway,base.socket.service,base.socket.publisher}.ts  adapters/{redis-io.adapter,websocket.adapter}.ts
backend/libs/infrastructure/websocket/authentication/{socket-auth.guard,socket-auth.middleware,socket-user.decorator}.ts  rooms/{room-manager.service,room.constants}.ts
backend/libs/infrastructure/websocket/{publishers/websocket.publisher.ts,events/{websocket-event.interface,websocket-event.types}.ts,filters/websocket-exception.filter.ts,interceptors/websocket-logging.interceptor.ts}
backend/modules/<feature>/infrastructure/websocket/{<f>.gateway,<f>.socket.service,<f>.socket.publisher,<f>.socket.events,<f>.socket.module}.ts   (only features that emit realtime events)
backend/apps/worker uses the Redis socket emitter (libs/infrastructure/websocket/publishers) to emit from processors
frontend/src/infrastructure/websocket/{base/{base-socket.service,socket.interface}.ts,client/{socket.client,socket.config,socket.events}.ts,managers/socket-manager.ts,types/}
frontend/src/shared/providers/socket-provider.tsx  frontend/src/features/notifications/sockets/{notification.socket,notification.events}.ts
```

## Task summary (each task ends with one commit)
1. Socket.IO gateway on namespace /realtime with the Redis adapter.
   - Commit: `feat(realtime): gateway with redis adapter`
2. Handshake auth verifying the JWT and live session; reject wrong audiences; disconnect when the session is revoked.
   - Commit: `feat(realtime): handshake authentication`
3. Rooms user:{id} and role:{role} on connect; subscribe.case and subscribe.camera join only with permission.
   - Commit: `feat(realtime): rooms and authorization`
4. RealtimePublisher (Observer) mapping domain events to the catalogue: candidate.created, candidate.updated, camera.status, camera.sighting, journey.updated, alert.new, review.completed, device.pending, device.updated. Wire device events now.
   - Commit: `feat(realtime): publisher and device events`
5. Web: socket singleton with token refresh and logout disconnect, useSocketEvent, RealtimeBridge updating the Query cache, refetch on reconnect. Admin devices and the mobile status page update live.
   - Commit: `feat(web): socket client and bridge`

## Detailed instructions (do these in order)
**Task 1: Gateway and adapter**
1. Create `RealtimeGateway` with `@WebSocketGateway({ namespace: '/realtime' })`; install `@socket.io/redis-adapter` and attach it in an `IoAdapter` subclass.
2. Commit.

**Task 2: Handshake auth**
1. Middleware verifies `socket.handshake.auth.token`, loads the session, rejects wrong audience, stores `socket.data.user`.
2. Listen for the `SessionRevoked` event and disconnect matching sockets. Commit.

**Task 3: Rooms**
1. On connect join `user:{id}` and `role:{role}`. `subscribe.case` and `subscribe.camera` call `RoomPolicy.canJoin(user, room)` before joining. Commit.

**Task 4: Publisher**
1. `IRealtimePublisher` with `emitToUser`, `emitToRole`, `emitToRoom`. `RealtimePublisher` listens to domain events and maps them to the typed catalogue.
2. Wire device events. Commit.

**Task 5: Web client**
1. `frontend/src/infrastructure/websocket/client/socket.client.ts` creates the client with the token, reconnect with jittered backoff, and refreshes the token before reconnect.
2. `RealtimeBridge` maps events to cache updates via `config/realtime-map.ts`. Add the connection dot and the reconnecting banner. Commit and report.

**Structure update**
1. Generic websocket code lives in `backend/libs/infrastructure/websocket` (base gateway, base socket service, base socket publisher, Redis IO adapter, authentication, room manager, publishers, filters, interceptors).
2. A feature gets its own `infrastructure/websocket` folder only if it emits realtime events (devices, cameras, cases, candidates, sightings, alerts, journeys, references, reviews); each extends the base classes.
3. Processors in the worker emit through the Redis socket emitter, so sockets stay in the API app.
4. Frontend: `infrastructure/websocket` (base service, client, manager), `shared/providers/socket-provider.tsx` and `features/<f>/sockets` for feature events.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IRealtimePublisher`, `IRoomPolicy`. Base classes: `BaseEventHandler` for each domain event listener. Implements: `RealtimePublisher`, `PermissionRoomPolicy`.
- Injected: policy and publisher. Polymorphism: other transports (SSE) can implement the publisher. Inheritance vs composition: listeners inherit the base handler's logging and error isolation; the gateway composes the publisher.

## Database responsibility (which store and why)
Redis only (Socket.IO adapter pub/sub, rooms). No persistent state; Mongo remains the truth after reconnect.

## Frontend rendering and component boundaries
- Client islands: `RealtimeBridge`, `ConnectionIndicator`, `ReconnectBanner`; they live in the app layout while pages stay Server Components.

## Implementation notes
- Namespace `/realtime`. Authenticate in `afterInit` middleware: read `socket.handshake.auth.token`, verify JWT, load session, attach `socket.data.user`.
- On session revoke, the API emits `session.revoked` internally; the gateway looks up sockets in `user:{id}` and disconnects them.
- Payloads are small: ids and summary fields; clients refetch details through REST.

## Data schema
Redis (adapter): Socket.IO adapter keys only. No Mongo.

## Types and contracts
```ts
export interface ServerToClientEvents {
  'candidate.created': (p: { id: Id; caseId: Id; cameraId: Id; band: Band; ts: IsoDate }) => void;
  'candidate.updated': (p: { id: Id; status: CandidateStatus }) => void;
  'camera.status': (p: { cameraId: Id; status: CameraStatus; at: IsoDate }) => void;
  'camera.sighting': (p: { cameraId: Id; lat: number; lng: number; band: Band; ts: IsoDate }) => void;
  'journey.updated': (p: { caseId: Id }) => void;
  'alert.new': (p: { id: Id; title: string; caseId?: Id }) => void;
  'review.completed': (p: { candidateId: Id; decision: 'confirmed' | 'rejected' }) => void;
  'device.pending': (p: { id: Id }) => void; 'device.updated': (p: { id: Id; approvalStatus: ApprovalStatus }) => void;
}
export interface ClientToServerEvents { 'subscribe.case': (id: Id) => void; 'subscribe.camera': (id: Id) => void; 'unsubscribe': (room: string) => void }
```

## Server changes
- `realtime/{realtime.module,realtime.gateway,socket-auth.middleware,realtime.publisher,room-policy.ts}.ts`; `room-policy` maps room patterns to required permissions.

## Client changes
- `frontend/src/infrastructure/websocket/client/socket.client.ts` (singleton, `connect(token)`, `disconnect()`), `hooks/use-socket-event.ts`, `frontend/src/features/realtime/components/realtime-bridge.tsx` (mounted once in the app layout), `config/realtime-map.ts` (event to query-key effect).

## UI specification
- Connection indicator in the topbar: 8px dot (green connected, amber reconnecting, red offline) with tooltip and a hidden label for screen readers.
- When reconnecting for more than 10 s show a slim banner under the topbar "Reconnecting... live updates are paused".

## SOLID and design patterns
- Observer (publisher subscribes to domain events), Strategy (`room-policy` rules), Adapter (Socket.IO behind `IRealtimePublisher`), OCP (new event = add to map), DIP.

## Acceptance criteria (all must be shown with real output)
- with two API instances events reach clients on both
- a user without permission cannot join a case room
- revoked sessions are disconnected
- reconnect refetches
- event-to-UI latency under 500 ms locally

## Rollback
revert; pages fall back to polling

## Docs to update
EVENTS, ARCHITECTURE, SECURITY, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
add AI events yet

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
