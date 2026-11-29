import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { clampPageLimit } from '../../../../libs/common/pagination/cursor.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { CandidateQueryDto } from '../../application/dto/candidate-query.dto.js';
import type { CandidateDto } from '../../application/mappers/candidate.mapper.js';
import { GetCandidateUseCase } from '../../application/use-cases/get-candidate.use-case.js';
import { ListCandidatesUseCase } from '../../application/use-cases/list-candidates.use-case.js';

@ApiTags('candidates')
@ApiBearerAuth()
@Controller('candidates')
export class CandidatesController {
  constructor(
    private readonly listCandidates: ListCandidatesUseCase,
    private readonly getCandidate: GetCandidateUseCase,
  ) {}

  @Get()
  @Permissions(Permission.CandidatesRead)
  @ApiOkResponse({
    description: 'List candidates with filters and cursor pagination',
  })
  async list(@Query() query: CandidateQueryDto): Promise<CandidateDto[]> {
    return this.listCandidates.execute({
      caseId: query.caseId,
      band: query.band,
      status: query.status,
      cursor: query.cursor,
      limit: clampPageLimit(query.limit),
    });
  }

  @Get(':id')
  @Permissions(Permission.CandidatesRead)
  @ApiOkResponse({
    description: 'Get candidate detail with evidence references',
  })
  async get(@Param('id') id: string): Promise<CandidateDto> {
    return this.getCandidate.execute(id);
  }
}
