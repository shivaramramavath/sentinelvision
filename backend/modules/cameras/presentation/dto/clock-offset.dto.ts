import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString, Min, MinLength } from 'class-validator';

export class ClockOffsetDto {
  @ApiProperty({ description: 'Measured offset in ms (server = cam + theta)' })
  @IsNumber()
  theta!: number;

  @ApiProperty({ minimum: 0, description: 'Round-trip time in ms' })
  @IsNumber()
  @Min(0)
  rtt!: number;
}

export class ManualClockOffsetDto {
  @ApiProperty({ description: 'Manual clock offset in ms' })
  @IsNumber()
  offsetMs!: number;

  @ApiProperty({ minLength: 3, description: 'Reason for manual override' })
  @IsString()
  @MinLength(3)
  reason!: string;
}
