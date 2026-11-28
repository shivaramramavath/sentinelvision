import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type TopologyEdgeDocument = HydratedDocument<TopologyEdge>;

@Schema({ collection: 'topology_edges', timestamps: true })
export class TopologyEdge {
  @Prop({ type: String, required: true })
  fromCamera!: string;

  @Prop({ type: String, required: true })
  toCamera!: string;

  @Prop({ type: Number, required: true, min: 0 })
  minTravelSec!: number;

  @Prop({ type: Number, required: true, min: 0 })
  maxTravelSec!: number;

  @Prop({ type: Date, default: null })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const TopologyEdgeSchema = SchemaFactory.createForClass(TopologyEdge);

TopologyEdgeSchema.index({ fromCamera: 1, toCamera: 1 }, { unique: true });
TopologyEdgeSchema.index({ deletedAt: 1 });
