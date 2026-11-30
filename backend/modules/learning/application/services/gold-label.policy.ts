import { Injectable } from '@nestjs/common';
import {
  GOLD_LABEL_SOURCES,
  type IGoldLabelPolicy,
  type LabelCandidate,
} from '../../domain/interfaces/learning-policies.interface.js';

@Injectable()
export class GoldLabelPolicy implements IGoldLabelPolicy {
  private readonly allowed = new Set<string>(GOLD_LABEL_SOURCES);

  isGold(label: LabelCandidate): boolean {
    return this.allowed.has(label.source);
  }
}
