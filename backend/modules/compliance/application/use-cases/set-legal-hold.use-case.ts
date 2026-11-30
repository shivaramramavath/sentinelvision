import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import { Types, type Connection } from 'mongoose';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';

export interface SetLegalHoldInput {
  caseId: string;
  legalHold: boolean;
  actorId: string;
}

@Injectable()
export class SetLegalHoldUseCase extends BaseUseCase<
  SetLegalHoldInput,
  { caseId: string; legalHold: boolean }
> {
  protected readonly useCaseName = 'SetLegalHoldUseCase';

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  protected async run(input: SetLegalHoldInput) {
    const db = this.connection.db;
    if (!db) throw new NotFoundException('Database unavailable');
    const filter = Types.ObjectId.isValid(input.caseId)
      ? { _id: new Types.ObjectId(input.caseId), deletedAt: null }
      : { caseNumber: input.caseId, deletedAt: null };
    const res = await db
      .collection('cases')
      .updateOne(filter, { $set: { legalHold: input.legalHold } });
    if (res.matchedCount === 0) {
      throw new NotFoundException(`Case ${input.caseId} not found`);
    }
    this.events.emit('compliance.legal_hold.changed', input);
    return { caseId: input.caseId, legalHold: input.legalHold };
  }
}
