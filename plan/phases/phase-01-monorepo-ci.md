# Phase 01: Monorepo and CI pipeline

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
A working monorepo with three apps, shared tooling, commit hooks and a CI pipeline that runs on every push.

## Ready when (definition of ready)
- Node 20+, pnpm, Python 3.11+, Git, a GitHub repository (or equivalent CI host)

## Updated in this version (latest decisions)
- Repository layout changed to `backend/`, `frontend/`, `ml-service/` with an import-boundary check.

## Architecture delta (what this phase changes in the system)
- Adds the three app skeletons (web, api, ml) and CI; no runtime connections between them yet.

## Features delivered
- Monorepo, health routes, lint, format, commit hooks, CI pipeline.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /api/v1/health`. ML: `GET /health`. Web: `/` (plain page).

## Entities and data (Mongo, Redis, Pinecone, files)
- None.

## Folder structure (files created or changed in this phase)
```text
.github/workflows/ci.yml  .husky/  commitlint.config.cjs  pnpm-workspace.yaml  .nvmrc  .editorconfig  .gitignore  .dependency-cruiser.cjs
backend/apps/api/src/{main.ts,api.module.ts,bootstrap/}  backend/apps/worker/src/{main.ts,worker.module.ts}  backend/libs/  backend/modules/  backend/test/{unit,integration,e2e,fixtures,support}
frontend/src/app/{layout.tsx,page.tsx}  frontend/src/{features,shared,infrastructure,server}/
ml-service/src/{main.py,app.py}  ml-service/tests/test_health.py
contracts/  infra/README.md
```

## Task summary (each task ends with one commit)
1. Repo tooling. Create root package.json (private), pnpm-workspace.yaml (apps/*), .nvmrc (Node 20), .gitignore (node_modules, .env*, !.env.example, dist, .next, __pycache__, .venv, models, *.mp4), .editorconfig.
   - Commit: `chore: init monorepo tooling`
2. Scaffold apps. frontend = Next.js (App Router, TypeScript, Tailwind, alias @/*); backend = NestJS (strict TypeScript) with GET /api/v1/health; ml-service = FastAPI with pyproject.toml, pinned deps, ruff, pytest and GET /health.
   - Commit: `chore: scaffold web api and ml`
3. Lint and format. Prettier, ESLint (web, api), ruff (ml). Root scripts: lint, format, test, build that run every app.
   - Commit: `chore: lint and format`
4. Commit hooks. Husky + lint-staged + commitlint (Conventional Commits).
   - Commit: `chore: commit hooks`
5. CI pipeline. GitHub Actions workflow: install with cache, lint, test, build for web and api; separate Python job for ml; runs on pull requests and main. Fail on any error.
   - Commit: `ci: add pipeline`
6. Env examples and infra folder. .env.example in each app (ports only), empty infra/ with a README.
   - Commit: `chore: env examples and infra folder`

## Detailed instructions (do these in order)
**Before you start:** create the branch `phase/01-monorepo-ci`. Confirm Node 20, pnpm, Python 3.11 and Git versions with `node -v`, `pnpm -v`, `python --version`, `git --version` and write them into ENVIRONMENT.md.

**Task 1: Repo tooling**
1. Run `git init` if needed. Create `pnpm-workspace.yaml` listing `apps/*`. Create a root `package.json` with `"private": true`, scripts placeholders (`lint`, `format`, `test`, `build`) and `"packageManager"` pinned to your pnpm version.
2. Add `.nvmrc` containing `20`. Add `.editorconfig` (UTF-8, LF, 2 spaces, final newline).
3. Write `.gitignore` covering `node_modules`, `.env*` with `!.env.example`, `dist`, `.next`, `__pycache__`, `.venv`, `models/`, `*.mp4`, `*.onnx`, `*.pt`, `coverage`, `.DS_Store`.
4. Verify: `git status` shows only the new config files. Commit.

**Task 2: Scaffold the three apps**
1. `frontend`: run the official `create-next-app` with TypeScript, Tailwind, ESLint, App Router and the `@/*` alias; remove demo content and keep a plain page.
2. `backend`: run `nest new` into `backend` with strict TypeScript. Add `GET /api/v1/health` in a `health` module that returns `{status:'ok', service:'api', time}`.
3. `ml-service`: create `pyproject.toml` (requires-python 3.11, pinned fastapi, uvicorn, pydantic, pytest, ruff, httpx), `app/main.py` with `GET /health`, and `tests/test_health.py`.
4. Verify each app starts on its own port (web 3000, api 4000, ml 8000) and the health routes answer. Commit.

**Task 3: Lint and format**
1. Add Prettier at the root with a shared config; ESLint configs in web and api; ruff config in ml (line length 100, import sorting).
2. Root scripts call `pnpm -r lint`, `pnpm -r test`, `pnpm -r build`; add `pnpm lint:ml` and `pnpm test:ml` that call ruff and pytest through the venv.
3. Run lint on a fresh checkout and fix every warning. Commit.

**Task 4: Commit hooks**
1. Install Husky, lint-staged and commitlint with `@commitlint/config-conventional`; set allowed types to feat, fix, chore, docs, test, refactor, perf, ci, ops, research.
2. Add a `pre-commit` hook that runs lint-staged and a `commit-msg` hook that runs commitlint.
3. Verify by trying `git commit -m "bad message"` (must be rejected) and a valid message (must pass). Commit.

**Task 5: CI pipeline**
1. Create `.github/workflows/ci.yml` with jobs `web`, `api` and `ml`. Use `actions/setup-node` with pnpm cache and `actions/setup-python` with pip cache.
2. Each job installs, lints, type-checks, tests and builds; CI triggers on pull requests and pushes to main.
3. Push the branch, open a pull request and confirm all jobs are green. Make branch protection require them (a repository setting, do it or tell the user). Commit.

**Task 6: Env examples and infra folder**
1. Add `.env.example` to each app containing only ports and `NODE_ENV` for now, with comments.
2. Create `infra/README.md` explaining that infrastructure lives here.
3. Commit, then run the whole checklist and write the end-of-phase report.

**Structure update (new repository layout, do this in Tasks 1, 2 and 6)**
1. Create the three roots `backend/`, `frontend/`, `ml-service/` plus `contracts/`, `infra/`, `docs/`. The pnpm workspace lists `backend/apps/*` and `frontend`; `ml-service` has its own `pyproject.toml`.
2. Scaffold `backend/apps/api` (main.ts, api.module.ts, bootstrap folder) and `backend/apps/worker` (main.ts, worker.module.ts), empty `libs/` and `modules/`.
3. Add an import-boundary check (`dependency-cruiser` or `eslint-plugin-boundaries`) with the rules: domain imports nothing; application imports domain; infrastructure implements interfaces; presentation calls use cases; modules never import other modules' infrastructure. Add it to CI.
4. Test folders use `support` (helpers) and `fixtures` (real data); do not create a `mocks` folder.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: none yet (tooling phase). Base classes: none. Dependency injection: not applicable.
- Why: abstractions are added only with a purpose; this phase just fixes the structure where later interfaces will live.

## Database responsibility (which store and why)
No database used. Reason: infrastructure only.

## Implementation notes
- Use pnpm workspaces so each app has its own lockfile entries but shares tooling. Pin Node (.nvmrc) and Python (pyproject `requires-python`).
- CI jobs: `web` (install, lint, typecheck, test, build), `api` (same), `ml` (ruff, pytest). Cache pnpm store and pip. Branch protection: CI must pass before merge.
- commitlint config: `@commitlint/config-conventional` with allowed types feat, fix, chore, docs, test, refactor, perf, ci, ops, research.

## Data schema
None in this phase (no persistence yet).

## Types and contracts
```ts
// backend/libs/observability/health/health.types.ts
export interface HealthResponse { status: 'ok'; service: 'api'; time: IsoDate }
```
```python
# ml-service/src/api/routes/health.py
class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: Literal["ml"]
```

## Server changes
- api: `GET /api/v1/health` in `health/` module (controller only). ml: `GET /health` in `routers/health.py`.
- Root scripts: `pnpm -r lint | test | build`, `pnpm dev` runs all three with a process manager script.

## Client changes
- web: default Next.js page replaced by a plain page showing the app name. No UI libraries yet.

## UI specification
Plain white page, centred product name in 20px/600 and one muted line "Setting up". No navigation.

## SOLID and design patterns
- SRP: tooling config lives in dedicated root files. DIP is not applicable yet. Convention: apps never import each other.

## Acceptance criteria (all must be shown with real output)
- all three apps start and answer their health routes
- a pushed branch shows a green CI run
- a bad commit message is blocked by the hook
- pnpm test runs one real test per app

## Rollback
delete the branch; nothing external is created

## Docs to update
CODEMAP (monorepo tree), ENVIRONMENT (prerequisites, ports), RUNBOOK (start each app), TESTING (commands), PROGRESS, CHANGELOG

## Do NOT
add any business logic or UI libraries

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
