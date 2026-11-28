import { describe, expect, it } from 'vitest';
import { RequestContext } from '../../libs/common/context/request-context.js';
import { BaseException } from '../../libs/core/application/exceptions/base.exception.js';
import {
  BaseUseCase,
  type UseCaseContext,
} from '../../libs/core/application/services/base-use-case.js';
import type {
  IUnitOfWork,
  TxContext,
} from '../../libs/infrastructure/database/transactions/unit-of-work.interface.js';

class TestEchoUseCase extends BaseUseCase<
  { value: string },
  { value: string; requestId: string }
> {
  protected readonly useCaseName = 'TestEchoUseCase';
  protected override readonly transactional = true;

  constructor(uow: IUnitOfWork) {
    super(uow);
  }

  protected async run(
    input: { value: string },
    ctx: UseCaseContext,
  ): Promise<{ value: string; requestId: string }> {
    if (input.value === 'boom') {
      throw new Error('raw internal failure');
    }
    if (input.value === 'known') {
      throw new BaseException('KNOWN_ERR', 'Known business failure', 422);
    }
    expect(ctx.tx).toBeDefined();
    return { value: input.value, requestId: ctx.requestId };
  }
}

describe('BaseUseCase', () => {
  const uow: IUnitOfWork = {
    run: async <T>(work: (ctx: TxContext) => Promise<T>): Promise<T> =>
      work({ session: 'tx' }),
  };

  it('executes inside unit of work with requestId and maps unknown errors to BaseException', async () => {
    const uc = new TestEchoUseCase(uow);

    const ok = await RequestContext.run({ requestId: 'req-uc-1' }, () =>
      uc.execute({ value: 'hi' }),
    );
    expect(ok).toEqual({ value: 'hi', requestId: 'req-uc-1' });

    await expect(uc.execute({ value: 'known' })).rejects.toMatchObject({
      code: 'KNOWN_ERR',
      status: 422,
    });

    await expect(uc.execute({ value: 'boom' })).rejects.toMatchObject({
      code: 'INTERNAL_ERROR',
      status: 500,
    });
  });
});
