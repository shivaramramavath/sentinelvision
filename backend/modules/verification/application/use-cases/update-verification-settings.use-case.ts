import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import { AuditEventType } from '../../../audit/domain/enums/audit-event-type.enum.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import type { IVerificationSettingsRepository } from '../../domain/interfaces/verification-settings-repository.interface.js';
import { VerificationObjectCacheService } from '../../infrastructure/cache/verification-object-cache.service.js';
import { VERIFICATION_SETTINGS_REPOSITORY } from '../../verification.tokens.js';
import type { UpdateVerificationSettingsDto } from '../dto/verification.dto.js';
import {
  type VerificationSettingsDto,
  VerificationSettingsMapper,
} from '../mappers/verification-settings.mapper.js';

export interface UpdateVerificationSettingsInput {
  actorId: string;
  patch: UpdateVerificationSettingsDto;
}

@Injectable()
export class UpdateVerificationSettingsUseCase extends BaseUseCase<
  UpdateVerificationSettingsInput,
  VerificationSettingsDto
> {
  protected readonly useCaseName = 'UpdateVerificationSettingsUseCase';

  constructor(
    @Inject(VERIFICATION_SETTINGS_REPOSITORY)
    private readonly repo: IVerificationSettingsRepository,
    private readonly mapper: VerificationSettingsMapper,
    private readonly objectCache: VerificationObjectCacheService,
    @Inject(AUDIT_WRITER) private readonly auditWriter: IAuditWriter,
  ) {
    super();
  }

  protected async run(
    input: UpdateVerificationSettingsInput,
  ): Promise<VerificationSettingsDto> {
    const current = await this.repo.getSingleton();
    const updated = await this.repo.updateSingleton({
      ...input.patch,
      thresholds: input.patch.thresholds
        ? { ...current.thresholds, ...input.patch.thresholds }
        : current.thresholds,
    });
    await this.objectCache.set('singleton', updated);

    await this.auditWriter.record({
      type: AuditEventType.ModelActivated,
      actorId: input.actorId,
      subjectType: 'verification_settings',
      subjectId: updated.id,
      payload: { patch: input.patch },
    });

    return this.mapper.toDto(updated);
  }
}
