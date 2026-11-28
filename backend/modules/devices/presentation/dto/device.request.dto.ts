import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { ApprovalStatus } from '../../domain/enums/approval-status.enum.js';

export class RegisterDeviceDto {
  @ApiProperty({ example: 'Pixel 8 Field Unit' })
  @IsString()
  @Length(2, 60)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fingerprint?: string;
}

export class ListDevicesQueryDto {
  @ApiPropertyOptional({ enum: ApprovalStatus })
  @IsOptional()
  @IsEnum(ApprovalStatus)
  status?: ApprovalStatus;
}
