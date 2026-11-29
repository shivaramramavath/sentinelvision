import {
  Body,
  Controller,
  Get,
  Inject,
  Optional,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import type { CandidateEntity } from '../../../candidates/domain/entities/candidate.entity.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import { Permissions } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import {
  type SightingDto,
  SightingMapper,
} from '../../../sightings/application/mappers/sighting.mapper.js';
import type { SightingEntity } from '../../../sightings/domain/entities/sighting.entity.js';
import { SightingStatus } from '../../../sightings/domain/enums/sighting.enums.js';
import type { ISightingRepository } from '../../../sightings/domain/interfaces/sighting-repository.interface.js';
import { SIGHTING_REPOSITORY } from '../../../sightings/sightings.tokens.js';
import { ApproveCandidateCommand } from '../../application/commands/approve-candidate.command.js';
import { ApproveSightingCommand } from '../../application/commands/approve-sighting.command.js';
import { ConfirmCandidateCommand } from '../../application/commands/confirm-candidate.command.js';
import { ConfirmSightingCommand } from '../../application/commands/confirm-sighting.command.js';
import { RejectCandidateCommand } from '../../application/commands/reject-candidate.command.js';
import { RejectSightingCommand } from '../../application/commands/reject-sighting.command.js';
import {
  CompareSightingsDto,
  ReviewDecisionDto,
} from '../../application/dto/review.dto.js';
import {
  type ReviewClaimInfo,
  ReviewClaimService,
} from '../../application/services/review-claim.service.js';
import { FourEyesGuard } from '../guards/four-eyes.guard.js';

@ApiTags('reviews')
@ApiBearerAuth()
@Controller()
export class ReviewsController {
  constructor(
    private readonly confirmCandidate: ConfirmCandidateCommand,
    private readonly rejectCandidate: RejectCandidateCommand,
    private readonly approveCandidate: ApproveCandidateCommand,
    private readonly confirmSighting: ConfirmSightingCommand,
    private readonly rejectSighting: RejectSightingCommand,
    private readonly approveSighting: ApproveSightingCommand,
    private readonly claimService: ReviewClaimService,
    private readonly sightingMapper: SightingMapper,
    @Optional()
    @Inject(SIGHTING_REPOSITORY)
    private readonly sightingRepo?: ISightingRepository,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {}

  @Post('candidates/:id/claim')
  @Permissions(Permission.CandidatesReview)
  async claimCandidate(
    @Param('id') id: string,
    @CurrentUser() user: AccessClaims,
  ): Promise<ReviewClaimInfo> {
    return this.claimService.claim(id, user.sub);
  }

  @Post('candidates/:id/confirm')
  @Permissions(Permission.CandidatesReview)
  async confirmCand(
    @Param('id') id: string,
    @Body() dto: ReviewDecisionDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<CandidateEntity> {
    return this.confirmCandidate.execute({
      targetId: id,
      actor: { id: user.sub, role: user.role },
      note: dto.note,
    });
  }

  @Post('candidates/:id/reject')
  @Permissions(Permission.CandidatesReview)
  async rejectCand(
    @Param('id') id: string,
    @Body() dto: ReviewDecisionDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<CandidateEntity> {
    return this.rejectCandidate.execute({
      targetId: id,
      actor: { id: user.sub, role: user.role },
      note: dto.note,
    });
  }

  @Post('candidates/:id/approve')
  @Permissions(Permission.CandidatesApprove)
  @UseGuards(FourEyesGuard)
  async approveCand(
    @Param('id') id: string,
    @Body() dto: ReviewDecisionDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<CandidateEntity> {
    return this.approveCandidate.execute({
      targetId: id,
      actor: { id: user.sub, role: user.role },
      note: dto.note,
    });
  }

  @Get('sightings/needs-human')
  @Permissions(Permission.SightingsRead)
  @ApiOkResponse({ description: 'List sightings needing human verification' })
  async needsHuman(@Query('caseId') caseId?: string): Promise<SightingDto[]> {
    if (!this.sightingRepo) return [];
    const timeZone = this.config?.SITE_TIMEZONE ?? 'UTC';
    const rows = caseId
      ? await this.sightingRepo.findByCaseId(caseId)
      : await this.sightingRepo.find(
          { status: SightingStatus.Unverified },
          { sort: { firstSeenUtc: -1 } },
        );
    return rows
      .filter((s) => s.status === SightingStatus.Unverified)
      .map((s) => this.sightingMapper.toDto(s, { timeZone }));
  }

  @Post('sightings/:id/confirm')
  @Permissions(Permission.CandidatesReview)
  async confirmSight(
    @Param('id') id: string,
    @Body() dto: ReviewDecisionDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<SightingEntity> {
    return this.confirmSighting.execute({
      targetId: id,
      actor: { id: user.sub, role: user.role },
      note: dto.note,
    });
  }

  @Post('sightings/:id/reject')
  @Permissions(Permission.CandidatesReview)
  async rejectSight(
    @Param('id') id: string,
    @Body() dto: ReviewDecisionDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<SightingEntity> {
    return this.rejectSighting.execute({
      targetId: id,
      actor: { id: user.sub, role: user.role },
      note: dto.note,
    });
  }

  @Post('sightings/:id/approve')
  @Permissions(Permission.CandidatesApprove)
  @UseGuards(FourEyesGuard)
  async approveSight(
    @Param('id') id: string,
    @Body() dto: ReviewDecisionDto,
    @CurrentUser() user: AccessClaims,
  ): Promise<SightingEntity> {
    return this.approveSighting.execute({
      targetId: id,
      actor: { id: user.sub, role: user.role },
      note: dto.note,
    });
  }

  @Post('compare')
  @Permissions(Permission.SightingsRead)
  @ApiOkResponse({ description: 'Compare two sightings via ML service' })
  async compare(@Body() dto: CompareSightingsDto): Promise<{
    face_sim: number | null;
    reid_sim: number | null;
    note: string;
    exceedsClothingWindow: boolean;
  }> {
    const mlUrl = this.config?.ML_SERVICE_URL ?? 'http://localhost:8000';
    const token = this.config?.ML_SERVICE_TOKEN ?? '';
    const [a, b] = this.sightingRepo
      ? await Promise.all([
          this.sightingRepo.findById(dto.sightingA),
          this.sightingRepo.findById(dto.sightingB),
        ])
      : [null, null];

    const exceedsClothingWindow =
      a && b
        ? Math.abs(a.firstSeenUtc.getTime() - b.firstSeenUtc.getTime()) >=
          12 * 3600 * 1000
        : false;

    try {
      const res = await fetch(`${mlUrl.replace(/\/$/, '')}/compare`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-service-token': token,
        },
        body: JSON.stringify({
          sighting_a: dto.sightingA,
          sighting_b: dto.sightingB,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          face_sim: number | null;
          reid_sim: number | null;
          note: string;
        };
        return { ...data, exceedsClothingWindow };
      }
    } catch {
      // Fallback when ML unavailable
    }
    return {
      face_sim: null,
      reid_sim: null,
      note: 'ML comparison unavailable',
      exceedsClothingWindow,
    };
  }
}
