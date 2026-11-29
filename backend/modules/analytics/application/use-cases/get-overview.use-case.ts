import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { OVERVIEW_PROVIDER } from '../../analytics.tokens.js';
import type {
  IOverviewProvider,
  OverviewDto,
} from '../../domain/interfaces/overview-provider.interface.js';

@Injectable()
export class GetOverviewUseCase extends BaseUseCase<void, OverviewDto> {
  protected readonly useCaseName = 'GetOverviewUseCase';

  constructor(
    @Inject(OVERVIEW_PROVIDER)
    private readonly provider: IOverviewProvider,
  ) {
    super();
  }

  protected async run(): Promise<OverviewDto> {
    return this.provider.overview();
  }
}
