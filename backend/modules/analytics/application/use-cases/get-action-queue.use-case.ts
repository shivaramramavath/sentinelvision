import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { OVERVIEW_PROVIDER } from '../../analytics.tokens.js';
import type {
  ActionQueueItemDto,
  IOverviewProvider,
} from '../../domain/interfaces/overview-provider.interface.js';

@Injectable()
export class GetActionQueueUseCase extends BaseUseCase<
  void,
  ActionQueueItemDto[]
> {
  protected readonly useCaseName = 'GetActionQueueUseCase';

  constructor(
    @Inject(OVERVIEW_PROVIDER)
    private readonly provider: IOverviewProvider,
  ) {
    super();
  }

  protected async run(): Promise<ActionQueueItemDto[]> {
    const ov = await this.provider.overview();
    return [
      {
        kind: 'pending_reviews',
        label: 'Pending reviews',
        count: ov.pendingReviews,
        href: '/review',
      },
      {
        kind: 'pending_devices',
        label: 'Pending devices',
        count: ov.pendingDevices,
        href: '/cameras',
      },
      {
        kind: 'failed_evidence',
        label: 'Failed evidence',
        count: ov.failedEvidence,
        href: '/evidence',
      },
    ];
  }
}
