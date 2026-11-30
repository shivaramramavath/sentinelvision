import { BadRequestException, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ActivateModelUseCase } from '../use-cases/activate-model.use-case.js';
import { ShadowService } from './shadow.service.js';

export interface PromotionGateResult {
  allowed: boolean;
  shadowDays: number;
  minShadowDays: number;
  agreementRate: number;
  noRegression: boolean;
  gatesPassed: boolean;
  approverPresent: boolean;
  reasons: string[];
}

export interface IPromotionPolicy {
  canPromote(input: {
    name: string;
    version: string;
    approverId?: string;
    minShadowDays?: number;
    minAgreementRate?: number;
    gatesPassed?: boolean;
  }): Promise<PromotionGateResult>;
}

@Injectable()
export class PromotionService implements IPromotionPolicy {
  constructor(
    private readonly shadowService: ShadowService,
    private readonly activateModel: ActivateModelUseCase,
    private readonly events: EventEmitter2,
  ) {}

  async canPromote(input: {
    name: string;
    version: string;
    approverId?: string;
    minShadowDays?: number;
    minAgreementRate?: number;
    gatesPassed?: boolean;
  }): Promise<PromotionGateResult> {
    const minShadowDays = input.minShadowDays ?? 3;
    const minAgreementRate = input.minAgreementRate ?? 0.9;
    const gatesPassed = input.gatesPassed ?? true;

    const reports = await this.shadowService.listReports(input.version, 30);
    const shadowDays = reports.length;
    const agreementRate =
      shadowDays > 0
        ? Number(
            (
              reports.reduce((acc, r) => acc + r.agreementRate, 0) / shadowDays
            ).toFixed(4),
          )
        : 0;
    const noRegression = shadowDays > 0 && agreementRate >= minAgreementRate;
    const approverPresent = Boolean(input.approverId);

    const reasons: string[] = [];
    if (shadowDays < minShadowDays) {
      reasons.push(`Shadow period ${shadowDays}d < ${minShadowDays}d minimum`);
    }
    if (!noRegression) {
      reasons.push(`Agreement rate ${agreementRate} below ${minAgreementRate}`);
    }
    if (!gatesPassed) {
      reasons.push('Phase 51d evaluation gates did not pass');
    }
    if (!approverPresent) {
      reasons.push('Admin approver is required');
    }

    return {
      allowed: reasons.length === 0,
      shadowDays,
      minShadowDays,
      agreementRate,
      noRegression,
      gatesPassed,
      approverPresent,
      reasons,
    };
  }

  async promote(input: {
    name: string;
    version: string;
    approverId: string;
    minShadowDays?: number;
    gatesPassed?: boolean;
  }) {
    const check = await this.canPromote(input);
    if (!check.allowed) {
      throw new BadRequestException(
        `Promotion blocked: ${check.reasons.join('; ')}`,
      );
    }

    const requiresReindex = input.name === 'reid';
    if (requiresReindex) {
      this.events.emit('models.reindex.requested', {
        name: input.name,
        version: input.version,
        actorId: input.approverId,
      });
    }

    const activated = await this.activateModel.execute({
      name: input.name,
      version: input.version,
      actorId: input.approverId,
    });

    return {
      status: 'promoted',
      requiresReindex,
      model: activated,
      gateCheck: check,
    };
  }

  async reject(input: {
    name: string;
    version: string;
    actorId: string;
    reason?: string;
  }) {
    this.events.emit('models.promotion.rejected', {
      name: input.name,
      version: input.version,
      actorId: input.actorId,
      reason: input.reason ?? 'Rejected by admin',
    });
    return {
      status: 'rejected',
      name: input.name,
      version: input.version,
      reason: input.reason ?? 'Rejected by admin',
    };
  }

  async tryAutoActivateCalibration(input: {
    name: string;
    version: string;
    autoActivateCalibration: boolean;
    gatesPassed: boolean;
    minShadowDays?: number;
  }): Promise<{ activated: boolean; reason?: string }> {
    if (input.name === 'reid') {
      return {
        activated: false,
        reason: 'Re-ID artifacts always require manual admin approval',
      };
    }
    if (input.name !== 'calibration' && input.name !== 'fusion') {
      return {
        activated: false,
        reason: 'Auto-activation applies only to calibration and fusion',
      };
    }
    if (!input.autoActivateCalibration) {
      return {
        activated: false,
        reason: 'autoActivateCalibration is disabled',
      };
    }
    const check = await this.canPromote({
      name: input.name,
      version: input.version,
      approverId: 'system:auto',
      minShadowDays: input.minShadowDays,
      gatesPassed: input.gatesPassed,
    });
    if (!check.allowed) {
      return { activated: false, reason: check.reasons.join('; ') };
    }

    await this.activateModel.execute({
      name: input.name,
      version: input.version,
      actorId: 'system:auto',
    });
    this.events.emit('models.auto_activated', {
      name: input.name,
      version: input.version,
      auto: true,
    });
    return { activated: true };
  }
}
