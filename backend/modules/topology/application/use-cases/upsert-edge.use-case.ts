import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import {
  TOPOLOGY_EVENTS,
  TopologyEdgeUpserted,
} from '../../domain/events/topology.events.js';
import type { ITopologyEdgeRepository } from '../../domain/interfaces/topology-edge-repository.interface.js';
import { TOPOLOGY_EDGE_REPOSITORY } from '../../topology.tokens.js';
import type { TopologyEdgeDto } from '../dto/topology-edge.dto.js';
import { TopologyEdgeMapper } from '../mappers/topology-edge.mapper.js';

export interface UpsertEdgeCommand {
  actorId: string;
  fromCamera: string;
  toCamera: string;
  minTravelSec: number;
  maxTravelSec: number;
}

@Injectable()
export class UpsertEdgeUseCase extends BaseUseCase<
  UpsertEdgeCommand,
  TopologyEdgeDto
> {
  protected readonly useCaseName = UpsertEdgeUseCase.name;

  constructor(
    @Inject(TOPOLOGY_EDGE_REPOSITORY)
    private readonly repo: ITopologyEdgeRepository,
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    private readonly mapper: TopologyEdgeMapper,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  protected async run(command: UpsertEdgeCommand): Promise<TopologyEdgeDto> {
    if (command.fromCamera === command.toCamera) {
      throw new AppException(
        'VALIDATION_FAILED',
        'Cannot create a topology edge from a camera to itself.',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (command.minTravelSec > command.maxTravelSec) {
      throw new AppException(
        'VALIDATION_FAILED',
        'minTravelSec must be less than or equal to maxTravelSec.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const [fromCam, toCam] = await Promise.all([
      this.cameraRepo.findById(command.fromCamera),
      this.cameraRepo.findById(command.toCamera),
    ]);

    if (!fromCam || fromCam.deletedAt || !toCam || toCam.deletedAt) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Both source and destination cameras must exist.',
        HttpStatus.NOT_FOUND,
      );
    }

    const saved = await this.repo.upsertByPair(
      command.fromCamera,
      command.toCamera,
      command.minTravelSec,
      command.maxTravelSec,
    );

    this.events.emit(
      TOPOLOGY_EVENTS.EdgeUpserted,
      new TopologyEdgeUpserted(
        saved.id,
        command.actorId,
        saved.fromCamera,
        saved.toCamera,
        saved.minTravelSec,
        saved.maxTravelSec,
      ),
    );

    return this.mapper.toDto(saved);
  }
}
