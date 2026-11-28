# Phase 29: Cameras page, map and topology

**Part 4: Cameras and streaming** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
One Cameras page with a mapcn map, click-to-place registration and the topology editor.

## Ready when (definition of ready)
- Phases 20, 22, 24, 27, 28 done

## Architecture delta (what this phase changes in the system)
- Adds the topology module and the Cameras page with map, tabs and an intercepting detail modal.

## Features delivered
- Map markers, FOV cones, click-to-place, topology editor, camera detail modal.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET/POST /topology/edges`, `PATCH/DELETE /topology/edges/:id`. Web: `/cameras`, `/cameras/[id]` (intercepted by `@modal`).

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `topology_edges`. Redis `cache:topology:*`, `ctx:topology`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/topology/
  domain/          entities/{topology-edge.entity.ts}  value-objects/  events/  interfaces/{topology-edge-repository.interface.ts}  enums/
  application/     use-cases/{upsert-edge.use-case.ts,delete-edge.use-case.ts,list-edges.use-case.ts}  services/  dto/  mappers/{topology-edge.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{topology-edge.repository.ts}  schemas/{topology-edge.schema.ts}  cache/{topology-object-cache.service,topology-list-cache.service,topology-cache.keys,topology-cache.module}.ts  messaging/{publishers/topology.publisher.ts,contracts/}  topology-queue.module.ts
  presentation/    controllers/{topology.controller.ts}  guards/  decorators/  dto/
  topology.module.ts  topology.tokens.ts
frontend/src/app/(dashboard)/cameras/{page,layout,loading,error}.tsx  @modal/{(.)[id]/page,default}.tsx  [id]/page.tsx
frontend/src/shared/components/map/{camera-map,camera-marker,fov-layer,topology-layer,base-map-layer,map-legend}.tsx  frontend/src/shared/utils/geo/fov.ts
frontend/src/features/cameras/components/{camera-form-sheet,camera-table,camera-detail,topology-editor}.tsx
```

## Task summary (each task ends with one commit)
1. Install mapcn per its official docs; minimal grayscale basemap that follows light and dark; camera data hooks (useCameras, useCamera, useTopology) bridged to sockets.
   - Commit: `feat(web): mapcn and camera hooks`
2. Markers: black circles for CCTV, a distinct icon for mobile, status dot, popup with name, type, status, last heartbeat and a small preview; clustering when zoomed out; heading arrow and FOV cone computed by a unit-tested pure function.
   - Commit: `feat(web): markers and fov cone`
3. Add camera by clicking the map, draggable marker, form for type, name, RTSP URL, heading, FOV, range.
   - Commit: `feat(web): add camera by map click`
4. TopologyEdge backend (fromCamera, toCamera, minTravelSec, maxTravelSec; min <= max, no self edge, unique pair), CRUD, Redis cache and audit.
   - Commit: `feat(topology): edge crud`
5. Cameras page tabs Map, Table, Devices, Topology; topology editor drawing labelled edges; /cameras/[id] detail with preview, orientation editor, enable and disable.
   - Commit: `feat(web): cameras page and topology editor`

## Detailed instructions (do these in order)
**Task 1: mapcn and data hooks**
1. Install mapcn by following its official documentation; configure a grayscale basemap style and light/dark switching.
2. Add `useCameras`, `useCamera`, `useTopology` hooks; the realtime bridge patches the cache on `camera.status`. Commit.

**Task 2: Markers and FOV**
1. Implement `CameraMarker`, clustering and popups. Write `fovPolygon` as a pure tested function and a `FovLayer` that renders it; a heading arrow icon rotates with `heading`. Commit.

**Task 3: Add camera by click**
1. Placement mode: crosshair cursor, banner, click sets coordinates, marker draggable; `CameraFormSheet` edits type, name, heading (dial), FOV, range, RTSP URL with a live cone preview. Commit.

**Task 4: Topology backend**
1. Schema, migration (unique pair index), repository, service validating `min <= max` and no self edge, CRUD routes, cache `cache:topology`, audit entries and the `TopologyChanged` event (which the ML context builder listens to). Commit.

**Task 5: Page, intercepting route, editor**
1. `app/(dashboard)/cameras/page.tsx` with tabs Map, Table, Devices, Topology.
2. Camera detail opens as an intercepting route: `app/(dashboard)/cameras/@modal/(.)[id]/page.tsx` renders the detail in a dialog over the map, while `app/(dashboard)/cameras/[id]/page.tsx` serves direct navigation; add `default.tsx` to the modal slot returning null.
3. Topology editor selects two cameras, edits travel times and draws labelled edges. Commit and report.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ITopologyRepository`, `IMapLayer` (frontend layer contract with `render(map)` and `dispose()`). Base classes: `BaseRepository`, `BaseMapLayer` (attach, detach, visibility) extended by `FovLayer`, `MarkerLayer`, `TopologyLayer`.
- Overridden: `render`. Injected: map instance into layers. Polymorphism: the map core holds `IMapLayer[]`. Inheritance: layers share lifecycle code.
- **Layers and kit:** TopologyEdge follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: cameras and topology edges. Redis: cached topology and map list. No Pinecone.

## Frontend rendering and component boundaries
- Strategy: `dynamic-server`-free; authenticated data via client queries.
- Server shell: cameras page layout and tabs container. Client islands: map, table filters, forms, topology editor.
- Parallel and intercepting: slot `@modal` with intercepting detail route; slot files page, loading, error, default.
- Files: `loading.tsx` (map placeholder plus table skeleton), `error.tsx`, `not-found.tsx` for `[id]`.

## Implementation notes
- FOV cone: build a polygon with a centre point and an arc of 12-24 points from `heading - fov/2` to `heading + fov/2` at radius `rangeM` using a destination-point formula; pure function in `frontend/src/shared/utils/geo/fov.ts`, unit-tested.
- Map data comes from `GET /cameras/map`; updates arrive by socket and patch the cache (do not refetch the list on every heartbeat).

## Data schema
```ts
@Schema({ timestamps: true })
export class TopologyEdge {
  @Prop({ required: true }) fromCamera: string; @Prop({ required: true }) toCamera: string;
  @Prop({ required: true, min: 0 }) minTravelSec: number; @Prop({ required: true, min: 0 }) maxTravelSec: number;
}
// indexes: { fromCamera: 1, toCamera: 1 } unique
```

## Types and contracts
```ts
export class UpsertEdgeDto { @IsMongoId() fromCamera: string; @IsMongoId() toCamera: string; @IsInt() @Min(0) minTravelSec: number; @IsInt() @Min(0) maxTravelSec: number }
export interface MapCamera { id: Id; type: CameraType; name: string; lat: number; lng: number; heading: number; fovDeg: number; rangeM: number; status: CameraStatus; consent?: 'valid' | 'expiring' | 'missing' }
export function fovPolygon(c: Pick<MapCamera, 'lat'|'lng'|'heading'|'fovDeg'|'rangeM'>, steps?: number): GeoJSON.Polygon
```

## Server changes
- `topology/{topology.module,controller,service,repository}.ts` with cache `cache:topology`; routes CRUD `/topology/edges`; validation `min <= max`, no self edge.

## Client changes
- `app/(dashboard)/cameras/page.tsx` (tabs Map, Table, Devices, Topology), `frontend/src/shared/components/map/{camera-map,camera-marker,fov-layer,topology-layer,map-legend}.tsx`, `frontend/src/features/cameras/components/{camera-form-sheet,camera-table,camera-detail}.tsx`, `frontend/src/shared/utils/geo/fov.ts`, hooks `useCameras`, `useTopology`.

## UI specification
- Map tab: map fills the content area (min 480px high); left floating panel (320px, collapsible) with search and filters (type, status); legend bottom-left; "Add camera" button top-right enters placement mode (cursor crosshair, hint banner "Click the map to place the camera, Esc to cancel").
- Marker popup: name, type chip, status dot, last seen, mini preview (lazy), buttons Details and Edit. Clustering shows a number badge; click zooms in.
- Camera form sheet: fields type (segmented), name, coordinates (read-only, editable by dragging), heading (compass dial plus number), FOV slider, range slider with live cone preview on the map, RTSP URL (cctv, password-style field).
- Topology tab: pick From and To cameras (two selects or click two markers), min and max travel time inputs (seconds with human preview "20 s to 1 min"), edges drawn as thin lines with a label at the midpoint; list under the map with edit and delete.
- Table tab: columns name, type, status, consent, last seen, offset; mobile uses cards.

## SOLID and design patterns
- Strategy (map layers as pluggable layer components), Observer (socket to cache), SRP (marker, FOV, topology as separate layers), OCP (new layer without editing the map core).

## Acceptance criteria (all must be shown with real output)
- a camera added in one browser appears in another live
- 500 markers pan and zoom smoothly
- FOV function unit tests pass
- viewers do not see manage controls

## Rollback
revert web changes; API remains

## Docs to update
API, DATA_MODEL, CODEMAP, FEATURES, ARCHITECTURE, PROGRESS, CHANGELOG, TESTING

## Do NOT
show sightings

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
