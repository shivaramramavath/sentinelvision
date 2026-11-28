import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import {
  Counter,
  type CounterDocument,
} from '../../infrastructure/schemas/counter.schema.js';

@Injectable()
export class CaseNumberService {
  constructor(
    @InjectModel(Counter.name)
    private readonly counterModel: Model<CounterDocument>,
  ) {}

  async nextCaseNumber(date: Date = new Date()): Promise<string> {
    const year = date.getUTCFullYear();
    const key = `case:${year}`;
    const doc = await this.counterModel
      .findOneAndUpdate(
        { _id: key },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: 'after' },
      )
      .lean<CounterDocument>()
      .exec();

    const seq = doc?.seq ?? 1;
    return `SV-${year}-${String(seq).padStart(6, '0')}`;
  }
}
