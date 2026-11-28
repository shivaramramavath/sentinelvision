import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import {
  CASE_REPOSITORY,
  REFERENCE_READINESS_CHECKER,
} from '../../cases.tokens.js';
import { CaseStateMachine } from '../../domain/aggregates/case.aggregate.js';
import type {
  CaseEntity,
  CaseLastSeen,
  CaseReporter,
} from '../../domain/entities/case.entity.js';
import {
  CaseGender,
  CasePriority,
  CaseStatus,
} from '../../domain/enums/case.enums.js';
import {
  CASE_EVENTS,
  CaseActivated,
  CaseClosed,
  CaseCreated,
  CaseDeleted,
  CaseReporterViewed,
  CaseStatusChanged,
  CaseUpdated,
} from '../../domain/events/case.events.js';
import type {
  ICaseRepository,
  IReferenceReadinessChecker,
  ListCasesQuery,
} from '../../domain/interfaces/case-repository.interface.js';
import { CasesListCacheService } from '../../infrastructure/cache/cases-list-cache.service.js';
import { CasesObjectCacheService } from '../../infrastructure/cache/cases-object-cache.service.js';
import type { CaseDto, PaginatedCasesDto } from '../dto/case.dto.js';
import { CaseMapper } from '../mappers/case.mapper.js';
import { CaseNumberService } from './case-number.service.js';

export interface CreateCaseInput {
  actorId: string;
  personName: string;
  age?: number;
  gender?: CaseGender;
  heightCm?: number;
  clothing?: string;
  bag?: string;
  distinguishingMarks?: string;
  lastSeen?: CaseLastSeen;
  reporter?: CaseReporter;
  priority: CasePriority;
  autoVerify?: boolean;
  allowTraining?: boolean;
}

export interface UpdateCaseInput {
  id: string;
  actorId: string;
  personName?: string;
  age?: number;
  gender?: CaseGender;
  heightCm?: number;
  clothing?: string;
  bag?: string;
  distinguishingMarks?: string;
  lastSeen?: CaseLastSeen;
  reporter?: CaseReporter;
  priority?: CasePriority;
  autoVerify?: boolean;
  allowTraining?: boolean;
  legalHold?: boolean;
}

@Injectable()
export class CasesService {
  constructor(
    @Inject(CASE_REPOSITORY) private readonly repo: ICaseRepository,
    @Inject(REFERENCE_READINESS_CHECKER)
    private readonly readinessChecker: IReferenceReadinessChecker,
    private readonly stateMachine: CaseStateMachine,
    private readonly caseNumberService: CaseNumberService,
    private readonly mapper: CaseMapper,
    private readonly objectCache: CasesObjectCacheService,
    private readonly listCache: CasesListCacheService,
    private readonly events: EventEmitter2,
  ) {}

  async create(input: CreateCaseInput): Promise<CaseDto> {
    const caseNumber = await this.caseNumberService.nextCaseNumber();
    const created = await this.repo.create({
      caseNumber,
      personName: input.personName.trim(),
      age: input.age,
      gender: input.gender,
      heightCm: input.heightCm,
      clothing: input.clothing,
      bag: input.bag,
      distinguishingMarks: input.distinguishingMarks,
      lastSeen: input.lastSeen,
      reporter: input.reporter,
      status: CaseStatus.Draft,
      priority: input.priority ?? CasePriority.Normal,
      createdBy: input.actorId,
      autoVerify: input.autoVerify ?? true,
      allowTraining: input.allowTraining ?? false,
      legalHold: false,
    });

    this.events.emit(
      CASE_EVENTS.Created,
      new CaseCreated(
        created.id,
        created.caseNumber,
        input.actorId,
        created.priority,
      ),
    );

    return this.mapper.toDto(created, true);
  }

  async getById(
    id: string,
    actorId: string,
    includeReporter: boolean,
  ): Promise<CaseDto> {
    const entity = await this.objectCache.getOrLoad(id, () =>
      this.requireActiveCase(id),
    );
    if (!entity || entity.deletedAt) {
      throw new AppException(
        'CASE_NOT_FOUND',
        'Case not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    if (includeReporter && entity.reporter) {
      this.events.emit(
        CASE_EVENTS.ReporterViewed,
        new CaseReporterViewed(entity.id, actorId),
      );
    }

    return this.mapper.toDto(entity, includeReporter);
  }

  async list(
    query: ListCasesQuery,
    includeReporter: boolean,
  ): Promise<PaginatedCasesDto> {
    const cacheKey = { ...query, includeReporter };
    return this.listCache.getOrLoad(cacheKey, async () => {
      const res = await this.repo.listWithCursor(query);
      return {
        items: res.items.map((c) => this.mapper.toDto(c, includeReporter)),
        nextCursor: res.nextCursor,
      };
    });
  }

  async update(input: UpdateCaseInput): Promise<CaseDto> {
    const existing = await this.requireActiveCase(input.id);

    const patch: Record<string, unknown> = {};
    if (input.personName !== undefined)
      patch.personName = input.personName.trim();
    if (input.age !== undefined) patch.age = input.age;
    if (input.gender !== undefined) patch.gender = input.gender;
    if (input.heightCm !== undefined) patch.heightCm = input.heightCm;
    if (input.clothing !== undefined) patch.clothing = input.clothing;
    if (input.bag !== undefined) patch.bag = input.bag;
    if (input.distinguishingMarks !== undefined)
      patch.distinguishingMarks = input.distinguishingMarks;
    if (input.lastSeen !== undefined) patch.lastSeen = input.lastSeen;
    if (input.reporter !== undefined) patch.reporter = input.reporter;
    if (input.priority !== undefined) patch.priority = input.priority;
    if (input.autoVerify !== undefined) patch.autoVerify = input.autoVerify;
    if (input.allowTraining !== undefined)
      patch.allowTraining = input.allowTraining;
    if (input.legalHold !== undefined) patch.legalHold = input.legalHold;

    const updated =
      (await this.repo.update(existing.id, patch as Partial<CaseEntity>)) ??
      existing;

    this.events.emit(
      CASE_EVENTS.Updated,
      new CaseUpdated(updated.id, input.actorId),
    );

    return this.mapper.toDto(updated, true);
  }

  async activate(id: string, actorId: string): Promise<CaseDto> {
    const existing = await this.requireActiveCase(id);
    this.stateMachine.assertTransition(existing.status, CaseStatus.Active);

    const hasRef = await this.readinessChecker.hasAcceptedReference(
      existing.id,
    );
    if (!hasRef) {
      throw new AppException(
        'CASE_NO_ACCEPTED_REFERENCE',
        'At least one accepted/enrolled reference photo is required to activate a case.',
        HttpStatus.BAD_REQUEST,
      );
    }

    const updated =
      (await this.repo.update(existing.id, {
        status: CaseStatus.Active,
        activatedAt: existing.activatedAt ?? new Date(),
      })) ?? existing;

    this.events.emit(
      CASE_EVENTS.Activated,
      new CaseActivated(updated.id, actorId),
    );
    this.events.emit(
      CASE_EVENTS.StatusChanged,
      new CaseStatusChanged(
        updated.id,
        actorId,
        existing.status,
        CaseStatus.Active,
        'Case activated',
      ),
    );

    return this.mapper.toDto(updated, true);
  }

  async changeStatus(
    id: string,
    actorId: string,
    to: CaseStatus,
    reason: string,
  ): Promise<CaseDto> {
    const existing = await this.requireActiveCase(id);
    this.stateMachine.assertTransition(existing.status, to);

    if (existing.status === CaseStatus.Draft && to === CaseStatus.Active) {
      return this.activate(id, actorId);
    }

    if (to === CaseStatus.Closed) {
      return this.close(id, actorId, reason);
    }

    const updated =
      (await this.repo.update(existing.id, { status: to })) ?? existing;

    this.events.emit(
      CASE_EVENTS.StatusChanged,
      new CaseStatusChanged(updated.id, actorId, existing.status, to, reason),
    );

    return this.mapper.toDto(updated, true);
  }

  async close(id: string, actorId: string, reason: string): Promise<CaseDto> {
    const existing = await this.requireActiveCase(id);
    this.stateMachine.assertTransition(existing.status, CaseStatus.Closed);

    const updated =
      (await this.repo.update(existing.id, {
        status: CaseStatus.Closed,
        closedBy: actorId,
        closedAt: new Date(),
        closeReason: reason,
      })) ?? existing;

    this.events.emit(
      CASE_EVENTS.Closed,
      new CaseClosed(updated.id, actorId, reason),
    );
    this.events.emit(
      CASE_EVENTS.StatusChanged,
      new CaseStatusChanged(
        updated.id,
        actorId,
        existing.status,
        CaseStatus.Closed,
        reason,
      ),
    );

    return this.mapper.toDto(updated, true);
  }

  async reopen(id: string, actorId: string, reason: string): Promise<CaseDto> {
    const existing = await this.requireActiveCase(id);
    this.stateMachine.assertTransition(existing.status, CaseStatus.Active);

    const updated =
      (await this.repo.update(existing.id, {
        status: CaseStatus.Active,
      })) ?? existing;

    this.events.emit(
      CASE_EVENTS.Activated,
      new CaseActivated(updated.id, actorId),
    );
    this.events.emit(
      CASE_EVENTS.StatusChanged,
      new CaseStatusChanged(
        updated.id,
        actorId,
        existing.status,
        CaseStatus.Active,
        reason,
      ),
    );

    return this.mapper.toDto(updated, true);
  }

  async softDelete(id: string, actorId: string): Promise<void> {
    const existing = await this.requireActiveCase(id);
    await this.repo.softDelete(existing.id);

    this.events.emit(
      CASE_EVENTS.Deleted,
      new CaseDeleted(existing.id, actorId),
    );
  }

  private async requireActiveCase(id: string): Promise<CaseEntity> {
    const existing = await this.repo.findById(id);
    if (!existing || existing.deletedAt) {
      throw new AppException(
        'CASE_NOT_FOUND',
        'Case not found.',
        HttpStatus.NOT_FOUND,
      );
    }
    return existing;
  }
}
