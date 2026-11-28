import { Module } from '@nestjs/common';
import { MessagingModule } from '../../libs/infrastructure/messaging/messaging.module.js';
import { MailQueueService } from './application/services/mail-queue.service.js';
import { BrevoAdapter } from './infrastructure/adapters/brevo.adapter.js';
import { EmailProcessor } from './infrastructure/messaging/processors/email.processor.js';
import { MAILER } from './mail.tokens.js';

@Module({
  imports: [MessagingModule],
  providers: [
    { provide: MAILER, useClass: BrevoAdapter },
    EmailProcessor,
    MailQueueService,
  ],
  exports: [MAILER, EmailProcessor, MailQueueService],
})
export class MailModule {}
