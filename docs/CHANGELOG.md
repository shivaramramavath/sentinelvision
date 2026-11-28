# Changelog

One entry per phase, newest first. Format: Added, Changed, Removed, Docs updated.

## Unreleased

### Phase 01: Monorepo and CI pipeline (2026-11-28)
- Added: root pnpm workspace (`backend`, `backend/apps/*`, `frontend`), `.nvmrc`, `.editorconfig`, `.gitignore`, `.prettierrc.json`, `.prettierignore`, `.dependency-cruiser.cjs`, `commitlint.config.cjs`, `.husky/` hooks, `.github/workflows/ci.yml`, `scripts/run-ml.mjs`, `frontend` (Next.js App Router + Vitest), `backend` (NestJS monorepo `api` + `worker` + `health` module + Vitest + ESLint), `ml-service` (FastAPI + `GET /health` + Ruff + pytest), `contracts/.gitkeep`, `infra/README.md`, and `.env.example` in all three apps.
- Changed: `backend` restructured from single-app CLI output to `apps/api`, `apps/worker`, `libs/`, `modules/`, `test/`.
- Removed: default Next.js demo content and `@nestjs/observe` starter boilerplate.
- Docs updated: `ENVIRONMENT.md`, `RUNBOOK.md`, `TESTING.md`, `PROGRESS.md`, `CHANGELOG.md`.

<!-- Template
### Phase N: Name (commit abc1234, YYYY-MM-DD)
- Added:
- Changed:
- Removed:
- Docs updated:
-->
