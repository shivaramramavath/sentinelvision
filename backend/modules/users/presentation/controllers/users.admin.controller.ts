import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import type { AccessClaims } from '../../../auth/domain/interfaces/token-service.interface.js';
import { CurrentUser } from '../../../auth/presentation/decorators/current-user.decorator.js';
import { RequireStepUp } from '../../../auth/presentation/decorators/require-step-up.decorator.js';
import { Permission } from '../../../rbac/domain/enums/permissions.enum.js';
import {
  Permissions,
  Roles,
} from '../../../rbac/presentation/decorators/rbac.decorators.js';
import { Role, UserStatus } from '../../domain/enums/user.enums.js';
import type { UserDto } from '../../application/dto/user.dto.js';
import { UsersService } from '../../application/services/users.service.js';

export class UpdateUserRoleDto {
  @ApiProperty({ enum: Role })
  @IsEnum(Role)
  role!: Role;
}

export class UpdateUserStatusDto {
  @ApiProperty({ enum: UserStatus })
  @IsEnum(UserStatus)
  status!: UserStatus;
}

export class ListUsersQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  offset?: string;
}

@ApiTags('Users Admin')
@ApiBearerAuth()
@Roles(Role.SuperAdmin)
@Permissions(Permission.UsersManage)
@Controller('users')
export class UsersAdminController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async list(
    @Query() query: ListUsersQueryDto,
  ): Promise<{ items: UserDto[]; total: number }> {
    return this.usersService.listUsers({
      search: query.search,
      role: query.role,
      status: query.status,
      limit: query.limit ? Number(query.limit) : undefined,
      offset: query.offset ? Number(query.offset) : undefined,
    });
  }

  @Get(':id')
  async getById(@Param('id') id: string): Promise<UserDto> {
    return this.usersService.getUserDtoOrThrow(id);
  }

  @RequireStepUp()
  @Patch(':id/role')
  async updateRole(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
  ): Promise<UserDto> {
    return this.usersService.updateRole(actor.sub, id, dto.role);
  }

  @RequireStepUp()
  @Patch(':id/status')
  async updateStatus(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
  ): Promise<UserDto> {
    return this.usersService.updateStatus(actor.sub, id, dto.status);
  }

  @RequireStepUp()
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(
    @CurrentUser() actor: AccessClaims,
    @Param('id') id: string,
  ): Promise<{ message: string }> {
    await this.usersService.softDeleteUser(actor.sub, id);
    return { message: 'User deleted.' };
  }
}
