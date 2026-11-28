import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { IViewTokenService } from '../../domain/interfaces/view-token-service.interface.js';
import type { MediaMtxAuthRequestDto } from '../../presentation/dto/mediamtx-auth.dto.js';
import { VIEW_TOKEN_SERVICE } from '../../stream.tokens.js';

const PREVIEW_PATH_RE = /^cam_([a-zA-Z0-9_-]+)_preview$/;

@Injectable()
export class AuthorizeStreamAccessUseCase extends BaseUseCase<
  MediaMtxAuthRequestDto,
  boolean
> {
  protected readonly useCaseName = AuthorizeStreamAccessUseCase.name;

  constructor(
    @Inject(VIEW_TOKEN_SERVICE)
    private readonly viewTokenService: IViewTokenService,
  ) {
    super();
  }

  protected async run(input: MediaMtxAuthRequestDto): Promise<boolean> {
    const token = this.extractToken(input);
    if (!token) {
      return false;
    }

    if (input.action === 'read') {
      const previewMatch = PREVIEW_PATH_RE.exec(input.path);
      if (previewMatch) {
        const cameraId = previewMatch[1];
        return this.viewTokenService.verify(token, cameraId);
      }
    }

    return false;
  }

  private extractToken(input: MediaMtxAuthRequestDto): string | null {
    if (input.query) {
      const params = new URLSearchParams(input.query);
      const qToken = params.get('token');
      if (qToken && qToken.trim().length > 0) {
        return qToken.trim();
      }
    }

    if (input.password && input.password.trim().length > 0) {
      const raw = input.password.trim();
      return raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw;
    }

    if (input.user && input.user.trim().length > 0) {
      return input.user.trim();
    }

    return null;
  }
}
