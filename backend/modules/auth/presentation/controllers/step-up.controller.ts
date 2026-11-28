import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import { StepUpService } from '../../application/services/step-up.service.js';
import type { AccessClaims } from '../../domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../decorators/current-user.decorator.js';
import {
  StepUpDto,
  StepUpOtpSentDto,
  StepUpResponseDto,
} from '../dto/step-up.dto.js';

@ApiTags('Auth')
@ApiBearerAuth()
@Controller('auth/step-up')
@Roles(
  Role.SuperAdmin,
  Role.Investigator,
  Role.Reviewer,
  Role.Viewer,
  Role.MobileOperator,
)
export class StepUpController {
  constructor(private readonly stepUpService: StepUpService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: StepUpResponseDto })
  async verify(
    @CurrentUser() user: AccessClaims,
    @Body() dto: StepUpDto,
  ): Promise<StepUpResponseDto> {
    return this.stepUpService.verify(user.sub, user.sid, dto);
  }

  @Post('otp')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: StepUpOtpSentDto })
  async sendOtp(@CurrentUser() user: AccessClaims): Promise<StepUpOtpSentDto> {
    await this.stepUpService.sendOtp(user.sub);
    return { message: 'Verification code sent.' };
  }
}
