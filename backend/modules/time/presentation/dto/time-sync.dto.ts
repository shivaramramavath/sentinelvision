import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional } from 'class-validator';

export class TimeSyncRequestDto {
  @ApiPropertyOptional({ description: 'Client send timestamp in ms' })
  @IsOptional()
  @IsNumber()
  t0?: number;
}

export class TimeSyncResponseDto {
  @ApiProperty({ description: 'Server receive timestamp in ms' })
  t1!: number;

  @ApiProperty({ description: 'Server send timestamp in ms' })
  t2!: number;
}
