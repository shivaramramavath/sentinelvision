# Phase 23: MediaMTX infra and path provisioning

**Part 4: Cameras and streaming** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
A media server in compose with secure, auto-provisioned paths per camera.

## Ready when (definition of ready)
- Phases 20, 22 done
- a real RTSP source for testing (IP camera or a real video looped with ffmpeg)

## Architecture delta (what this phase changes in the system)
- Adds MediaMTX and the stream module with three paths per camera.

## Features delivered
- Provisioned paths, MediaMTX auth hook skeleton, ffmpeg test runbook.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /internal/mediamtx/auth`. MediaMTX: RTSP 8554, WHIP/WHEP 8889, control API internal.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `cameras.streamPaths`. MediaMTX runtime paths.

## Folder structure (files created or changed in this phase)
```text
backend/modules/stream/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{provision-paths.use-case.ts,remove-paths.use-case.ts,authorize-stream-access.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{stream-object-cache.service,stream-list-cache.service,stream-cache.keys,stream-cache.module}.ts  messaging/{publishers/stream.publisher.ts,processors/{stream-provision.processor.ts},contracts/}  stream-queue.module.ts
  presentation/    controllers/{stream.controller.ts}  guards/  decorators/  dto/
  stream.module.ts  stream.tokens.ts
  (infrastructure/adapters/media-mtx.adapter.ts)
infra/mediamtx/mediamtx.yml
```

## Task summary (each task ends with one commit)
1. Add MediaMTX to compose with mediamtx.yml: control API (internal only), RTSP, WebRTC WHIP/WHEP with correct UDP and ICE settings, HLS off, recording off by default, HTTP authentication pointing to the API, healthcheck.
   - Commit: `chore(infra): add mediamtx`
2. IStreamServer (Adapter) with ensureCameraPaths, removeCameraPaths, getPathStatus implemented by MediaMtxAdapter over the HTTP API.
   - Commit: `feat(stream): stream server adapter`
3. Path layout per camera: cam_{id} (ingest), cam_{id}_preview and cam_{id}_ai (derived, lower-resolution AI substream) so a viewer disconnecting never interrupts analysis.
   - Commit: `feat(stream): per-camera path layout`
4. Provision on camera lifecycle events (create, enable, disable, delete); RTSP URLs decrypted only inside the adapter.
   - Commit: `feat(stream): provision on camera events`
5. POST /internal/mediamtx/auth skeleton: deny by default, rules filled in by Phases 24 and 25.
   - Commit: `feat(stream): mediamtx auth hook skeleton`
6. Runbook: an ffmpeg command that loops a real video to a test RTSP path, and how to inspect paths.
   - Commit: `docs: mediamtx runbook`

## Detailed instructions (do these in order)
**Task 1: Add MediaMTX**
1. Add the service with ports: RTSP 8554, WebRTC HTTP 8889 and UDP 8189 (set `webrtcAdditionalHosts` to your public IP when needed), API 9997 on the internal network only.
2. In `mediamtx.yml` set `authMethod: http` with `authHTTPAddress` to the API route and `authHTTPExclude` for nothing sensitive. Commit.

**Task 2: Adapter**
1. `IStreamServer` and `MediaMtxAdapter` using HTTP calls to `/v3/config/paths/add|replace|delete/{name}` and `/v3/paths/get/{name}`. Commit.

**Task 3: Path layout**
1. For camera id `X` define `cam_X`, `cam_X_preview` and `cam_X_ai`. CCTV: `cam_X` has `source: rtsp://...` (decrypted only inside the adapter). Mobile: `cam_X` accepts publishers.
2. Derived paths read from the ingest path (preview as is; ai as a lower-resolution substream using a runOnReady ffmpeg command). Commit.

**Task 4: Provisioning**
1. `StreamProvisioningListener` handles `CameraCreated`, `CameraEnabled`, `CameraDisabled`, `CameraDeleted` and calls the adapter; log failures and retry through a queue. Commit.

**Task 5: Auth hook skeleton**
1. `POST /internal/mediamtx/auth` parses `MediaMtxAuthRequest` and returns 401 for everything for now. Commit.

**Task 6: Runbook**
1. Document an ffmpeg loop (`ffmpeg -re -stream_loop -1 -i real.mp4 -c copy -f rtsp rtsp://localhost:8554/cam_test`) for testing with a real video and how to inspect paths. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IStreamServer`. Base classes: `BaseEventHandler` (provisioning listener). Implements: `MediaMtxAdapter`.
- Injected: adapter, secret box, queue. Polymorphism: another media server can replace MediaMTX. Inheritance vs composition: adapter composes an HTTP client.

## Database responsibility (which store and why)
MongoDB: camera documents hold derived path names. Redis: none yet. MediaMTX holds runtime path state only.

## Implementation notes
- Per-camera paths: `cam_{id}` (ingest), `cam_{id}_preview` and `cam_{id}_ai` (derived). Derive via MediaMTX path source `rtsp://localhost:8554/cam_{id}` and an ffmpeg `runOnReady` for the lower-resolution AI path (e.g. 960x540, 5 fps) when needed.
- MediaMTX HTTP auth: it calls your `/internal/mediamtx/auth` with `user`, `password`, `ip`, `action` (publish, read, playback), `path`, `protocol`, `query`; return 200 to allow, 401 to deny.
- Only the API container can reach the MediaMTX control API (internal network).

## Data schema
Camera gains `streamPaths: { ingest: string; preview: string; ai: string }` (derived, stored for convenience).

## Types and contracts
```ts
export interface IStreamServer {
  ensureCameraPaths(c: { id: Id; type: CameraType; sourceUrl?: string; record: boolean }): Promise<StreamPaths>;
  removeCameraPaths(id: Id): Promise<void>;
  getPathStatus(path: string): Promise<{ ready: boolean; readers: number; bytesReceived: number }>;
}
export interface StreamPaths { ingest: string; preview: string; ai: string }
export interface MediaMtxAuthRequest { user?: string; password?: string; ip: string; action: 'publish' | 'read' | 'playback' | 'api' | 'metrics'; path: string; protocol: string; query?: string }
```

## Server changes
- `stream/{stream.module,media-mtx.adapter,stream-paths,stream-provisioning.listener,mediamtx-auth.controller}.ts`; `infra/mediamtx/mediamtx.yml`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Adapter (`MediaMtxAdapter`), Observer (provisioning listens to camera events), DIP (`STREAM_SERVER` token), LSP (a different media server adapter is substitutable), ISP.

## Acceptance criteria (all must be shown with real output)
- creating a camera creates three paths and deleting it removes them
- MediaMTX API is not reachable from outside
- unauthenticated access is denied

## Rollback
stop the service; remove paths; cameras remain registered

## Docs to update
ARCHITECTURE (stream paths), ENVIRONMENT (ports, TURN note), RUNBOOK, CODEMAP, DECISIONS (three-path design), PROGRESS, CHANGELOG, TESTING

## Do NOT
build preview UI or the sampler

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
