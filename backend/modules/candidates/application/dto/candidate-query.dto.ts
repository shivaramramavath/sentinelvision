import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Band, CandidateStatus } from '../../domain/enums/candidate.enums.js';

export class CandidateQueryDto {
  @IsOptional()
  @IsMongoId()
  caseId?: string;

  @IsOptional()
  @IsEnum(Band)
  band?: Band;

  @IsOptional()
  @IsEnum(CandidateStatus)
  status?: CandidateStatus;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
