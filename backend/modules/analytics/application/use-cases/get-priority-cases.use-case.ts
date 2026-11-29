import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { PriorityCaseDto } from '../../domain/interfaces/overview-provider.interface.js';

@Injectable()
export class GetPriorityCasesUseCase extends BaseUseCase<
  void,
  PriorityCaseDto[]
> {
  protected readonly useCaseName = 'GetPriorityCasesUseCase';

  constructor(@InjectConnection() private readonly connection: Connection) {
    super();
  }

  protected async run(): Promise<PriorityCaseDto[]> {
    const db = this.connection.db;
    if (!db) return [];

    const cases = await db
      .collection('cases')
      .find({ status: 'active', deletedAt: null })
      .sort({ priority: 1, updatedAt: -1 })
      .limit(5)
      .toArray();

    return Promise.all(
      cases.map(async (c) => {
        const id = String(c._id);
        const latest = await db
          .collection('sightings')
          .find({
            caseId: id,
            status: { $in: ['confirmed', 'ml_verified'] },
            deletedAt: null,
          })
          .sort({ lastSeenUtc: -1 })
          .limit(1)
          .toArray();

        let lastSeenSummary: string | undefined;
        if (latest[0]) {
          const camName =
            (latest[0].location as { cameraName?: string } | undefined)
              ?.cameraName ?? String(latest[0].cameraId);
          const mins = Math.max(
            0,
            Math.floor(
              (Date.now() - new Date(latest[0].lastSeenUtc as Date).getTime()) /
                60_000,
            ),
          );
          lastSeenSummary = `Last seen: ${camName}, ${mins} min ago`;
        }

        return {
          id,
          caseNumber: String(c.caseNumber ?? id),
          personName: String(c.personName ?? 'Unknown'),
          priority: String(c.priority ?? 'normal'),
          status: String(c.status ?? 'active'),
          lastSeenSummary,
        };
      }),
    );
  }
}
