import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class SetAllowTrainingDto {
  @IsBoolean()
  allowTraining!: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  consentRef?: string;
}

export class BuildDatasetDto {
  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  minPairs?: number;

  @ApiPropertyOptional({ default: 90 })
  @IsOptional()
  @IsInt()
  @Min(1)
  retentionDays?: number;
}
