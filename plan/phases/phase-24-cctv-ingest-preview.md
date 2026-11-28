# Phase 24: CCTV ingest and live preview

**Part 4: Cameras and streaming** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Real CCTV streams play in the browser through authenticated WHEP, with the AI path unaffected.

## Ready when (definition of ready)
- Phase 23 done
- a real RTSP camera

## Architecture delta (what this phase changes in the system)
- Adds CCTV ingest, viewer tokens and the WHEP preview.

## Features delivered
- RTSP pull with AI substream, authenticated live preview in the browser.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /cameras/:id/view-token`. Web: preview inside `/cameras/[id]`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Stateless JWT view tokens.

## Folder structure (files created or changed in this phase)
```text
backend/modules/stream/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{issue-view-token.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{stream-object-cache.service,stream-list-cache.service,stream-cache.keys,stream-cache.module}.ts  messaging/{publishers/stream.publisher.ts,contracts/}  stream-queue.module.ts
  presentation/    controllers/{stream.controller.ts}  guards/  decorators/  dto/
  stream.module.ts  stream.tokens.ts
frontend/src/features/cameras/components/live-preview.tsx  frontend/src/features/cameras/hooks/use-whep-player.ts  frontend/src/infrastructure/webrtc/{base-peer-client,whep-client}.ts  app/(dashboard)/cameras/[id]/{page,loading,error,not-found}.tsx
```

## Task summary (each task ends with one commit)
1. Enable RTSP pull for cctv cameras using the decrypted URL, with reconnect and a derived AI substream.
   - Commit: `feat(stream): rtsp pull and ai substream`
2. Viewer tokens: POST /cameras/:id/view-token (requires cameras:read, short-lived, bound to cam_{id}_preview); auth hook validates it.
   - Commit: `feat(stream): viewer tokens`
3. Service token for the AI reader on cam_{id}_ai in the auth hook; everything else denied.
   - Commit: `feat(stream): ai reader auth`
4. LivePreview component (WHEP) with auto-reconnect, an offline placeholder and cleanup on unmount.
   - Commit: `feat(web): live preview component`
5. Preview on /cameras/[id]; lazy-load the player so it does not slow other pages.
   - Commit: `feat(web): preview on camera page`

## Detailed instructions (do these in order)
**Task 1: RTSP pull and AI substream**
1. For CCTV set the path source to the decrypted RTSP URL with `sourceOnDemand: false`; configure the AI substream command and test with the ffmpeg loop and then a real IP camera. Commit.

**Task 2: Viewer tokens**
1. `POST /cameras/:id/view-token` requires `cameras:read`; returns a JWT `{sub, camId, scope:'view'}` valid 120 seconds and the WHEP URL.
2. The auth hook accepts `read` on `cam_X_preview` only with a valid view token for X. Commit.

**Task 3: AI reader auth**
1. Allow `read` on `cam_X_ai` only with the service token. Deny all other combinations. Commit.

**Task 4: LivePreview**
1. `WhepClient` creates a recvonly peer connection, POSTs the SDP offer with the bearer token, applies the answer, and handles ICE failures with backoff.
2. `useWhepPlayer(cameraId)` exposes `PlayerState`, refreshes the token, and cleans up on unmount and when the tab is hidden for 60 seconds.
3. `LivePreview` renders the video with overlays and states. Dynamic import with `ssr: false`. Commit.

**Task 5: Camera page**
1. Add the preview to `/cameras/[id]`; verify opening and closing many previews does not drop a second reader on the AI path. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IWhepClient`, `IViewTokenService`. Base classes: none. Implements: `WhepClient`, `ViewTokenService`.
- Injected: client into the hook. Polymorphism: an HLS fallback client can implement `IWhepClient`-like `IPlayerClient`. Inheritance vs composition: composition; the hook composes client and token refresh.

## Database responsibility (which store and why)
MongoDB: camera for lookup. Redis: none required (tokens are stateless JWTs).

## Frontend rendering and component boundaries
- Server shell for the camera page; the preview is a client island loaded dynamically; the page uses `loading.tsx` (detail skeleton) and `error.tsx`; unknown camera id calls `notFound()`.
- Player states: idle, connecting (spinner inside the 16:9 box), live, reconnecting, offline, error.

## Implementation notes
- WHEP flow: browser creates RTCPeerConnection (recvonly), POSTs SDP offer with `Authorization: Bearer {viewToken}` to `/{path}/whep`, applies the SDP answer. Close the connection on unmount and when the tab is hidden for over 60 s.
- Viewer token: JWT with `{ sub, camId, scope: 'view' }`, 2 minute lifetime, renewed while the player is mounted.

## Data schema
None.

## Types and contracts
```ts
export interface ViewTokenResponse { token: string; whepUrl: string; expiresAt: IsoDate }
export interface LivePreviewProps { cameraId: Id; className?: string; muted?: boolean; onStateChange?: (s: PlayerState) => void }
export type PlayerState = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'offline' | 'error';
```

## Server changes
- `stream/view-token.service.ts`, `POST /cameras/:id/view-token` (cameras:read), auth hook rules for `read` on `cam_{id}_preview` with a valid view token and `read` on `cam_{id}_ai` with the service token.

## Client changes
- `frontend/src/features/cameras/components/live-preview.tsx`, `frontend/src/features/cameras/hooks/use-whep-player.ts`, `frontend/src/infrastructure/webrtc/whep-client.ts`, dynamic import with `ssr: false`.

## UI specification
- Preview tile keeps 16:9, black background, overlay chips: top-left camera name and status dot, top-right LIVE badge when playing. States: connecting (centered thin spinner), offline (muted icon and "Camera offline"), error (message and Retry).
- Controls on hover or focus: fullscreen, snapshot (client-side canvas), mute toggle. Touch devices show controls on tap.

## SOLID and design patterns
- Adapter (`WhepClient` isolates WebRTC), State (player state machine in the hook), SRP (token service vs player), OCP (HLS fallback can be added behind the same hook interface).

## Acceptance criteria (all must be shown with real output)
- a real RTSP camera plays live
- opening and closing many previews does not interrupt a second reader on the AI path
- a token for camera A cannot view camera B
- preview starts in under 3 s

## Rollback
disable pull for the camera; registration remains

## Docs to update
API, SECURITY (stream auth), RUNBOOK, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
start AI processing

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
