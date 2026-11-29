import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ModelVersionStatus } from '../../domain/entities/model-version.entity.js';

export class ModelVersionDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  version!: string;

  @ApiProperty({ enum: ['pending', 'active', 'retired'] })
  status!: ModelVersionStatus;

  @ApiProperty({ type: 'object', additionalProperties: { type: 'number' } })
  metrics!: Record<string, number>;

  @ApiProperty()
  datasetSha256!: string;

  @ApiPropertyOptional()
  embeddingDim?: number;

  @ApiPropertyOptional()
  embeddingVersion?: string;

  @ApiPropertyOptional()
  activatedBy?: string;

  @ApiPropertyOptional()
  activatedAt?: string;

  @ApiPropertyOptional()
  createdAt?: string;
}
