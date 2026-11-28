import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { CameraStatus, CameraType } from '../../domain/enums/camera.enums.js';

export class CreateCameraDto {
  @ApiProperty({ enum: CameraType })
  @IsEnum(CameraType)
  type!: CameraType;

  @ApiProperty({ example: 'Main Gate Cam 01' })
  @IsString()
  @Length(2, 80)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 17.385 })
  @Type(() => Number)
  @IsLatitude()
  lat!: number;

  @ApiProperty({ example: 78.4867 })
  @Type(() => Number)
  @IsLongitude()
  lng!: number;

  @ApiProperty({ minimum: 0, maximum: 359, example: 90 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(359)
  heading!: number;

  @ApiProperty({ minimum: 10, maximum: 360, example: 90 })
  @Type(() => Number)
  @IsInt()
  @Min(10)
  @Max(360)
  fovDeg!: number;

  @ApiProperty({ minimum: 5, maximum: 300, example: 40 })
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(300)
  rangeM!: number;

  @ApiPropertyOptional({ example: 'rtsp://user:pass@10.0.0.10:554/stream1' })
  @IsOptional()
  @IsString()
  rtspUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deviceId?: string;
}

export class UpdateCameraDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(2, 80)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  lat?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  lng?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 359 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(359)
  heading?: number;

  @ApiPropertyOptional({ minimum: 10, maximum: 360 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(10)
  @Max(360)
  fovDeg?: number;

  @ApiPropertyOptional({ minimum: 5, maximum: 300 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(300)
  rangeM?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rtspUrl?: string;

  @ApiPropertyOptional({ enum: CameraStatus })
  @IsOptional()
  @IsEnum(CameraStatus)
  status?: CameraStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  clockOffsetMs?: number;
}

export class ListCamerasQueryDto {
  @ApiPropertyOptional({ enum: CameraType })
  @IsOptional()
  @IsEnum(CameraType)
  type?: CameraType;

  @ApiPropertyOptional({ enum: CameraStatus })
  @IsOptional()
  @IsEnum(CameraStatus)
  status?: CameraStatus;

  @ApiPropertyOptional({
    description: 'Bounding box: minLng,minLat,maxLng,maxLat',
    example: '78.40,17.30,78.55,17.45',
  })
  @IsOptional()
  @IsString()
  bbox?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
