import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';
import type {
  JourneyPath,
  JourneyStep,
} from '../interfaces/journey-strategy.interface.js';

export interface JourneyProps {
  id: string;
  caseId: string;
  best: JourneyPath;
  alternatives: JourneyPath[];
  tentative: JourneyStep[];
  computedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class JourneyEntity extends BaseEntity {
  readonly caseId: string;
  readonly best: JourneyPath;
  readonly alternatives: JourneyPath[];
  readonly tentative: JourneyStep[];
  readonly computedAt: Date;

  constructor(props: JourneyProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.caseId = props.caseId;
    this.best = props.best;
    this.alternatives = props.alternatives;
    this.tentative = props.tentative;
    this.computedAt = props.computedAt;
  }
}
