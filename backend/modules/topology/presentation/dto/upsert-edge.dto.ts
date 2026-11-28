import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class UpsertEdgeDto {
  @ApiProperty()
  @IsString()
  fromCamera!: string;

  @ApiProperty()
  @IsString()
  toCamera!: string;

  @ApiProperty({ minimum: 0 })
  @IsNumber()
  @Min(0)
  minTravelSec!: number;

  @ApiProperty({ minimum: 0 })
  @IsNumber()
  @Min(0)
  maxTravelSec!: number;
}

export class UpdateEdgeDto {
  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minTravelSec?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxTravelSec?: number;
}
