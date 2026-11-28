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

    let doc: CounterDocument | null = null;
    try {
      doc = await this.counterModel
        .findOneAndUpdate(
          { _id: key },
          { $inc: { seq: 1 } },
          { upsert: true, returnDocument: 'after' },
        )
        .lean<CounterDocument>()
        .exec();
    } catch (err) {
      // Concurrent first-time upsert on a new year key can race on _id; retry once.
      if ((err as { code?: number })?.code === 11000) {
        doc = await this.counterModel
          .findOneAndUpdate(
            { _id: key },
            { $inc: { seq: 1 } },
            { upsert: true, returnDocument: 'after' },
          )
          .lean<CounterDocument>()
          .exec();
      } else {
        throw err;
      }
    }

    const seq = doc?.seq ?? 1;
    return `SV-${year}-${String(seq).padStart(6, '0')}`;
  }
}
