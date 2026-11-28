import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MessagingModule } from '../../libs/infrastructure/messaging/messaging.module.js';
import { AuditService } from './application/services/audit.service.js';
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

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AuditEntry.name, schema: AuditEntrySchema },
    ]),
    MessagingModule,
  ],
  providers: [
    { provide: AUDIT_REPOSITORY, useClass: AuditRepository },
    { provide: LEDGER_HASHER, useClass: LedgerHasher },
    AuditService,
    AuditListener,
    { provide: AUDIT_WRITER, useExisting: AuditService },
  ],
  exports: [AUDIT_REPOSITORY, LEDGER_HASHER, AUDIT_WRITER, AuditService],
})
export class AuditModule {}
