# Phase 10: Data collection, consent and annotation

**Part 2: ML groundwork** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Real, consented, annotated footage with frozen splits, so every later metric is measurable and honest.

## Ready when (definition of ready)
- access to at least 4 fixed cameras and 2 phones, volunteers who can give written consent, a written authorisation from the site owner, an encrypted storage location
- time to record on at least two different days including a midnight crossing
- volunteers who agree to be recorded on more than one day

## Updated in this version (latest decisions)
- Record sessions on different days, including one that crosses midnight and one where a person changes clothes between days.
- Collect look-alike negatives (people in similar clothing) because verification depends on rejecting them.
- Record camera and phone location during each session so location snapshots can be tested.

## Architecture delta (what this phase changes in the system)
- Data layer for research: consented footage, annotations, frozen manifests. No runtime service.

## Features delivered
- Data plan, consent forms, recording protocol, annotation protocol, dataset splits, storage rules.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None.

## Entities and data (Mongo, Redis, Pinecone, files)
- Files: manifest JSON with hashes; annotation JSON lines.

## Folder structure (files created or changed in this phase)
```text
docs/DATA_PLAN.md  docs/consent/ (templates only)
research/verify_manifest.py
data/ (outside git) manifests/  annotations/  footage/
```

## Task summary (each task ends with one commit)
1. Data plan. Decide the identities (aim 40+), the routes between camera pairs, camera positions and the six scenarios. Add multi-day sessions (at least two days, one crossing midnight, some people changing clothes between days) and look-alike pairs. Write it in docs/DATA_PLAN.md.
   - Commit: `docs: data plan with multi-day and look-alike sessions`
2. Consent and authorisation. Templates for participant consent and location authorisation; store signed copies outside git; keep a register of who consented to what and until when.
   - Commit: `docs: consent templates`
3. Record. Capture synchronised footage; use a visible sync marker (clap or flash) at the start of each session and record each device's clock reading.
   - Commit: `docs: recording protocol`
4. Annotation format and tool. Per detection: camera, timestamp, box, identity id. Use an annotation tool such as CVAT; two annotators label independently and agreement is measured.
   - Commit: `docs: annotation protocol`
5. Splits. Train, validation, calibration and test sets with disjoint identities; a frozen manifest with file hashes. Check licences of public datasets (Market-1501, MSMT17, LFW, WILDTRACK) and skip any withdrawn dataset.
   - Commit: `docs: dataset splits and licences`
6. Storage and access. Encrypted storage, named access list, retention date, no media in git.
   - Commit: `docs: data storage rules`

## Detailed instructions (do these in order)
**Task 1: Data plan**
1. Decide the number of identities (aim 40+; state the minimum you can get), the routes people walk between camera pairs, the camera positions and the six scenarios.
2. For each scenario list how many sessions and how long. Write it in `docs/DATA_PLAN.md`. Commit.

**Task 2: Consent**
1. Draft a participant consent form (purpose, what is recorded, retention, withdrawal right, contact) and a location authorisation form for the site owner. Store signed copies outside git.
2. Keep a register (identity code to consent date and scope) in an encrypted file. Commit only the templates.

**Task 3: Recording**
1. Record sessions with synchronised start: use a visible sync marker at the start and note each device clock reading.
2. Record real footage for every scenario, including difficult conditions. Check file integrity and note camera model, resolution and frame rate in the plan.

**Task 4: Annotation**
1. Choose CVAT (or similar). Define classes and attributes (identity, occluded, face_visible).
2. Two annotators label independently; compute agreement on a sample and resolve disagreements by a third review.
3. Export in the documented JSON-lines format. Commit the protocol.

**Task 5: Splits and licences**
1. Assign each identity to exactly one split (train, validation, calibration, test). Aim for balanced scenarios across splits.
2. Write the manifest with SHA-256 for every file and run `verify_manifest.py`.
3. Record the licence and access terms of each public dataset and exclude withdrawn ones. Commit.

**Task 6: Storage**
1. Put footage on encrypted storage with an access list and retention date. Confirm nothing is in git. Commit the storage rules and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Not applicable to code. One helper `ManifestVerifier` (class) with `verify()` for checking hashes and identity disjointness.

## Database responsibility (which store and why)
No database. Reason: research data is files plus a manifest. Annotation exports are files, not stored in Mongo.

## Implementation notes
- This phase produces documents and data, not code. Keep identities pseudonymous (P001, P002); the link to real names lives only in the consent register, stored separately and encrypted.
- Record a session sync marker (clap or phone flash) so frames can be aligned across cameras.

## Data schema
Annotation file format (CSV or JSON lines), one row per box:
```json
{ "camera": "cam03", "ts_ms": 1731650123456, "frame": 3021, "bbox": [x1,y1,x2,y2], "identity": "P007", "occluded": false, "face_visible": true, "annotator": "A1" }
```
Manifest:
```json
{ "version": 1, "files": [ { "path": "cam03/2026-11-10_session1.mp4", "sha256": "...", "split": "test", "camera": "cam03" } ] }
```

## Types and contracts
```python
class Annotation(BaseModel): camera: str; ts_ms: int; frame: int; bbox: tuple[int,int,int,int]; identity: str; occluded: bool; face_visible: bool; annotator: str
```

## Server changes
None. Helper script `research/verify_manifest.py` checks hashes and that no identity appears in two splits.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- SRP: data plan, consent and annotation are separate documents. Splits are frozen (immutable manifest) so evaluation is reproducible.

## Acceptance criteria (all must be shown with real output)
- manifest lists every file with hash and split
- two annotators' agreement is reported
- consent register covers every participant
- nobody without access can read the footage
- the plan lists at least one multi-day session crossing midnight, a clothing change between days and look-alike pairs

## Rollback
delete collected data per the consent terms if a participant withdraws

## Docs to update
DATA_PLAN (new), SECURITY (data handling), TESTING (datasets), PROGRESS, CHANGELOG

## Do NOT
write application code or use data without consent

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
