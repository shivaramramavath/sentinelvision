# Phase 25: Mobile WebRTC publishing

**Part 4: Cameras and streaming** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
An approved phone streams its camera to MediaMTX with single-path, short-lived tokens.

## Ready when (definition of ready)
- Phases 21 and 24 done
- a real phone

## Architecture delta (what this phase changes in the system)
- Adds phone publishing: publish tokens, WHIP client, location update.

## Features delivered
- Approved devices stream their camera; revoke stops the stream.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /devices/:id/publish-token`, `PATCH /cameras/:id/location`. Web: `/mobile/stream`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Stateless JWT publish tokens.

## Folder structure (files created or changed in this phase)
```text
backend/modules/stream/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{issue-publish-token.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{stream-object-cache.service,stream-list-cache.service,stream-cache.keys,stream-cache.module}.ts  messaging/{publishers/stream.publisher.ts,contracts/}  stream-queue.module.ts
  presentation/    controllers/{stream.controller.ts}  guards/  decorators/  dto/
  stream.module.ts  stream.tokens.ts
frontend/src/app/mobile/stream/{page,loading,error}.tsx  frontend/src/features/mobile/components/{camera-preview,stream-controls,stream-status}.tsx  frontend/src/features/mobile/hooks/use-publisher.ts  frontend/src/infrastructure/webrtc/whip-client.ts
```

## Task summary (each task ends with one commit)
1. POST /devices/:id/publish-token for approved devices only: 5-minute JWT bound to cam_{id}; revoking the device invalidates it. Auth hook accepts it for WHIP publish on that exact path only.
   - Commit: `feat(stream): publish tokens`
2. /mobile/stream page: getUserMedia (rear camera, 720p, capped bitrate), WHIP offer with the bearer token, start and stop, connection state.
   - Commit: `feat(web): mobile stream page`
3. Token renewal before expiry without dropping the stream.
   - Commit: `feat(web): publish token renewal`
4. Send the phone's geolocation (with permission) to set the camera location; admin can override.
   - Commit: `feat(cameras): mobile location update`
5. Revocation stops the active stream within seconds.
   - Commit: `feat(stream): revoke stops stream`

## Detailed instructions (do these in order)
**Task 1: Publish tokens**
1. `POST /devices/:id/publish-token`: only the owner of an approved, non-revoked device; JWT `{sub, deviceId, camId, scope:'publish', path}` valid 5 minutes.
2. The hook allows `publish` on `cam_X` only when `path` equals the claim. Commit.

**Task 2: Stream page**
1. `WhipClient`: `getUserMedia({video:{facingMode:'environment', width:1280, height:720}})`, create a sendonly peer connection, POST the offer, apply the answer.
2. Page shows self-preview and controls per the UI specification. Commit.

**Task 3: Token renewal**
1. Renew at 60% of lifetime; the new token is used for ICE restarts and reconnects. Commit.

**Task 4: Location update**
1. On start request geolocation permission; `PATCH /cameras/:id/location` updates the mobile camera location (only its owner). Commit.

**Task 5: Revoke stops stream**
1. The revoke listener calls `IStreamServer.kickPublisher(path)` or disables the path and emits `device.updated`; the client switches to the revoked state. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IWhipClient`, `IPublishTokenService`. Base classes: `BasePeerClient` shared by `WhipClient` and `WhepClient` (peer creation, ICE handling, close). Extends: both clients; overridden: `negotiate()`.
- Injected: token service into the hook. Polymorphism: sender and receiver treated as `IPeerClient`. Inheritance: both share ICE and teardown code, a genuine shared skeleton.

## Database responsibility (which store and why)
MongoDB: device and camera records. Redis: none required.

## Frontend rendering and component boundaries
- Mobile route `app/mobile/stream/page.tsx` is a server shell with one client island (the publisher UI); `loading.tsx` and `error.tsx` present; permission-denied view is a client state.

## Implementation notes
- WHIP flow: getUserMedia, add tracks to RTCPeerConnection (sendonly), POST offer to `/{path}/whip` with the publish token, set the answer. Renew the token by creating a new token and updating the `Authorization` header for future ICE restarts; the media session continues.
- Publish token: `{ sub: userId, deviceId, camId, scope: 'publish', path }`, 5 minutes; MediaMTX hook allows publish only if `path === claims.path`.

## Data schema
None.

## Types and contracts
```ts
export interface PublishTokenResponse { token: string; whipUrl: string; expiresAt: IsoDate; path: string }
export interface StreamStats { state: PublishState; bitrateKbps: number; rttMs: number; packetLossPct: number; resolution: string }
export type PublishState = 'idle' | 'requesting-permission' | 'connecting' | 'live' | 'reconnecting' | 'stopped' | 'revoked';
```

## Server changes
- `stream/publish-token.service.ts`, `POST /devices/:id/publish-token`, device revoke listener that kicks the path via `IStreamServer` (disable path or kick publisher), location endpoint `PATCH /cameras/:id/location` for the mobile operator's own camera.

## Client changes
- `app/mobile/stream/page.tsx`, `frontend/src/features/mobile/components/{camera-preview,stream-controls,stream-status}.tsx`, `frontend/src/features/mobile/hooks/use-publisher.ts`, `frontend/src/infrastructure/webrtc/whip-client.ts`.

## UI specification
- Full-screen layout: self-preview fills the screen (object-fit cover), top bar with status chip (Live, Connecting, Reconnecting) and elapsed time, bottom panel with one large circular Start/Stop button (64px), a small stats line (bitrate, loss, resolution), and a collapsed "Settings" drawer (camera switch, quality).
- Permission denied screen explains how to enable the camera in the browser and offers "Try again". Stop asks for confirmation. Revoked state replaces the screen with "This device was revoked" and a sign-out button.

## SOLID and design patterns
- Adapter (`WhipClient`), State (publisher state machine), Command (start, stop, switch camera), SRP (token vs transport vs UI), DIP (hook depends on `IWhipClient`).

## Acceptance criteria (all must be shown with real output)
- a real phone streams and the preview shows it
- unapproved device gets no token
- a token cannot publish to another camera
- revoke stops it
- glass-to-preview latency under 2 s on Wi-Fi

## Rollback
revoke tokens; devices stay registered

## Docs to update
API, SECURITY, RUNBOOK, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
add heartbeat logic

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
