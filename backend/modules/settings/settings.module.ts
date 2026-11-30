import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SystemSettingMapper } from './application/mappers/system-setting.mapper.js';
import { SettingsService } from './application/services/settings.service.js';
import { SettingsCacheModule } from './infrastructure/cache/settings-cache.module.js';
import { SystemSettingRepository } from './infrastructure/repositories/system-setting.repository.js';
import {
  SystemSetting,
  SystemSettingSchema,
} from './infrastructure/schemas/system-setting.schema.js';
import { SettingsController } from './presentation/controllers/settings.controller.js';
import {
  SETTINGS_SERVICE,
  SYSTEM_SETTING_REPOSITORY,
} from './settings.tokens.js';

@Module({
  imports: [
    SettingsCacheModule,
    MongooseModule.forFeature([
      { name: SystemSetting.name, schema: SystemSettingSchema },
    ]),
  ],
  controllers: [SettingsController],
  providers: [
    SystemSettingMapper,
    SystemSettingRepository,
    {
      provide: SYSTEM_SETTING_REPOSITORY,
      useExisting: SystemSettingRepository,
    },
    SettingsService,
    { provide: SETTINGS_SERVICE, useExisting: SettingsService },
  ],
  exports: [SYSTEM_SETTING_REPOSITORY, SETTINGS_SERVICE, SettingsService],
})
export class SettingsModule {}
