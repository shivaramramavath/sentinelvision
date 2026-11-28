# Phase 26: Mobile resilience

**Part 4: Cameras and streaming** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Phone streams survive real-world conditions: network changes, sleep and weak signal.

## Ready when (definition of ready)
- Phase 25 done
- a real phone and the ability to switch Wi-Fi and mobile data

## Architecture delta (what this phase changes in the system)
- Adds mobile resilience: installable app, reconnect, adaptive bitrate, wake lock.

## Features delivered
- Survives network switches, adapts quality, warns on background and low battery.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- Web: static `manifest.webmanifest`, `sw.js`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Client preferences only (data saver) in localStorage.

## Folder structure (files created or changed in this phase)
```text
frontend/public/{manifest.webmanifest,sw.js,icons/}
frontend/src/features/mobile/hooks/{use-wake-lock,use-network-quality,use-battery}.ts  frontend/src/infrastructure/webrtc/quality-policy.ts
frontend/src/features/mobile/components/{install-prompt,connection-banner}.tsx
```

## Task summary (each task ends with one commit)
1. Installable web app: manifest, icons, service worker for the shell only (no caching of tokens or video), install prompt.
   - Commit: `feat(web): installable mobile app`
2. Reconnect with exponential backoff and ICE restart on network change; clear state display (connecting, live, reconnecting, offline).
   - Commit: `feat(web): reconnect and ice restart`
3. Adaptive bitrate: read getStats (packet loss, RTT) and lower or raise the sender bitrate and resolution within limits; a data-saver mode.
   - Commit: `feat(web): adaptive bitrate`
4. Screen wake lock, visibility handling and a prominent keep-screen-on warning when the page is backgrounded; battery level display and low-battery warning.
   - Commit: `feat(web): wake lock and visibility`
5. Offline and error states with plain-language guidance; Playwright mobile emulation tests for state transitions.
   - Commit: `test(web): mobile state tests`

## Detailed instructions (do these in order)
**Task 1: Installable app**
1. Add `manifest.webmanifest` (name, icons, `display: standalone`, start URL `/mobile/stream`), a service worker caching only static shell assets, and an install prompt component. Commit.

**Task 2: Reconnect**
1. Listen to `online`, `offline`, `visibilitychange` and `RTCPeerConnection` state; on failure retry with exponential backoff and attempt an ICE restart before a full reconnect. Commit.

**Task 3: Adaptive bitrate**
1. Every 2 seconds read `getStats()`; the `IQualityPolicy` returns the next ladder step; apply with `RTCRtpSender.setParameters` and `applyConstraints`. Add data-saver mode. Commit.

**Task 4: Wake lock and battery**
1. `useWakeLock` re-acquires on visibility; `useBattery` (when supported) shows a low battery chip. Commit.

**Task 5: States and tests**
1. Show the connection banners; write Playwright mobile emulation tests for state transitions. Test manually switching Wi-Fi to mobile data on a real phone. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IQualityPolicy`. Base classes: none new. Implements: `LadderQualityPolicy`. Injected: policy into `usePublisher`.
- Polymorphism: other policies (aggressive, conservative) swap in. Inheritance vs composition: composition.

## Database responsibility (which store and why)
No database. Only non-sensitive UI preferences in `localStorage` with try/catch.

## Frontend rendering and component boundaries
- Static assets (manifest, service worker). Client islands: install prompt, connection banner, data-saver toggle. The stream page stays a server shell.

## Implementation notes
- Adaptive bitrate: every 2 s read `getStats()`; if packet loss over 5% or RTT over 500 ms for 3 samples, step down (1.5 Mbps, 800 kbps, 400 kbps, then lower resolution via `applyConstraints`); step up after 20 s of clean stats. Use `RTCRtpSender.setParameters` for `maxBitrate`.
- Service worker caches only the app shell (static assets). It must never cache `/api`, tokens or video.
- Wake lock: `navigator.wakeLock.request('screen')`; re-acquire on `visibilitychange`.

## Data schema
None (client local settings in `localStorage` are allowed here only for non-sensitive UI preferences such as data-saver, with try/catch).

## Types and contracts
```ts
export interface QualityLadderStep { maxBitrate: number; width: number; height: number; fps: number }
export interface NetworkSample { rttMs: number; lossPct: number; availableKbps?: number; at: number }
export interface IQualityPolicy { next(current: number, sample: NetworkSample): number }   // returns ladder index
```

## Server changes
Manifest and service-worker are static assets. No server change besides a `GET /mobile/config` returning ladder defaults (optional).

## Client changes
- `public/manifest.webmanifest`, `public/sw.js`, `frontend/src/features/mobile/hooks/{use-wake-lock,use-network-quality,use-battery}.ts`, `frontend/src/infrastructure/webrtc/quality-policy.ts`, `frontend/src/features/mobile/components/{install-prompt,connection-banner}.tsx`.

## UI specification
- Connection banner at the top of the stream screen: amber "Weak signal, lowering quality", blue-grey "Reconnecting..." with attempt count, red "Offline, will resume automatically".
- Data-saver toggle in settings; low battery (under 15%) shows a persistent warning chip; backgrounding shows a full-width notice "Keep this screen on to keep streaming" when the page returns to the foreground.
- Install prompt: small dismissible bar at the bottom "Install for a better experience" with Install and Not now.

## SOLID and design patterns
- Strategy (`IQualityPolicy`, replaceable), State (connection state machine), Observer (network and visibility events), SRP (hooks per concern).

## Acceptance criteria (all must be shown with real output)
- switching Wi-Fi to mobile data resumes the stream in under 10 s
- backgrounding shows the warning
- bitrate drops under loss and recovers
- the stream never needs a manual page reload in the tests

## Rollback
revert; basic streaming from Phase 25 remains

## Docs to update
RUNBOOK (phone tips), SECURITY (service worker scope), CODEMAP, FEATURES, TESTING, PROGRESS, CHANGELOG

## Do NOT
cache tokens in the service worker

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
