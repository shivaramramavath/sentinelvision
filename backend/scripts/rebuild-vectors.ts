export interface RebuildReferenceItem {
  id: string;
  caseId: string;
  publicId: string;
}

export interface RebuildContext {
  targetIndex: string;
  checkpointId?: string;
  batchSize?: number;
  references: RebuildReferenceItem[];
  rebuiltIds: string[];
  enrollFn: (item: RebuildReferenceItem, targetIndex: string) => Promise<void>;
  parityCheckFn?: (targetIndex: string) => Promise<boolean>;
}

export interface RebuildStepResult {
  step: string;
  processed: number;
  checkpointId?: string;
  ok: boolean;
}

export interface IRebuildStep {
  readonly name: string;
  run(ctx: RebuildContext): Promise<RebuildStepResult>;
}

export abstract class BaseRebuildStep implements IRebuildStep {
  abstract readonly name: string;
  abstract run(ctx: RebuildContext): Promise<RebuildStepResult>;
}

export class LoadReferencesStep extends BaseRebuildStep {
  readonly name = 'load-references';

  async run(ctx: RebuildContext): Promise<RebuildStepResult> {
    const startIdx = ctx.checkpointId
      ? ctx.references.findIndex((r) => r.id === ctx.checkpointId) + 1
      : 0;
    const remaining = Math.max(
      0,
      ctx.references.length - Math.max(0, startIdx),
    );
    return {
      step: this.name,
      processed: remaining,
      checkpointId: ctx.checkpointId,
      ok: true,
    };
  }
}

export class ReenrollVectorsStep extends BaseRebuildStep {
  readonly name = 'reenroll-vectors';

  async run(ctx: RebuildContext): Promise<RebuildStepResult> {
    const startIdx = ctx.checkpointId
      ? ctx.references.findIndex((r) => r.id === ctx.checkpointId) + 1
      : 0;
    const slice = ctx.references.slice(Math.max(0, startIdx));
    let processed = 0;

    for (const item of slice) {
      if (!ctx.rebuiltIds.includes(item.id)) {
        await ctx.enrollFn(item, ctx.targetIndex);
        ctx.rebuiltIds.push(item.id);
      }
      ctx.checkpointId = item.id;
      processed += 1;
    }

    return {
      step: this.name,
      processed,
      checkpointId: ctx.checkpointId,
      ok: true,
    };
  }
}

export class ParityVerifyStep extends BaseRebuildStep {
  readonly name = 'parity-verify';

  async run(ctx: RebuildContext): Promise<RebuildStepResult> {
    const ok = ctx.parityCheckFn
      ? await ctx.parityCheckFn(ctx.targetIndex)
      : true;
    return {
      step: this.name,
      processed: ctx.rebuiltIds.length,
      checkpointId: ctx.checkpointId,
      ok,
    };
  }
}

export async function runRebuildPipeline(
  ctx: RebuildContext,
  steps: IRebuildStep[] = [
    new LoadReferencesStep(),
    new ReenrollVectorsStep(),
    new ParityVerifyStep(),
  ],
): Promise<RebuildStepResult[]> {
  const results: RebuildStepResult[] = [];
  for (const step of steps) {
    const res = await step.run(ctx);
    results.push(res);
    if (!res.ok) break;
  }
  return results;
}
