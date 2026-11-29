import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CandidatesModule } from '../candidates/candidates.module.js';
import { CasesModule } from '../cases/cases.module.js';
import { SightingsModule } from '../sightings/sightings.module.js';
import { VerificationModule } from '../verification/verification.module.js';
import { ApproveCandidateCommand } from './application/commands/approve-candidate.command.js';
import { ApproveSightingCommand } from './application/commands/approve-sighting.command.js';
import { ConfirmCandidateCommand } from './application/commands/confirm-candidate.command.js';
import { ConfirmSightingCommand } from './application/commands/confirm-sighting.command.js';
import { RejectCandidateCommand } from './application/commands/reject-candidate.command.js';
import { RejectSightingCommand } from './application/commands/reject-sighting.command.js';
import { ReviewMapper } from './application/mappers/review.mapper.js';
import { ReviewClaimService } from './application/services/review-claim.service.js';
import { ReviewRepository } from './infrastructure/repositories/review.repository.js';
import {
  Review,
  ReviewSchema,
} from './infrastructure/schemas/review.schema.js';
import { ReviewsController } from './presentation/controllers/reviews.controller.js';
import { FourEyesGuard } from './presentation/guards/four-eyes.guard.js';
import { REVIEW_REPOSITORY } from './reviews.tokens.js';

@Module({
  imports: [
    CandidatesModule,
    CasesModule,
    SightingsModule,
    VerificationModule,
    MongooseModule.forFeature([{ name: Review.name, schema: ReviewSchema }]),
  ],
  controllers: [ReviewsController],
  providers: [
    ReviewMapper,
    { provide: REVIEW_REPOSITORY, useClass: ReviewRepository },
    ReviewClaimService,
    FourEyesGuard,
    ConfirmCandidateCommand,
    RejectCandidateCommand,
    ApproveCandidateCommand,
    ConfirmSightingCommand,
    RejectSightingCommand,
    ApproveSightingCommand,
  ],
  exports: [
    REVIEW_REPOSITORY,
    ConfirmCandidateCommand,
    RejectCandidateCommand,
    ApproveCandidateCommand,
    ConfirmSightingCommand,
    RejectSightingCommand,
    ApproveSightingCommand,
  ],
})
export class ReviewsModule {}
