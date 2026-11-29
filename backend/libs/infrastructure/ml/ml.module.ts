import { Global, Module } from '@nestjs/common';
import { FastApiClient } from './fastapi.client.js';
import { ML_CLIENT } from './ml-client.interface.js';

@Global()
@Module({
  providers: [
    FastApiClient,
    { provide: ML_CLIENT, useExisting: FastApiClient },
  ],
  exports: [ML_CLIENT, FastApiClient],
})
export class MlClientModule {}
