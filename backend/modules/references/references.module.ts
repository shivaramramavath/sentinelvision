import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StorageModule } from '../../libs/infrastructure/storage/storage.module.js';
import { CasesModule } from '../cases/cases.module.js';
import { ReferencesCacheListener } from './application/listeners/references-cache.listener.js';
import { ReferenceEnrollmentListener } from './application/listeners/reference-enrollment.listener.js';
import { ReferenceImageMapper } from './application/mappers/reference-image.mapper.js';
import { CheckReferencePhotoUseCase } from './application/use-cases/check-reference-photo.use-case.js';
import { DeleteReferenceUseCase } from './application/use-cases/delete-reference.use-case.js';
import { ListReferencesUseCase } from './application/use-cases/list-references.use-case.js';
import { RetryReferenceEnrollmentUseCase } from './application/use-cases/retry-reference-enrollment.use-case.js';
import { UploadReferenceUseCase } from './application/use-cases/upload-reference.use-case.js';
import { CountValidator } from './application/validators/count.validator.js';
import { DimensionValidator } from './application/validators/dimension.validator.js';
import { FileTypeValidator } from './application/validators/file-type.validator.js';
import { SizeValidator } from './application/validators/size.validator.js';
import { HttpMlEnrollCheckClient } from './infrastructure/adapters/ml-enroll-check.client.js';
import { SharpImageSanitizer } from './infrastructure/adapters/sharp-image.sanitizer.js';
import { ReferencesListCacheService } from './infrastructure/cache/references-list-cache.service.js';
import { ReferencesObjectCacheService } from './infrastructure/cache/references-object-cache.service.js';
import { ReferenceImageRepository } from './infrastructure/repositories/reference-image.repository.js';
import {
  ReferenceImage,
  ReferenceImageSchema,
} from './infrastructure/schemas/reference-image.schema.js';
import { ReferencesController } from './presentation/controllers/references.controller.js';
import {
  IMAGE_SANITIZER,
  ML_ENROLL_CHECK_CLIENT,
  REFERENCE_IMAGE_REPOSITORY,
  UPLOAD_VALIDATOR,
} from './references.tokens.js';

@Module({
  imports: [
    CasesModule,
    StorageModule,
    MongooseModule.forFeature([
      { name: ReferenceImage.name, schema: ReferenceImageSchema },
    ]),
  ],
  controllers: [ReferencesController],
  providers: [
    ReferenceImageMapper,
    ReferencesObjectCacheService,
    ReferencesListCacheService,
    FileTypeValidator,
    SizeValidator,
    DimensionValidator,
    CountValidator,
    {
      provide: UPLOAD_VALIDATOR,
      useFactory: (
        fileType: FileTypeValidator,
        size: SizeValidator,
        dimension: DimensionValidator,
        count: CountValidator,
      ) => {
        fileType.setNext(size).setNext(dimension).setNext(count);
        return fileType;
      },
      inject: [
        FileTypeValidator,
        SizeValidator,
        DimensionValidator,
        CountValidator,
      ],
    },
    { provide: IMAGE_SANITIZER, useClass: SharpImageSanitizer },
    {
      provide: REFERENCE_IMAGE_REPOSITORY,
      useClass: ReferenceImageRepository,
    },
    { provide: ML_ENROLL_CHECK_CLIENT, useClass: HttpMlEnrollCheckClient },
    ReferencesCacheListener,
    ReferenceEnrollmentListener,
    CheckReferencePhotoUseCase,
    UploadReferenceUseCase,
    ListReferencesUseCase,
    DeleteReferenceUseCase,
    RetryReferenceEnrollmentUseCase,
  ],
  exports: [
    REFERENCE_IMAGE_REPOSITORY,
    ReferenceImageMapper,
    ReferencesObjectCacheService,
    ReferencesListCacheService,
  ],
})
export class ReferencesModule {}
