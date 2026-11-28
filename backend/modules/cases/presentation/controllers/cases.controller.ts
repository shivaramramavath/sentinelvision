import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { RequireStepUp } from '../../../auth/presentation/decorators/require-step-up.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import {
  Permissions,
  Roles,
} from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import { CaseDto, PaginatedCasesDto } from '../../application/dto/case.dto.js';
import { ActivateCaseUseCase } from '../../application/use-cases/activate-case.use-case.js';
import { ChangeCaseStatusUseCase } from '../../application/use-cases/change-case-status.use-case.js';
import { CloseCaseUseCase } from '../../application/use-cases/close-case.use-case.js';
import { CreateCaseUseCase } from '../../application/use-cases/create-case.use-case.js';
import { DeleteCaseUseCase } from '../../application/use-cases/delete-case.use-case.js';
import { GetCaseUseCase } from '../../application/use-cases/get-case.use-case.js';
import { ListCasesUseCase } from '../../application/use-cases/list-cases.use-case.js';
import { ReopenCaseUseCase } from '../../application/use-cases/reopen-case.use-case.js';
import { UpdateCaseUseCase } from '../../application/use-cases/update-case.use-case.js';
import {
  ChangeCaseStatusDto,
  CloseCaseDto,
  CreateCaseDto,
  ListCasesQueryDto,
  ReopenCaseDto,
  UpdateCaseDto,
} from '../dto/case.request.dto.js';

function canViewReporter(role: Role): boolean {
  return role === Role.SuperAdmin || role === Role.Investigator;
}

@ApiTags('Cases')
@ApiBearerAuth()
@Controller('cases')
export class CasesController {
  constructor(
    private readonly createCase: CreateCaseUseCase,
    private readonly updateCase: UpdateCaseUseCase,
    private readonly getCase: GetCaseUseCase,
    private readonly listCases: ListCasesUseCase,
    private readonly activateCase: ActivateCaseUseCase,
    private readonly changeCaseStatus: ChangeCaseStatusUseCase,
    private readonly closeCase: CloseCaseUseCase,
    private readonly reopenCase: ReopenCaseUseCase,
    private readonly deleteCase: DeleteCaseUseCase,
  ) {}

  @Get()
  @Roles(Role.SuperAdmin, Role.Investigator, Role.Reviewer, Role.Viewer)
  @Permissions(Permission.CasesRead)
  @ApiOkResponse({ type: PaginatedCasesDto })
  async list(
    @Query() query: ListCasesQueryDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<PaginatedCasesDto> {
    return this.listCases.execute({
      query,
      includeReporter: canViewReporter(user.role),
    });
  }

  @Post()
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CasesWrite)
  @ApiOkResponse({ type: CaseDto })
  async create(
    @Body() dto: CreateCaseDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<CaseDto> {
    return this.createCase.execute({
      actorId: user.sub,
      personName: dto.personName,
      age: dto.age,
      gender: dto.gender,
      heightCm: dto.heightCm,
      clothing: dto.clothing,
      bag: dto.bag,
      distinguishingMarks: dto.distinguishingMarks,
      lastSeen: dto.lastSeen
        ? {
            placeText: dto.lastSeen.placeText,
            lat: dto.lastSeen.lat,
            lng: dto.lastSeen.lng,
            time: new Date(dto.lastSeen.time),
          }
        : undefined,
      reporter: dto.reporter,
      priority: dto.priority,
      autoVerify: dto.autoVerify,
      allowTraining: dto.allowTraining,
    });
  }

  @Get(':id')
  @Roles(Role.SuperAdmin, Role.Investigator, Role.Reviewer, Role.Viewer)
  @Permissions(Permission.CasesRead)
  @ApiOkResponse({ type: CaseDto })
  async get(
    @Param('id') id: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<CaseDto> {
    return this.getCase.execute({
      id,
      actorId: user.sub,
      includeReporter: canViewReporter(user.role),
    });
  }

  @Patch(':id')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CasesWrite)
  @ApiOkResponse({ type: CaseDto })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateCaseDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<CaseDto> {
    return this.updateCase.execute({
      id,
      actorId: user.sub,
      personName: dto.personName,
      age: dto.age,
      gender: dto.gender,
      heightCm: dto.heightCm,
      clothing: dto.clothing,
      bag: dto.bag,
      distinguishingMarks: dto.distinguishingMarks,
      lastSeen: dto.lastSeen
        ? {
            placeText: dto.lastSeen.placeText,
            lat: dto.lastSeen.lat,
            lng: dto.lastSeen.lng,
            time: new Date(dto.lastSeen.time),
          }
        : undefined,
      reporter: dto.reporter,
      priority: dto.priority,
      autoVerify: dto.autoVerify,
      allowTraining: dto.allowTraining,
      legalHold: dto.legalHold,
    });
  }

  @Post(':id/activate')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CasesWrite)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CaseDto })
  async activate(
    @Param('id') id: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<CaseDto> {
    return this.activateCase.execute({ id, actorId: user.sub });
  }

  @Patch(':id/status')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CasesWrite)
  @ApiOkResponse({ type: CaseDto })
  async changeStatus(
    @Param('id') id: string,
    @Body() dto: ChangeCaseStatusDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<CaseDto> {
    return this.changeCaseStatus.execute({
      id,
      actorId: user.sub,
      to: dto.to,
      reason: dto.reason,
    });
  }

  @Post(':id/close')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CasesClose)
  @RequireStepUp()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: CaseDto })
  async close(
    @Param('id') id: string,
    @Body() dto: CloseCaseDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<CaseDto> {
    return this.closeCase.execute({
      id,
      actorId: user.sub,
      reason: dto.reason,
    });
  }

  @Patch(':id/reopen')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CasesWrite)
  @ApiOkResponse({ type: CaseDto })
  async reopen(
    @Param('id') id: string,
    @Body() dto: ReopenCaseDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<CaseDto> {
    return this.reopenCase.execute({
      id,
      actorId: user.sub,
      reason: dto.reason,
    });
  }

  @Delete(':id')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CasesWrite)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<void> {
    await this.deleteCase.execute({ id, actorId: user.sub });
  }
}
