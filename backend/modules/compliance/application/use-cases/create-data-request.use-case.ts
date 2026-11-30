import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { DATA_REQUEST_REPOSITORY } from '../../compliance.tokens.js';
import type { IDataRequestRepository } from '../../domain/interfaces/data-request-repository.interface.js';
import {
  DataRequestMapper,
  type DataRequestDto,
} from '../mappers/data-request.mapper.js';

export interface CreateDataRequestInput {
  type: 'access' | 'erasure';
  subjectRef: string;
  notes?: string;
  actorId: string;
}

@Injectable()
export class CreateDataRequestUseCase extends BaseUseCase<
  CreateDataRequestInput,
  DataRequestDto
> {
  protected readonly useCaseName = 'CreateDataRequestUseCase';

  constructor(
    @Inject(DATA_REQUEST_REPOSITORY)
    private readonly repo: IDataRequestRepository,
    private readonly mapper: DataRequestMapper,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  protected async run(input: CreateDataRequestInput): Promise<DataRequestDto> {
    const created = await this.repo.create({
      type: input.type,
      subjectRef: input.subjectRef,
      status: 'open',
      handledBy: input.actorId,
      notes: input.notes,
    });
    const dto = this.mapper.toDto(created);
    this.events.emit('compliance.data_request.created', dto);
    return dto;
  }
}
