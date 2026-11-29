import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { IReviewRepository } from '../../domain/interfaces/review-repository.interface.js';
import { REVIEW_REPOSITORY } from '../../reviews.tokens.js';

@Injectable()
export class FourEyesGuard implements CanActivate {
  constructor(
    @Inject(REVIEW_REPOSITORY)
    private readonly reviewRepo: IReviewRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      params?: { id?: string };
      user?: { sub?: string };
      route?: { path?: string };
    }>();
    const targetId = req.params?.id;
    const actorId = req.user?.sub;
    if (!targetId || !actorId) return true;

    const isSighting = req.route?.path?.includes('sightings');
    const latest = isSighting
      ? await this.reviewRepo.findLatestBySightingId(targetId)
      : await this.reviewRepo.findLatestByCandidateId(targetId);

    if (latest && latest.reviewerId === actorId) {
      throw new ForbiddenException(
        'Four-eyes rule: second approver cannot be the initial reviewer',
      );
    }
    return true;
  }
}
