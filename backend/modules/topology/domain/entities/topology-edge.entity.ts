import {
  BaseEntity,
  type BaseEntityProps,
} from '../../../../libs/core/domain/entities/base.entity.js';

export interface TopologyEdgeProps extends BaseEntityProps {
  fromCamera: string;
  toCamera: string;
  minTravelSec: number;
  maxTravelSec: number;
}

export class TopologyEdgeEntity extends BaseEntity {
  readonly fromCamera: string;
  readonly toCamera: string;
  readonly minTravelSec: number;
  readonly maxTravelSec: number;

  private constructor(props: TopologyEdgeProps) {
    super(props);
    this.fromCamera = props.fromCamera;
    this.toCamera = props.toCamera;
    this.minTravelSec = props.minTravelSec;
    this.maxTravelSec = props.maxTravelSec;
  }

  static create(props: TopologyEdgeProps): TopologyEdgeEntity {
    return new TopologyEdgeEntity(props);
  }
}
