# Data Collection, Consent, and Annotation Plan

Status: **Protocol & tooling ready; physical recording, signed consent, and human annotation are `BLOCKED`** pending site access, participant sign-off, and multi-day capture.

## 1. Identities, Cameras, and Routes
- **Identities**: Target `40+` consented participants (minimum `20` to run feasibility and split allocation). All identities are pseudonymous (`P001`, `P002`, ...); the real-name mapping lives only in an encrypted consent register stored outside Git.
- **Cameras (`6` total)**:
  - `cam01`–`cam04`: 4 fixed CCTV/IP cameras covering entrance lobby, main corridor, stairwell landing, and courtyard exit (record model, resolution `>= 1080p`, and fps `>= 15` per session).
  - `mob01`–`mob02`: 2 mobile phones publishing WebRTC/local MP4 with GPS/location snapshot recorded at session start.
- **Inter-camera routes**: `cam01 -> cam02 -> cam03 -> cam04`, `cam01 -> mob01 -> cam04`, `cam04 -> cam03 -> cam02`, and cross-floor `cam02 <-> mob02`.

## 2. Six Recording Scenarios & Multi-Day Sessions
| # | Scenario | Sessions | Duration / Session | Key Conditions |
|---|---|---|---|---|
| 1 | Normal daylight traversal | 2 | 15 min | Clear frontal + profile views across `cam01`–`cam04` |
| 2 | Low-light / evening & midnight crossing | 2 | 20 min | Session spans `23:50`–`00:10` local time to test UTC day-boundary grouping |
| 3 | Multi-day clothing change | 2 (Day 1 & Day 2) | 15 min | Same participants return on Day 2 in different outer clothing |
| 4 | Look-alike negative pairs | 2 | 10 min | Pairs of participants wearing similar jackets/shirts/bags on overlapping routes |
| 5 | Occlusion & crowd crossing | 2 | 15 min | Partial body/face occlusion, backpacks, crossing trajectories |
| 6 | Mobile camera handoff & motion blur | 2 | 10 min | Walking handheld `mob01`/`mob02` handoff to fixed `cam02`/`cam03` |

## 3. Recording & Synchronisation Protocol
1. Verify signed participant consent and site authorisation before powering cameras.
2. Start all cameras, perform a **visible sync marker** (clap + phone flash) visible in overlapping FOVs, and log each device's wall-clock reading (UTC) and NTP offset.
3. Record camera model, resolution, fps, and phone location snapshot in the session log.
4. Compute `SHA-256` immediately after transfer to encrypted storage; reject any corrupted/truncated file.

## 4. Annotation Protocol (CVAT)
- **Tool**: CVAT (self-hosted, access restricted to named annotators).
- **Classes & attributes**: `person` bounding box `[x1, y1, x2, y2]` with attributes `identity` (`P001`..), `occluded` (`bool`), `face_visible` (`bool`).
- **Dual annotation & agreement**: Two annotators (`A1`, `A2`) label a `>= 15%` overlap sample independently; compute IoU + identity agreement (Cohen's kappa). Disagreements are resolved by a third reviewer before freezing.
- **Export JSONL format** (one row per detection):
  ```json
  {"camera":"cam03","ts_ms":1731650123456,"frame":3021,"bbox":[120,80,240,420],"identity":"P007","occluded":false,"face_visible":true,"annotator":"A1"}
  ```

## 5. Dataset Splits & Public Dataset Licences
- **Disjoint splits**: Every identity (`P001`, ...) is assigned to **exactly one** split (`train`, `validation`, `calibration`, `test`), balanced across the 6 scenarios. Verified by `research/verify_manifest.py`.
- **Frozen manifest**: `data/manifests/manifest.v1.json` records `version`, `path`, `sha256`, `split`, `camera`, and `identities` for every file. Validation-split annotated pairs feed `research/separability.py` in Phase 11.
- **Public dataset licence & status check**:
  - **Market-1501**: Academic research only; check current institutional distribution availability before use.
  - **MSMT17**: Academic non-commercial licence with signed agreement; do not redistribute.
  - **LFW**: Publicly available for non-commercial research; check benchmark-only constraints.
  - **WILDTRACK**: Academic licence (EPFL); verify terms before download.
  - **Withdrawn datasets** (e.g. DukeMTMC-reID, MS-Celeb-1M, MegaFace): **strictly excluded**; never download or reference.

## 6. Storage, Access, and Retention Rules
- **Encrypted storage**: All raw footage, annotations, and consent registers reside on encrypted external/volume storage (`BitLocker` / `LUKS`), **never** in Git (`data/` and `*.mp4` are `.gitignore`d).
- **Access list**: Named project investigators only; least-privilege OS/storage permissions.
- **Retention & withdrawal**: Footage and derived annotations carry an explicit retention expiry date; any participant withdrawal triggers immediate deletion across footage, annotations, and manifests per consent terms.
