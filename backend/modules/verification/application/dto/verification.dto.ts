import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class VerificationThresholdsDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  auto?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  faceOnlyStrict?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  margin?: number;
}

export class UpdateVerificationSettingsDto {
  @IsOptional()
  @IsBoolean()
  globalEnabled?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  spotCheckRate?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => VerificationThresholdsDto)
  thresholds?: VerificationThresholdsDto;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(72)
  segmentGapHours?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  dwellMergeMinutes?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  @Max(1)
  overrideRateLimit?: number;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(500)
  overrideWindow?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  reminderMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(240)
  escalationMinutes?: number;
}

export class ToggleAutoVerifyDto {
  @IsBoolean()
  enabled!: boolean;
}
