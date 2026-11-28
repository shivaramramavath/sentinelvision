import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MessagingModule } from '../../libs/infrastructure/messaging/messaging.module.js';
import { AuditService } from './application/services/audit.service.js';
import { AuditVerifier } from './application/services/audit.verifier.js';
import { LedgerHasher } from './application/services/ledger.hasher.js';
import {
  AUDIT_REPOSITORY,
  AUDIT_WRITER,
  LEDGER_HASHER,
} from './audit.tokens.js';
import { AuditListener } from './infrastructure/messaging/listeners/audit.listener.js';
import { AuditRepository } from './infrastructure/repositories/audit-entry.repository.js';
import {
  AuditEntry,
  AuditEntrySchema,
} from './infrastructure/schemas/audit-entry.schema.js';
import { AuditController } from './presentation/controllers/audit.controller.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AuditEntry.name, schema: AuditEntrySchema },
    ]),
    MessagingModule,
  ],
  controllers: [AuditController],
  providers: [
    { provide: AUDIT_REPOSITORY, useClass: AuditRepository },
    { provide: LEDGER_HASHER, useClass: LedgerHasher },
    AuditService,
    AuditVerifier,
    AuditListener,
    { provide: AUDIT_WRITER, useExisting: AuditService },
  ],
  exports: [
    AUDIT_REPOSITORY,
    LEDGER_HASHER,
    AUDIT_WRITER,
    AuditService,
    AuditVerifier,
  ],
})
export class AuditModule {}
