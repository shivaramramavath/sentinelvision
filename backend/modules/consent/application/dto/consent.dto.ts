import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ConsentState } from '../../domain/enums/consent.enums.js';

export class ConsentRecordDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  cameraId!: string;

  @ApiProperty()
  authorisationRef!: string;

  @ApiProperty()
  owner!: string;

  @ApiProperty()
  purpose!: string;

  @ApiProperty()
  legalBasis!: string;

  @ApiProperty()
  validFrom!: string;

  @ApiProperty()
  validTo!: string;

  @ApiProperty()
  signageConfirmed!: boolean;

  @ApiPropertyOptional()
  notes?: string;

  @ApiPropertyOptional()
  revokedAt?: string;

  @ApiPropertyOptional()
  revokedBy?: string;

  @ApiProperty({ enum: ['valid', 'expiring', 'expired', 'revoked', 'missing'] })
  state!: ConsentState;

  @ApiProperty()
  aiEligible!: boolean;

  @ApiPropertyOptional()
  daysRemaining?: number;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class CameraConsentStatusDto {
  @ApiProperty()
  cameraId!: string;

  @ApiProperty({ enum: ['valid', 'expiring', 'expired', 'revoked', 'missing'] })
  state!: ConsentState;

  @ApiProperty()
  aiEligible!: boolean;

  @ApiPropertyOptional()
  daysRemaining?: number;

  @ApiPropertyOptional({ type: ConsentRecordDto, nullable: true })
  record!: ConsentRecordDto | null;
}
