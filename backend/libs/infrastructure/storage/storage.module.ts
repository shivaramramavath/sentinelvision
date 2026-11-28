import { Module } from '@nestjs/common';
import { CloudinaryAdapter } from './cloudinary.adapter.js';
import { MEDIA_STORAGE } from './media-storage.interface.js';

@Module({
  providers: [
    CloudinaryAdapter,
    {
      provide: MEDIA_STORAGE,
      useExisting: CloudinaryAdapter,
    },
  ],
  exports: [MEDIA_STORAGE, CloudinaryAdapter],
})
export class StorageModule {}
