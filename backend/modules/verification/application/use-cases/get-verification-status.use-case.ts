import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type {
  AutoPauseState,
  IAutoPauseService,
  IReadinessGate,
} from '../../domain/interfaces/verification-policy.interface.js';
import type { IVerificationSettingsRepository } from '../../domain/interfaces/verification-settings-repository.interface.js';
import {
  AUTO_PAUSE_SERVICE,
  READINESS_GATE,
  VERIFICATION_SETTINGS_REPOSITORY,
} from '../../verification.tokens.js';
import {
  type VerificationSettingsDto,
  VerificationSettingsMapper,
} from '../mappers/verification-settings.mapper.js';

export interface VerificationStatusDto {
  ready: boolean;
  reason?: string;
  pause: AutoPauseState;
  settings: VerificationSettingsDto;
}

@Injectable()
export class GetVerificationStatusUseCase extends BaseUseCase<
  void,
  VerificationStatusDto
> {
  protected readonly useCaseName = 'GetVerificationStatusUseCase';

  constructor(
    @Inject(VERIFICATION_SETTINGS_REPOSITORY)
    private readonly repo: IVerificationSettingsRepository,
    @Inject(READINESS_GATE) private readonly readinessGate: IReadinessGate,
    @Inject(AUTO_PAUSE_SERVICE) private readonly autoPause: IAutoPauseService,
    private readonly mapper: VerificationSettingsMapper,
  ) {
    super();
  }

  protected async run(): Promise<VerificationStatusDto> {
    const [settings, readiness, pause] = await Promise.all([
      this.repo.getSingleton(),
      this.readinessGate.check(),
      this.autoPause.getState(),
    ]);

    return {
      ready: readiness.ready && settings.globalEnabled,
      reason: !settings.globalEnabled ? 'GLOBAL_DISABLED' : readiness.reason,
      pause,
      settings: this.mapper.toDto(settings),
    };
  }
}
