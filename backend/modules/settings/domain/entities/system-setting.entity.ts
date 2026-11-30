import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';

export interface SystemSettingProps {
  id: string;
  key: string;
  value: unknown;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class SystemSettingEntity extends BaseEntity {
  readonly key: string;
  readonly value: unknown;
  readonly updatedBy: string;

  constructor(props: SystemSettingProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.key = props.key;
    this.value = props.value;
    this.updatedBy = props.updatedBy;
  }
}
