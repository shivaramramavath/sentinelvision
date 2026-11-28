import { Logger } from '@nestjs/common';
import { RequestContext } from '../../../common/context/request-context.js';
import type {
  IUnitOfWork,
  TxContext,
} from '../../../infrastructure/database/transactions/unit-of-work.interface.js';
import { BaseException } from '../exceptions/base.exception.js';

export interface UseCaseContext {
  requestId: string;
  tx?: TxContext;
}

export abstract class BaseUseCase<I, O> {
  protected abstract readonly useCaseName: string;
  protected readonly transactional: boolean = false;
  private _logger?: Logger;

  protected constructor(protected readonly uow?: IUnitOfWork) {}

  protected get logger(): Logger {
    if (!this._logger) {
      this._logger = new Logger(this.useCaseName);
    }
    return this._logger;
  }

  protected abstract run(input: I, ctx: UseCaseContext): Promise<O>;

  async execute(input: I): Promise<O> {
    const requestId = RequestContext.getRequestId() ?? '';
    const start = Date.now();
    this.logger.debug(`[${requestId}] ${this.useCaseName} started`);

    try {
      const result =
        this.transactional && this.uow
          ? await this.uow.run((tx) => this.run(input, { requestId, tx }))
          : await this.run(input, { requestId });

      this.logger.debug(
        `[${requestId}] ${this.useCaseName} completed in ${Date.now() - start}ms`,
      );
      return result;
    } catch (err) {
      if (err instanceof BaseException) {
        throw err;
      }
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `[${requestId}] ${this.useCaseName} failed: ${message}`,
      );
      throw new BaseException('INTERNAL_ERROR', 'Internal server error', 500);
    }
  }
}
