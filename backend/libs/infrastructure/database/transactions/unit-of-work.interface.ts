export const UNIT_OF_WORK = Symbol('UNIT_OF_WORK');

export interface TxContext {
  session?: unknown;
}

export interface IUnitOfWork {
  run<T>(work: (ctx: TxContext) => Promise<T>): Promise<T>;
}
