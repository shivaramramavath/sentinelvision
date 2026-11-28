import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import type { IUnitOfWork, TxContext } from './unit-of-work.interface.js';

@Injectable()
export class MongoUnitOfWork implements IUnitOfWork {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async run<T>(work: (ctx: TxContext) => Promise<T>): Promise<T> {
    const session = await this.connection.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await work({ session });
      });
      return result;
    } finally {
      await session.endSession();
    }
  }
}
