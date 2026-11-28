import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ApprovalStatus } from '../../domain/enums/approval-status.enum.js';

export class DeviceDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  ownerId!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: ApprovalStatus })
  approvalStatus!: ApprovalStatus;

  @ApiPropertyOptional()
  cameraId?: string;

  @ApiPropertyOptional()
  ownerName?: string;

  @ApiProperty()
  createdAt!: string;
}
