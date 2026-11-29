import { Controller, Get } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Model } from 'mongoose';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import {
  ModelVersionDocument,
  type ModelVersionHydratedDocument,
} from '../../infrastructure/schemas/model-version.schema.js';

@ApiTags('Models')
@Controller('models')
export class ModelsController {
  constructor(
    @InjectModel(ModelVersionDocument.name)
    private readonly modelVersionModel: Model<ModelVersionHydratedDocument>,
  ) {}

  @Get()
  @Permissions(Permission.ModelsRead)
  @ApiOkResponse({ description: 'List registered model versions' })
  async list() {
    const docs = await this.modelVersionModel
      .find()
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    return docs.map((d) => ({
      id: String(d._id),
      name: d.name,
      version: d.version,
      status: d.status,
      metrics: d.metrics ?? {},
    }));
  }
}
