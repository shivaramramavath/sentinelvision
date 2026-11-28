import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  CaseGender,
  CasePriority,
  CaseStatus,
} from '../../domain/enums/case.enums.js';

export class LastSeenInputDto {
  @ApiProperty()
  @IsString()
  @Length(2, 240)
  placeText!: string;

  @ApiProperty()
  @IsLatitude()
  lat!: number;

  @ApiProperty()
  @IsLongitude()
  lng!: number;

  @ApiProperty()
  @IsDateString()
  time!: string;
}

export class ReporterInputDto {
  @ApiProperty()
  @IsString()
  @Length(2, 120)
  name!: string;

  @ApiProperty()
  @IsString()
  @Length(5, 40)
  phone!: string;

  @ApiProperty()
  @IsString()
  @Length(2, 80)
  relation!: string;
}

export class CreateCaseDto {
  @ApiProperty()
  @IsString()
  @Length(2, 120)
  personName!: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  age?: number;

  @ApiPropertyOptional({ enum: CaseGender })
  @IsOptional()
  @IsEnum(CaseGender)
  gender?: CaseGender;

  @ApiPropertyOptional({ minimum: 0, maximum: 300 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(300)
  heightCm?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 500)
  clothing?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 300)
  bag?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 500)
  distinguishingMarks?: string;

  @ApiPropertyOptional({ type: LastSeenInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => LastSeenInputDto)
  lastSeen?: LastSeenInputDto;

  @ApiPropertyOptional({ type: ReporterInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ReporterInputDto)
  reporter?: ReporterInputDto;

  @ApiProperty({ enum: CasePriority, default: CasePriority.Normal })
  @IsEnum(CasePriority)
  priority!: CasePriority;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  autoVerify?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  allowTraining?: boolean;
}

export class UpdateCaseDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(2, 120)
  personName?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  age?: number;

  @ApiPropertyOptional({ enum: CaseGender })
  @IsOptional()
  @IsEnum(CaseGender)
  gender?: CaseGender;

  @ApiPropertyOptional({ minimum: 0, maximum: 300 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(300)
  heightCm?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 500)
  clothing?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 300)
  bag?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 500)
  distinguishingMarks?: string;

  @ApiPropertyOptional({ type: LastSeenInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => LastSeenInputDto)
  lastSeen?: LastSeenInputDto;

  @ApiPropertyOptional({ type: ReporterInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ReporterInputDto)
  reporter?: ReporterInputDto;

  @ApiPropertyOptional({ enum: CasePriority })
  @IsOptional()
  @IsEnum(CasePriority)
  priority?: CasePriority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  autoVerify?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allowTraining?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  legalHold?: boolean;
}

export class ListCasesQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ enum: CaseStatus })
  @IsOptional()
  @IsEnum(CaseStatus)
  status?: CaseStatus;

  @ApiPropertyOptional({ enum: CasePriority })
  @IsOptional()
  @IsEnum(CasePriority)
  priority?: CasePriority;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ChangeCaseStatusDto {
  @ApiProperty({ enum: CaseStatus })
  @IsEnum(CaseStatus)
  to!: CaseStatus;

  @ApiProperty()
  @IsString()
  @Length(3, 500)
  reason!: string;
}

export class CloseCaseDto {
  @ApiProperty()
  @IsString()
  @Length(3, 500)
  reason!: string;
}

export class ReopenCaseDto {
  @ApiProperty()
  @IsString()
  @Length(3, 500)
  reason!: string;
}
