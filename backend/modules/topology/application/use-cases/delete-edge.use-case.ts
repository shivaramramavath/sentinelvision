import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  TOPOLOGY_EVENTS,
  TopologyEdgeDeleted,
} from '../../domain/events/topology.events.js';
import type { ITopologyEdgeRepository } from '../../domain/interfaces/topology-edge-repository.interface.js';
import { TOPOLOGY_EDGE_REPOSITORY } from '../../topology.tokens.js';

export interface DeleteEdgeCommand {
  id: string;
  actorId: string;
}

@Injectable()
export class DeleteEdgeUseCase extends BaseUseCase<DeleteEdgeCommand, void> {
  protected readonly useCaseName = DeleteEdgeUseCase.name;

  constructor(
    @Inject(TOPOLOGY_EDGE_REPOSITORY)
    private readonly repo: ITopologyEdgeRepository,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  protected async run(command: DeleteEdgeCommand): Promise<void> {
    const existing = await this.repo.findById(command.id);
    if (!existing || existing.deletedAt) {
      throw new AppException(
        'TOPOLOGY_EDGE_NOT_FOUND',
        'Topology edge not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    await this.repo.softDelete(command.id);

    this.events.emit(
      TOPOLOGY_EVENTS.EdgeDeleted,
      new TopologyEdgeDeleted(command.id, command.actorId),
    );
  }
}
