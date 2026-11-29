import { ApiProperty } from '@nestjs/swagger';

export interface CameraContextEntry {
  lat: number;
  lng: number;
  offsetMs: number;
}

export interface TopologyContextEdge {
  from: string;
  to: string;
  minSec: number;
  maxSec: number;
}

export class ContextSnapshotDto {
  @ApiProperty({ type: 'object', additionalProperties: true })
  cameras!: Record<string, CameraContextEntry>;

  @ApiProperty({ type: 'array', items: { type: 'object' } })
  topology!: TopologyContextEdge[];
}
