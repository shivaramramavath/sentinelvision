# Phase 44: Watchlist search

**Part 7: Review and results** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Search an uploaded image against the active watchlist. It never searches past footage, because non-matching biometrics are not stored.

## Ready when (definition of ready)
- Phases 34 and 40 done

## Architecture delta (what this phase changes in the system)
- Adds search modes over the watchlist (no persistence of uploads).

## Features delivered
- Search by photo, multiple photos and similar cases.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /search/by-image`, `/search/multi-angle`, `/search/by-case`. ML: `POST /match`. Web: `/search`.

## Entities and data (Mongo, Redis, Pinecone, files)
- None persisted (audit entries only).

## Folder structure (files created or changed in this phase)
```text
backend/modules/search/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{search-by-image.use-case.ts,search-multi-angle.use-case.ts,search-by-case.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{search-object-cache.service,search-list-cache.service,search-cache.keys,search-cache.module}.ts  messaging/{publishers/search.publisher.ts,contracts/}  search-queue.module.ts
  presentation/    controllers/{search.controller.ts}  guards/  decorators/  dto/
  search.module.ts  search.tokens.ts
ml-service/src/prediction/services/match_service.py  ml-service/src/api/routes/match.py
frontend/src/app/(dashboard)/search/  frontend/src/features/search/components/{search-tabs,image-dropzone,search-results,result-card}.tsx
```

## Task summary (each task ends with one commit)
1. ML POST /match processing one or more uploaded images in memory (detect, gate, embed, query) and returning case matches with calibrated bands; nothing is stored.
   - Commit: `feat(ml): match endpoint`
2. API POST /search/by-image, /search/multi-angle (several photos of one person) and /search/by-case (similar active cases), permission search:run, audited.
   - Commit: `feat(search): search endpoints`
3. Search page with tabs for each mode, upload previews and results showing the band and the label "Possible match".
   - Commit: `feat(web): search page`
4. Privacy test proving uploaded search images and their embeddings are not persisted anywhere.
   - Commit: `test(search): privacy verification`

## Detailed instructions (do these in order)
**Task 1: ML match**
1. `POST /match` (multipart, up to 5 images) runs detect, gate, embed and query in memory and returns `MatchResponse`; log only counts. Commit.

**Task 2: API search**
1. `SearchService` chooses an `ISearchMode` (ByImage, MultiAngle, ByCase) and calls `IMlClient.match`; audit each search without the image. Commit.

**Task 3: Page**
1. Build tabs, dropzone previews, progress and result cards with the "Possible match" label. Commit.

**Task 4: Privacy test**
1. Search with a real photo; verify nothing was stored in Mongo, Cloudinary, Pinecone or logs. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ISearchMode`. Base classes: `BaseService`. Implements: three modes. Injected: modes by map token.
- Polymorphism: the service dispatches by mode. Inheritance vs composition: composition of modes.

## Database responsibility (which store and why)
Pinecone: read only. MongoDB: audit entries and case lookup. No persistence of uploaded images or embeddings.

## Frontend rendering and component boundaries
- Search page: server shell, client tabs and dropzones. Files: `loading.tsx`, `error.tsx`.

## Implementation notes
- ML `/match` accepts multipart images, processes them in memory and returns results; no persistence, and request bodies are not logged.
- Multi-angle search averages per-case scores across the provided images (max over modalities), documented in the response `explanation`.

## Data schema
None (no persistence by design).

## Types and contracts
```ts
export interface SearchResultDto { caseId: Id; caseNumber: string; personName: string; band: Band; modalities: ('face'|'reid')[]; probability?: never /* not shown to users */; matchedReferenceIds: Id[] }
export class SearchByCaseDto { @IsMongoId() caseId: string; @IsOptional() @IsInt() @Min(1) @Max(20) limit?: number }
```
```python
class MatchResponse(BaseModel): results: list[CaseMatch]
class CaseMatch(BaseModel): caseId: str; band: str; modalities: list[str]; probability: float
```

## Server changes
- ML: `app/routers/match.py`, `app/services/match_service.py`; API: `search/{search.module,controller,service}.ts` using `IMlClient.match`; routes `POST /search/by-image`, `/search/multi-angle` (multipart), `POST /search/by-case`.

## Client changes
- `app/(dashboard)/search/page.tsx`, `frontend/src/features/search/components/{search-tabs,image-dropzone,search-results,result-card}.tsx`, hook `useSearch`.

## UI specification
- Tabs: "By photo", "Multiple photos", "Similar cases". Photo tabs have a dropzone with preview thumbnails and a notice "Photos are processed in memory and not stored".
- Results list shows case number, name, band badge, "Possible match" label and an "Open case" button; empty result says "No active case matches this photo above the threshold".
- Searching shows a determinate-less progress bar and disables the button; errors map to friendly text (no face found, unsupported file).

## SOLID and design patterns
- Strategy (search mode handlers: ByImage, MultiAngle, ByCase behind `ISearchMode`), Adapter (`IMlClient`), OCP (new mode adds a class), SRP.

## Acceptance criteria (all must be shown with real output)
- searching with a photo of an enrolled person returns that case
- an unrelated photo returns nothing above threshold
- uploaded images leave no trace
- search p95 under 3 s

## Rollback
revert; matching pipeline unaffected

## Docs to update
API, SECURITY, DATA_FLOW, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
add footage search

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
