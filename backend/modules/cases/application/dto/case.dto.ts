import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CaseGender,
  CasePriority,
  CaseStatus,
} from '../../domain/enums/case.enums.js';

export class CaseLastSeenDto {
  @ApiProperty()
  placeText!: string;

  @ApiProperty()
  lat!: number;

  @ApiProperty()
  lng!: number;

  @ApiProperty()
  time!: string;
}

export class CaseReporterDto {
  @ApiProperty()
  name!: string;

  @ApiProperty()
  phone!: string;

  @ApiProperty()
  relation!: string;
}

export class CaseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  caseNumber!: string;

  @ApiProperty()
  personName!: string;

  @ApiPropertyOptional()
  age?: number;

  @ApiPropertyOptional({ enum: CaseGender })
  gender?: CaseGender;

  @ApiPropertyOptional()
  heightCm?: number;

  @ApiPropertyOptional()
  clothing?: string;

  @ApiPropertyOptional()
  bag?: string;

  @ApiPropertyOptional()
  distinguishingMarks?: string;

  @ApiPropertyOptional({ type: CaseLastSeenDto })
  lastSeen?: CaseLastSeenDto;

  @ApiPropertyOptional({ type: CaseReporterDto })
  reporter?: CaseReporterDto;

  @ApiProperty({ enum: CaseStatus })
  status!: CaseStatus;

  @ApiProperty({ enum: CasePriority })
  priority!: CasePriority;

  @ApiProperty()
  createdBy!: string;

  @ApiPropertyOptional()
  activatedAt?: string;

  @ApiPropertyOptional()
  closedBy?: string;

  @ApiPropertyOptional()
  closedAt?: string;

  @ApiPropertyOptional()
  closeReason?: string;

  @ApiProperty()
  autoVerify!: boolean;

  @ApiProperty()
  allowTraining!: boolean;

  @ApiProperty()
  legalHold!: boolean;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}

export class PaginatedCasesDto {
  @ApiProperty({ type: [CaseDto] })
  items!: CaseDto[];

  @ApiPropertyOptional({ nullable: true })
  nextCursor!: string | null;
}
