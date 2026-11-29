import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CameraStatus, CameraType } from '../../domain/enums/camera.enums.js';

export class CameraStreamPathsDto {
  @ApiProperty()
  ingest!: string;

  @ApiProperty()
  preview!: string;

  @ApiProperty()
  ai!: string;
}

export class CameraDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: CameraType })
  type!: CameraType;

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiProperty()
  lat!: number;

  @ApiProperty()
  lng!: number;

  @ApiProperty()
  heading!: number;

  @ApiProperty()
  fovDeg!: number;

  @ApiProperty()
  rangeM!: number;

  @ApiProperty({ enum: CameraStatus })
  status!: CameraStatus;

  @ApiPropertyOptional({ type: CameraStreamPathsDto })
  streamPaths?: CameraStreamPathsDto;

  @ApiProperty()
  clockOffsetMs!: number;

  @ApiPropertyOptional({ format: 'date-time' })
  clockSyncedAt?: string;

  @ApiPropertyOptional({ enum: ['auto', 'manual'] })
  clockOffsetSource?: 'auto' | 'manual';

  @ApiPropertyOptional()
  deviceId?: string;

  @ApiPropertyOptional()
  lastHeartbeatAt?: string;

  @ApiPropertyOptional()
  createdAt?: string;

  @ApiPropertyOptional()
  updatedAt?: string;
}

export class CameraMapItemDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: CameraType })
  type!: CameraType;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  lat!: number;

  @ApiProperty()
  lng!: number;

  @ApiProperty()
  heading!: number;

  @ApiProperty()
  fovDeg!: number;

  @ApiProperty()
  rangeM!: number;

  @ApiProperty({ enum: CameraStatus })
  status!: CameraStatus;

  @ApiPropertyOptional({
    enum: ['valid', 'expiring', 'expired', 'revoked', 'missing'],
  })
  consent?: 'valid' | 'expiring' | 'expired' | 'revoked' | 'missing';
}

export class PaginatedCamerasDto {
  @ApiProperty({ type: [CameraDto] })
  items!: CameraDto[];

  @ApiPropertyOptional()
  nextCursor!: string | null;
}

export class RevealRtspResponseDto {
  @ApiProperty()
  cameraId!: string;

  @ApiProperty()
  rtspUrl!: string;
}
