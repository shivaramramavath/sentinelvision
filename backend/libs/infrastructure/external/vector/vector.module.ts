import { Module } from '@nestjs/common';
import { PineconeAdapter } from './pinecone.adapter.js';
import { VECTOR_STORE } from './vector-store.interface.js';

@Module({
  providers: [
    PineconeAdapter,
    {
      provide: VECTOR_STORE,
      useExisting: PineconeAdapter,
    },
  ],
  exports: [VECTOR_STORE, PineconeAdapter],
})
export class VectorModule {}
