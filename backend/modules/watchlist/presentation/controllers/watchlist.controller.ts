import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import {
  Permissions,
  Roles,
} from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role } from '../../../users/domain/enums/user.enums.js';
import { WatchlistService } from '../../application/services/watchlist.service.js';
import type { WatchlistEntryDto } from '../../infrastructure/cache/watchlist-list-cache.service.js';

@ApiTags('Watchlist')
@ApiBearerAuth()
@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlistService: WatchlistService) {}

  @Get()
  @Roles(Role.SuperAdmin, Role.Investigator, Role.Reviewer, Role.Viewer)
  @Permissions(Permission.CasesRead)
  async list(): Promise<WatchlistEntryDto[]> {
    return this.watchlistService.getWatchlist();
  }
}
