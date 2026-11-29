import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  ModelVersionDocument,
  ModelVersionSchema,
} from './infrastructure/schemas/model-version.schema.js';
import { ModelsController } from './presentation/controllers/models.controller.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ModelVersionDocument.name, schema: ModelVersionSchema },
    ]),
  ],
  controllers: [ModelsController],
  exports: [MongooseModule],
})
export class ModelsModule {}
