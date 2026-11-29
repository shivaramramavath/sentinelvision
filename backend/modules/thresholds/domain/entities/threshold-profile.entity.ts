import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';

export type ThresholdScope = 'default' | 'site' | 'camera_group';

export interface Bands {
  low: number;
  medium: number;
  high: number;
}

export interface VerifyThresholds {
  auto: number;
  faceOnlyStrict: number;
  margin: number;
}

export interface ThresholdProfileProps {
  id: string;
  scope: ThresholdScope;
  scopeRef?: string;
  bands: Bands;
  reidOnlyBands: Bands;
  verify: VerifyThresholds;
  active: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export class ThresholdProfileEntity extends BaseEntity {
  scope: ThresholdScope;
  scopeRef?: string;
  bands: Bands;
  reidOnlyBands: Bands;
  verify: VerifyThresholds;
  active: boolean;

  constructor(props: ThresholdProfileProps) {
    const now = new Date();
    super({
      id: props.id,
      createdAt: props.createdAt ?? now,
      updatedAt: props.updatedAt ?? now,
      deletedAt: null,
    });
    this.scope = props.scope;
    this.scopeRef = props.scopeRef;
    this.bands = props.bands;
    this.reidOnlyBands = props.reidOnlyBands;
    this.verify = props.verify;
    this.active = props.active;
  }
}
