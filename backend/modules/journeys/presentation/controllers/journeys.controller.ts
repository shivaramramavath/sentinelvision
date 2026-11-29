import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import type { JourneyDto } from '../../application/mappers/journey.mapper.js';
import { GetJourneyUseCase } from '../../application/use-cases/get-journey.use-case.js';

@ApiTags('journeys')
@ApiBearerAuth()
@Controller('cases')
export class JourneysController {
  constructor(private readonly getJourney: GetJourneyUseCase) {}

  @Get(':id/journey')
  @Permissions(Permission.SightingsRead)
  @ApiOkResponse({ description: 'Get reconstructed k-best journey for a case' })
  async get(@Param('id') caseId: string): Promise<JourneyDto> {
    return this.getJourney.execute(caseId);
  }
}
