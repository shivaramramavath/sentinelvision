import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  TOPOLOGY_EVENTS,
  TopologyEdgeUpserted,
} from '../../domain/events/topology.events.js';
import type { ITopologyEdgeRepository } from '../../domain/interfaces/topology-edge-repository.interface.js';
import { TOPOLOGY_EDGE_REPOSITORY } from '../../topology.tokens.js';
import type { TopologyEdgeDto } from '../dto/topology-edge.dto.js';
import { TopologyEdgeMapper } from '../mappers/topology-edge.mapper.js';

export interface UpdateEdgeCommand {
  id: string;
  actorId: string;
  minTravelSec?: number;
  maxTravelSec?: number;
}

@Injectable()
export class UpdateEdgeUseCase extends BaseUseCase<
  UpdateEdgeCommand,
  TopologyEdgeDto
> {
  protected readonly useCaseName = UpdateEdgeUseCase.name;

  constructor(
    @Inject(TOPOLOGY_EDGE_REPOSITORY)
    private readonly repo: ITopologyEdgeRepository,
    private readonly mapper: TopologyEdgeMapper,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  protected async run(command: UpdateEdgeCommand): Promise<TopologyEdgeDto> {
    const existing = await this.repo.findById(command.id);
    if (!existing || existing.deletedAt) {
      throw new AppException(
        'TOPOLOGY_EDGE_NOT_FOUND',
        'Topology edge not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    const minTravelSec = command.minTravelSec ?? existing.minTravelSec;
    const maxTravelSec = command.maxTravelSec ?? existing.maxTravelSec;

    if (minTravelSec > maxTravelSec) {
      throw new AppException(
        'VALIDATION_FAILED',
        'minTravelSec must be less than or equal to maxTravelSec.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const updated = await this.repo.update(command.id, {
      minTravelSec,
      maxTravelSec,
    });

    const target = updated ?? existing;

    this.events.emit(
      TOPOLOGY_EVENTS.EdgeUpserted,
      new TopologyEdgeUpserted(
        target.id,
        command.actorId,
        target.fromCamera,
        target.toCamera,
        target.minTravelSec,
        target.maxTravelSec,
      ),
    );

    return this.mapper.toDto(target);
  }
}
