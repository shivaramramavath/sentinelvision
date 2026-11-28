import { ApiProperty } from '@nestjs/swagger';

export class TopologyEdgeDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  fromCamera!: string;

  @ApiProperty()
  toCamera!: string;

  @ApiProperty()
  minTravelSec!: number;

  @ApiProperty()
  maxTravelSec!: number;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty()
  updatedAt!: string;
}
