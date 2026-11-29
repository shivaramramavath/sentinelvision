import type {
  IRepository,
  TxSessionContext,
} from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { VerificationSettingsEntity } from '../entities/verification-settings.entity.js';

export interface IVerificationSettingsRepository extends IRepository<VerificationSettingsEntity> {
  getSingleton(): Promise<VerificationSettingsEntity>;
  updateSingleton(
    patch: Partial<
      Omit<
        VerificationSettingsEntity,
        'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'isDeleted'
      >
    >,
    ctx?: TxSessionContext,
  ): Promise<VerificationSettingsEntity>;
}
