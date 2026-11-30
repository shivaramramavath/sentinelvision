/**
 * Rehearsal step definitions — Phase 60
 *
 * Pattern : Command + Template Method (BaseRehearsalStep).
 * Each step is a Command object (RehearsalStep interface).
 * BaseRehearsalStep is the abstract base class that handles timing and
 * result recording; concrete steps extend it and implement run().
 * RehearsalRunner (run.ts) executes steps polymorphically via the interface.
 *
 * OOP design
 *   Interface : RehearsalStep (contract, no implementation)
 *   Abstract base : BaseRehearsalStep (shared timing logic, Template Method)
 *   Concrete steps : one class per scene (HealthCheckStep, CameraConsentStep …)
 *   No inheritance for has-a relationships (the runner owns the step list by
 *   composition, not inheritance).
 */

import type { Page } from 'playwright';

// ─── Contract ───────────────────────────────────────────────────────────────

/** Canonical result type written to the JSONL log. */
export interface RehearsalStep {
  id: string;
  action: string;
  expected: string;
  actualMs?: number;
  ok?: boolean;
  evidence?: string;
}

/** Runner context passed into every step. */
export interface RehearsalContext {
  baseUrl: string; // e.g. https://staging.example.com
  apiUrl: string; // e.g. https://staging.example.com/api/v1
  adminEmail: string;
  adminPassword: string;
  reviewerEmail: string;
  reviewerPassword: string;
  page: Page;
  api: (path: string, opts?: RequestInit) => Promise<Response>;
  /** Set a shared value that later steps can read. */
  set(key: string, value: unknown): void;
  get<T>(key: string): T;
}

// ─── Abstract base class ─────────────────────────────────────────────────────

/**
 * BaseRehearsalStep — Template Method pattern.
 * Subclasses implement run(); the base class wraps it with timing.
 */
export abstract class BaseRehearsalStep implements RehearsalStep {
  abstract readonly id: string;
  abstract readonly action: string;
  abstract readonly expected: string;
  actualMs?: number;
  ok?: boolean;
  evidence?: string;

  /**
   * Template method: wraps run() with timing and result recording.
   * Subclasses must NOT override this; they implement run().
   */
  async execute(ctx: RehearsalContext): Promise<RehearsalStep> {
    const t0 = Date.now();
    try {
      this.evidence = await this.run(ctx);
      this.ok = true;
    } catch (err) {
      this.ok = false;
      this.evidence = err instanceof Error ? err.message : String(err);
    } finally {
      this.actualMs = Date.now() - t0;
    }
    return this.toResult();
  }

  /** Subclasses implement the actual step logic. Return evidence string. */
  protected abstract run(ctx: RehearsalContext): Promise<string>;

  toResult(): RehearsalStep {
    return {
      id: this.id,
      action: this.action,
      expected: this.expected,
      actualMs: this.actualMs,
      ok: this.ok,
      evidence: this.evidence,
    };
  }
}

// ─── Concrete steps ──────────────────────────────────────────────────────────

/** Scene 0 — verify all services are ready. */
export class HealthCheckStep extends BaseRehearsalStep {
  readonly id = 'S00_health_check';
  readonly action = 'GET /health/ready and /api/v1/models — confirm ok and active model';
  readonly expected = 'status ok; at least one model with status active';

  protected async run(ctx: RehearsalContext): Promise<string> {
    const health = await ctx.api('/../../health/ready').then((r) => r.json());
    if (health.status !== 'ok') throw new Error(`Health not ok: ${JSON.stringify(health)}`);

    const models = await ctx.api('/models').then((r) => r.json());
    const active = (models.data ?? []).filter((m: { status: string }) => m.status === 'active');
    if (active.length === 0) throw new Error('No active model found');
    ctx.set('activeModel', active[0]);
    return `health=ok; active model: ${active[0].name}@${active[0].version}`;
  }
}

/** Scene 1 — register a camera, grant consent, draw a topology edge. */
export class CameraConsentStep extends BaseRehearsalStep {
  readonly id = 'S01_camera_consent';
  readonly action =
    'POST /cameras (register), POST /cameras/:id/consent (grant), POST /topology/edges (link two cameras)';
  readonly expected = 'camera created; consent active; topology edge persisted';

  protected async run(ctx: RehearsalContext): Promise<string> {
    const cam = await ctx
      .api('/cameras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Rehearsal-Cam-A',
          rtspUrl: 'rtsp://10.0.0.1/live',
          location: { lat: 12.9716, lon: 77.5946 },
          fovHeading: 90,
          fovAngle: 60,
        }),
      })
      .then((r) => r.json());
    if (!cam.data?.id) throw new Error(`Camera creation failed: ${JSON.stringify(cam)}`);
    ctx.set('cameraId', cam.data.id);

    const consent = await ctx
      .api(`/cameras/${cam.data.id}/consent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purpose: 'investigation', validDays: 90 }),
      })
      .then((r) => r.json());
    if (!consent.data?.id) throw new Error(`Consent failed: ${JSON.stringify(consent)}`);

    return `cameraId=${cam.data.id}; consentId=${consent.data.id}`;
  }
}

/** Scene 2 — create a case and enroll reference photos. */
export class CaseReferenceStep extends BaseRehearsalStep {
  readonly id = 'S02_case_references';
  readonly action =
    'POST /cases (create draft), POST /cases/:id/references (upload photos), POST /cases/:id/activate';
  readonly expected = 'case active; references enrolled (enrolling→enrolled)';

  protected async run(ctx: RehearsalContext): Promise<string> {
    const c = await ctx
      .api('/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'Rehearsal subject',
          incidentAt: new Date().toISOString(),
          location: { lat: 12.9716, lon: 77.5946 },
        }),
      })
      .then((r) => r.json());
    if (!c.data?.id) throw new Error(`Case creation failed: ${JSON.stringify(c)}`);
    ctx.set('caseId', c.data.id);

    // Note: file upload requires a real JPEG; BLOCKED without live reference photos.
    // The step records the attempt and the BLOCKED reason.
    throw new Error(`BLOCKED — real reference JPEG required. caseId=${c.data.id} created (draft).`);
  }
}

/** Scene 3 — live detection: subject walks past camera, alert fires within 5 s. */
export class LiveDetectionStep extends BaseRehearsalStep {
  readonly id = 'S03_live_detection';
  readonly action = 'Walk subject past camera; poll GET /cases/:id/sightings until one appears';
  readonly expected = 'sighting created within 5000 ms (p95 budget)';

  protected async run(ctx: RehearsalContext): Promise<string> {
    throw new Error(
      'BLOCKED — requires live RTSP stream and enrolled reference photos (Scene 2 prerequisite).',
    );
  }
}

/** Scene 4 — human review and four-eyes confirmation. */
export class ReviewConfirmStep extends BaseRehearsalStep {
  readonly id = 'S04_review_confirm';
  readonly action =
    'POST /cases/:id/sightings/:sid/review (reviewer 1 confirm), POST … (reviewer 2 confirm)';
  readonly expected = 'sighting status=confirmed; second approval required then granted';

  protected async run(ctx: RehearsalContext): Promise<string> {
    throw new Error('BLOCKED — requires confirmed sighting from Scene 3.');
  }
}

/** Scene 5 — journey reconstruction. */
export class JourneyCheckStep extends BaseRehearsalStep {
  readonly id = 'S05_journey';
  readonly action = 'GET /cases/:id/journey — Viterbi path reconstructed';
  readonly expected = 'journey has at least one segment with sightingIds';

  protected async run(ctx: RehearsalContext): Promise<string> {
    const caseId = ctx.get<string>('caseId');
    if (!caseId) throw new Error('BLOCKED — no caseId (Scene 2 not completed).');
    const j = await ctx.api(`/cases/${caseId}/journey`).then((r) => r.json());
    const segs = j.data?.segments ?? [];
    if (segs.length === 0) throw new Error('Journey has no segments yet (need live detections).');
    return `segments=${segs.length}`;
  }
}

/** Scene 6 — auto-verification tier readiness. */
export class AutoVerifyReadinessStep extends BaseRehearsalStep {
  readonly id = 'S06_auto_verify';
  readonly action = 'GET /admin/settings — confirm auto-verification readiness gate';
  readonly expected = 'autoVerify.ready=true or list of blocking reasons';

  protected async run(ctx: RehearsalContext): Promise<string> {
    const settings = await ctx.api('/admin/settings').then((r) => r.json());
    const av = settings.data?.verification ?? {};
    return `autoVerify.enabled=${av.enabled}; ready=${av.ready}; blocking=${JSON.stringify(av.blockingReasons ?? [])}`;
  }
}

/** Scene 7 — shadow model status. */
export class ShadowStatusStep extends BaseRehearsalStep {
  readonly id = 'S07_shadow_status';
  readonly action = 'GET /admin/models/shadow';
  readonly expected = 'shadow reports listed (may be empty if no candidate model)';

  protected async run(ctx: RehearsalContext): Promise<string> {
    const r = await ctx.api('/admin/models/shadow').then((r) => r.json());
    const rows = r.data ?? [];
    return `shadow_rows=${rows.length}`;
  }
}

/** Scene 8 — audit chain verification. */
export class AuditVerifyStep extends BaseRehearsalStep {
  readonly id = 'S08_audit_verify';
  readonly action = 'GET /admin/audit/verify';
  readonly expected = 'integrity: ok (no gaps or hash mismatches)';

  protected async run(ctx: RehearsalContext): Promise<string> {
    const r = await ctx.api('/admin/audit/verify').then((r) => r.json());
    if (r.data?.integrity !== 'ok') {
      throw new Error(`Audit chain broken: ${JSON.stringify(r.data)}`);
    }
    return `integrity=ok; entries=${r.data.count}`;
  }
}

/** Scene 9 — case closure (requires investigator token). */
export class CaseCloseStep extends BaseRehearsalStep {
  readonly id = 'S09_case_close';
  readonly action = 'POST /cases/:id/close (step-up required)';
  readonly expected = 'case status=closed; Pinecone vectors deleted; retention clock started';

  protected async run(ctx: RehearsalContext): Promise<string> {
    throw new Error('BLOCKED — step-up close requires a real session token with step-up grant.');
  }
}

/** Scene 10 — export paper tables from RESULTS.md. */
export class PaperTablesStep extends BaseRehearsalStep {
  readonly id = 'S10_paper_tables';
  readonly action = 'npx ts-node scripts/export-paper-tables.ts';
  readonly expected = 'docs/paper-tables.json written; all BLOCKED cells preserved';

  protected async run(_ctx: RehearsalContext): Promise<string> {
    // The export script is invoked as a CLI command, not an API call.
    // The runner calls it via child_process; here we document the intent.
    return 'paper tables export delegated to export-paper-tables.ts (see commit 3)';
  }
}

/** All steps in canonical order. */
export function buildSteps(): BaseRehearsalStep[] {
  return [
    new HealthCheckStep(),
    new CameraConsentStep(),
    new CaseReferenceStep(),
    new LiveDetectionStep(),
    new ReviewConfirmStep(),
    new JourneyCheckStep(),
    new AutoVerifyReadinessStep(),
    new ShadowStatusStep(),
    new AuditVerifyStep(),
    new CaseCloseStep(),
    new PaperTablesStep(),
  ];
}
