import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { SystemSettingEntity } from '../../domain/entities/system-setting.entity.js';
import type { SystemSettingDocument } from '../../infrastructure/schemas/system-setting.schema.js';

export interface SystemSettingDto {
  key: string;
  value: unknown;
  updatedBy: string;
  updatedAt: string;
}

@Injectable()
export class SystemSettingMapper extends BaseMapper<
  SystemSettingEntity,
  SystemSettingDocument,
  SystemSettingDto
> {
  toDomain(doc: SystemSettingDocument): SystemSettingEntity {
    return new SystemSettingEntity({
      id: String(doc._id),
      key: doc.key,
      value: doc.value,
      updatedBy: doc.updatedBy,
      createdAt: doc.createdAt ?? new Date(),
      updatedAt: doc.updatedAt ?? new Date(),
      deletedAt: doc.deletedAt ?? null,
    });
  }

  toPersistence(entity: SystemSettingEntity): Partial<SystemSettingDocument> {
    return {
      key: entity.key,
      value: entity.value,
      updatedBy: entity.updatedBy,
      deletedAt: entity.deletedAt,
    };
  }

  toDto(entity: SystemSettingEntity): SystemSettingDto {
    return {
      key: entity.key,
      value: entity.value,
      updatedBy: entity.updatedBy,
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
