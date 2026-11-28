import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

export type MediaMtxAction =
  'publish' | 'read' | 'playback' | 'api' | 'metrics';

export class MediaMtxAuthRequestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  user?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  password?: string;

  @ApiProperty()
  @IsString()
  ip!: string;

  @ApiProperty({ enum: ['publish', 'read', 'playback', 'api', 'metrics'] })
  @IsIn(['publish', 'read', 'playback', 'api', 'metrics'])
  action!: MediaMtxAction;

  @ApiProperty()
  @IsString()
  path!: string;

  @ApiProperty()
  @IsString()
  protocol!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  query?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;
}
