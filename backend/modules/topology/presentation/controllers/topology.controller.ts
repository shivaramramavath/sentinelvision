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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import {
  Permissions,
  Roles,
} from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import { TopologyEdgeDto } from '../../application/dto/topology-edge.dto.js';
import { DeleteEdgeUseCase } from '../../application/use-cases/delete-edge.use-case.js';
import { ListEdgesUseCase } from '../../application/use-cases/list-edges.use-case.js';
import { UpdateEdgeUseCase } from '../../application/use-cases/update-edge.use-case.js';
import { UpsertEdgeUseCase } from '../../application/use-cases/upsert-edge.use-case.js';
import { UpdateEdgeDto, UpsertEdgeDto } from '../dto/upsert-edge.dto.js';

@ApiTags('Topology')
@ApiBearerAuth()
@Controller('topology/edges')
export class TopologyController {
  constructor(
    private readonly listEdges: ListEdgesUseCase,
    private readonly upsertEdge: UpsertEdgeUseCase,
    private readonly updateEdge: UpdateEdgeUseCase,
    private readonly deleteEdge: DeleteEdgeUseCase,
  ) {}

  @Get()
  @Roles(Role.SuperAdmin, Role.Investigator, Role.Reviewer, Role.Viewer)
  @Permissions(Permission.CamerasRead)
  @ApiOkResponse({ type: [TopologyEdgeDto] })
  async list(): Promise<TopologyEdgeDto[]> {
    return this.listEdges.execute();
  }

  @Post()
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CamerasManage)
  @ApiOkResponse({ type: TopologyEdgeDto })
  async upsert(
    @Body() dto: UpsertEdgeDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<TopologyEdgeDto> {
    return this.upsertEdge.execute({
      actorId: user.sub,
      fromCamera: dto.fromCamera,
      toCamera: dto.toCamera,
      minTravelSec: dto.minTravelSec,
      maxTravelSec: dto.maxTravelSec,
    });
  }

  @Patch(':id')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CamerasManage)
  @ApiOkResponse({ type: TopologyEdgeDto })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateEdgeDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<TopologyEdgeDto> {
    return this.updateEdge.execute({
      id,
      actorId: user.sub,
      minTravelSec: dto.minTravelSec,
      maxTravelSec: dto.maxTravelSec,
    });
  }

  @Delete(':id')
  @Roles(Role.SuperAdmin, Role.Investigator)
  @Permissions(Permission.CamerasManage)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<void> {
    await this.deleteEdge.execute({ id, actorId: user.sub });
  }
}
