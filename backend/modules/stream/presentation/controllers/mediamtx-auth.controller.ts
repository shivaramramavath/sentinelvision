import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../../libs/common/decorators/public.decorator.js';
import { AuthorizeStreamAccessUseCase } from '../../application/use-cases/authorize-stream-access.use-case.js';
import { MediaMtxAuthRequestDto } from '../dto/mediamtx-auth.dto.js';

@ApiTags('Stream')
@Controller('internal/mediamtx')
export class MediaMtxAuthController {
  constructor(
    private readonly authorizeStreamAccess: AuthorizeStreamAccessUseCase,
  ) {}

  @Public()
  @Post('auth')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'MediaMTX HTTP authentication webhook' })
  async authenticate(
    @Body() body: MediaMtxAuthRequestDto,
  ): Promise<{ ok: true }> {
    const allowed = await this.authorizeStreamAccess.execute(body);
    if (!allowed) {
      throw new UnauthorizedException('Stream access denied');
    }
    return { ok: true };
  }
}
