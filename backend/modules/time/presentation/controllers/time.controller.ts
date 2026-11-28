import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import { SyncTimeUseCase } from '../../application/use-cases/sync-time.use-case.js';
import {
  TimeSyncRequestDto,
  TimeSyncResponseDto,
} from '../dto/time-sync.dto.js';

@ApiTags('Time')
@ApiBearerAuth()
@Controller('time')
export class TimeController {
  constructor(private readonly syncTime: SyncTimeUseCase) {}

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  @Roles(
    Role.SuperAdmin,
    Role.Investigator,
    Role.Reviewer,
    Role.Viewer,
    Role.MobileOperator,
  )
  @ApiOperation({ summary: 'NTP-style clock sync returning server t1 and t2' })
  @ApiOkResponse({ type: TimeSyncResponseDto })
  async sync(@Body() dto: TimeSyncRequestDto): Promise<TimeSyncResponseDto> {
    const t1 = Date.now();
    const res = await this.syncTime.execute(dto);
    return { t1, t2: Math.max(t1, res.t2, Date.now()) };
  }
}
