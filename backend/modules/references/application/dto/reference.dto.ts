import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  EnrollmentStatus,
  ReferenceSource,
  type PhotoCheckVerdict,
  type ReferenceModality,
} from '../../domain/enums/reference.enums.js';

export class ReferenceDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  caseId!: string;

  @ApiProperty()
  thumbUrl!: string;

  @ApiProperty()
  url!: string;

  @ApiProperty()
  urlExpiresAt!: string;

  @ApiProperty()
  sha256!: string;

  @ApiProperty()
  width!: number;

  @ApiProperty()
  height!: number;

  @ApiProperty()
  bytes!: number;

  @ApiProperty({ enum: ReferenceSource })
  source!: ReferenceSource;

  @ApiProperty({ enum: EnrollmentStatus })
  enrollmentStatus!: EnrollmentStatus;

  @ApiPropertyOptional({ type: [String] })
  modalities?: ReferenceModality[];

  @ApiPropertyOptional()
  poseBin?: string;

  @ApiPropertyOptional()
  rejectReason?: string;

  @ApiProperty()
  createdAt!: string;
}

export class PhotoCheckResultDto {
  @ApiProperty({ enum: ['good', 'limited', 'unusable'] })
  verdict!: PhotoCheckVerdict;

  @ApiProperty({ type: [String] })
  modalities!: ReferenceModality[];

  @ApiProperty({ type: [String] })
  reasons!: string[];
}
