/**
 * Rehearsal runner — Phase 60
 *
 * Executes every RehearsalStep in order, records timing and evidence,
 * writes a JSONL log to docs/rehearsal-log.jsonl, and prints a summary.
 *
 * Usage (staging):
 *   BASE_URL=https://staging.example.com \
 *   ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=... \
 *   REVIEWER_EMAIL=reviewer@example.com REVIEWER_PASSWORD=... \
 *   npx ts-node --project tsconfig.scripts.json scripts/rehearsal/run.ts
 *
 * OOP design
 *   RehearsalRunner owns the step list (composition).
 *   It calls BaseRehearsalStep.execute() polymorphically via the
 *   RehearsalStep interface — each step records its own timing.
 *   SRP: the runner only iterates; steps own their logic.
 *
 * BLOCKED note: Scenes 2-5 and 9 require live staging infra.
 * The script records BLOCKED outcomes without hiding them.
 */

import * as fs from 'fs';
import * as path from 'path';
import { chromium } from 'playwright';
import type { RehearsalContext, RehearsalStep } from './steps';
import { buildSteps } from './steps';

// ─── Runner ──────────────────────────────────────────────────────────────────

class RehearsalRunner {
  private readonly logPath: string;
  private readonly shared = new Map<string, unknown>();

  constructor(
    private readonly baseUrl: string,
    private readonly adminEmail: string,
    private readonly adminPassword: string,
    private readonly reviewerEmail: string,
    private readonly reviewerPassword: string,
  ) {
    this.logPath = path.resolve(__dirname, '../../docs/rehearsal-log.jsonl');
  }

  async run(): Promise<void> {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    // Obtain admin JWT for API calls.
    const token = await this.login(this.adminEmail, this.adminPassword);

    const ctx: RehearsalContext = {
      baseUrl: this.baseUrl,
      apiUrl: `${this.baseUrl}/api/v1`,
      adminEmail: this.adminEmail,
      adminPassword: this.adminPassword,
      reviewerEmail: this.reviewerEmail,
      reviewerPassword: this.reviewerPassword,
      page,
      api: (pathSuffix, opts = {}) => {
        const url = pathSuffix.startsWith('/') ? `${this.baseUrl}/api/v1${pathSuffix}` : pathSuffix;
        return fetch(url, {
          ...opts,
          headers: {
            Authorization: `Bearer ${token}`,
            ...(opts.headers ?? {}),
          },
        });
      },
      set: (k, v) => this.shared.set(k, v),
      get: <T>(k: string) => this.shared.get(k) as T,
    };

    const steps = buildSteps();
    const results: RehearsalStep[] = [];

    console.log(`\n=== SentinelVision Rehearsal — ${new Date().toISOString()} ===\n`);

    for (const step of steps) {
      process.stdout.write(`  [${step.id}] ${step.action} … `);
      const result = await step.execute(ctx);
      results.push(result);

      const mark = result.ok ? '✓' : result.evidence?.startsWith('BLOCKED') ? '⊘' : '✗';
      console.log(`${mark}  ${result.actualMs} ms`);
      if (!result.ok) console.log(`    → ${result.evidence}`);

      // Append to JSONL log immediately (crash-safe).
      fs.appendFileSync(this.logPath, JSON.stringify(result) + '\n', 'utf-8');
    }

    await browser.close();
    this.printSummary(results);
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private async login(email: string, password: string): Promise<string> {
    const res = await fetch(`${this.baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(`Login failed: ${res.status} ${await res.text()}`);
    const body = await res.json();
    const token: string | undefined = body.data?.accessToken;
    if (!token) throw new Error(`No accessToken in login response: ${JSON.stringify(body)}`);
    return token;
  }

  private printSummary(results: RehearsalStep[]): void {
    const passed = results.filter((r) => r.ok).length;
    const blocked = results.filter((r) => !r.ok && r.evidence?.startsWith('BLOCKED')).length;
    const failed = results.filter((r) => !r.ok && !r.evidence?.startsWith('BLOCKED')).length;
    const totalMs = results.reduce((s, r) => s + (r.actualMs ?? 0), 0);

    console.log('\n=== Summary ===');
    console.log(`  Passed : ${passed}`);
    console.log(`  BLOCKED: ${blocked}`);
    console.log(`  Failed : ${failed}`);
    console.log(`  Total  : ${totalMs} ms`);
    console.log(`  Log    : ${this.logPath}`);

    if (failed > 0) {
      console.error('\nFailed steps:');
      results
        .filter((r) => !r.ok && !r.evidence?.startsWith('BLOCKED'))
        .forEach((r) => console.error(`  ${r.id}: ${r.evidence}`));
      process.exitCode = 1;
    }
  }
}

// ─── Entry point ─────────────────────────────────────────────────────────────

const BASE_URL = process.env['BASE_URL'] ?? 'http://localhost:3000';
const ADMIN_EMAIL = process.env['ADMIN_EMAIL'] ?? '';
const ADMIN_PASSWORD = process.env['ADMIN_PASSWORD'] ?? '';
const REVIEWER_EMAIL = process.env['REVIEWER_EMAIL'] ?? '';
const REVIEWER_PASSWORD = process.env['REVIEWER_PASSWORD'] ?? '';

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD');
  process.exit(1);
}

new RehearsalRunner(BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD, REVIEWER_EMAIL, REVIEWER_PASSWORD)
  .run()
  .catch((err) => {
    console.error('Rehearsal runner crashed:', err);
    process.exit(1);
  });
