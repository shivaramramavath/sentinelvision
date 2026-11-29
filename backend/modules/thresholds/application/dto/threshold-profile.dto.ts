import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type {
  Bands,
  ThresholdScope,
  VerifyThresholds,
} from '../../domain/entities/threshold-profile.entity.js';

export class ThresholdProfileDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: ['default', 'site', 'camera_group'] })
  scope!: ThresholdScope;

  @ApiPropertyOptional()
  scopeRef?: string;

  @ApiProperty({
    type: 'object',
    properties: {
      low: { type: 'number' },
      medium: { type: 'number' },
      high: { type: 'number' },
    },
  })
  bands!: Bands;

  @ApiProperty({
    type: 'object',
    properties: {
      low: { type: 'number' },
      medium: { type: 'number' },
      high: { type: 'number' },
    },
  })
  reidOnlyBands!: Bands;

  @ApiProperty({
    type: 'object',
    properties: {
      auto: { type: 'number' },
      faceOnlyStrict: { type: 'number' },
      margin: { type: 'number' },
    },
  })
  verify!: VerifyThresholds;

  @ApiProperty()
  active!: boolean;
}
