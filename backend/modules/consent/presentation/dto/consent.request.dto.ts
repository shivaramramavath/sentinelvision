import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class CreateConsentDto {
  @ApiProperty()
  @IsString()
  @Length(2, 120)
  authorisationRef!: string;

  @ApiProperty()
  @IsString()
  @Length(2, 120)
  owner!: string;

  @ApiProperty()
  @IsString()
  @Length(2, 240)
  legalBasis!: string;

  @ApiProperty()
  @IsDateString()
  validFrom!: string;

  @ApiProperty()
  @IsDateString()
  validTo!: string;

  @ApiProperty()
  @IsBoolean()
  signageConfirmed!: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 500)
  notes?: string;
}

export class RevokeConsentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(3, 500)
  reason?: string;
}
