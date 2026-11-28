import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import { UserMapper } from './application/mappers/user.mapper.js';
import { UsersService } from './application/services/users.service.js';
import { UsersObjectCacheService } from './infrastructure/cache/users-object-cache.service.js';
import { UserRepository } from './infrastructure/repositories/user.repository.js';
import { User, UserSchema } from './infrastructure/schemas/user.schema.js';
import { UsersAdminController } from './presentation/controllers/users.admin.controller.js';
import { UsersController } from './presentation/controllers/users.controller.js';
import { USER_REPOSITORY } from './users.tokens.js';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    forwardRef(() => AuthModule),
  ],
  controllers: [UsersController, UsersAdminController],
  providers: [
    UserMapper,
    UsersObjectCacheService,
    { provide: USER_REPOSITORY, useClass: UserRepository },
    UsersService,
  ],
  exports: [USER_REPOSITORY, UsersService, UserMapper, UsersObjectCacheService],
})
export class UsersModule {}
