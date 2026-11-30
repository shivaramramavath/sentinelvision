import { Injectable } from '@nestjs/common';
import { DataClass } from '../../domain/enums/data-class.enum.js';
import type { IRetentionPolicy } from '../../domain/interfaces/retention-policy.interface.js';

const DEFAULT_DAYS: Record<DataClass, number> = {
  [DataClass.Candidates]: 90,
  [DataClass.Sightings]: 180,
  [DataClass.Evidence]: 365,
  [DataClass.Notifications]: 180,
  [DataClass.CaseAssets]: 365,
  [DataClass.Reports]: 365,
  [DataClass.TrainingData]: 90,
};

@Injectable()
export class ConfigRetentionPolicy implements IRetentionPolicy {
  cutoffFor(
    dataClass: DataClass,
    now: Date = new Date(),
    overrideDays?: Partial<Record<DataClass, number>>,
  ): Date {
    const days = overrideDays?.[dataClass] ?? DEFAULT_DAYS[dataClass];
    return new Date(now.getTime() - days * 86_400_000);
  }
}
