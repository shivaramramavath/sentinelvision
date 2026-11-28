import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { MediaMtxAuthRequestDto } from '../../presentation/dto/mediamtx-auth.dto.js';

@Injectable()
export class AuthorizeStreamAccessUseCase extends BaseUseCase<
  MediaMtxAuthRequestDto,
  boolean
> {
  protected readonly useCaseName = AuthorizeStreamAccessUseCase.name;

  constructor() {
    super();
  }

  protected async run(_input: MediaMtxAuthRequestDto): Promise<boolean> {
    // Deny by default; stream authorization rules are added in Phases 24 and 25.
    return false;
  }
}
