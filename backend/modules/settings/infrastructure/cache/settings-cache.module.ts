import { Module } from '@nestjs/common';
import { SettingsObjectCacheService } from './settings-object-cache.service.js';

@Module({
  providers: [SettingsObjectCacheService],
  exports: [SettingsObjectCacheService],
})
export class SettingsCacheModule {}
