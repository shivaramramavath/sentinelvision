import { Module } from '@nestjs/common';
import { MessagingModule } from '../../libs/infrastructure/messaging/messaging.module.js';
import { MailQueueService } from './application/services/mail-queue.service.js';
import { BrevoAdapter } from './infrastructure/adapters/brevo.adapter.js';
import { MAILER } from './mail.tokens.js';

@Module({
  imports: [MessagingModule],
  providers: [{ provide: MAILER, useClass: BrevoAdapter }, MailQueueService],
  exports: [MAILER, MailQueueService],
})
export class MailModule {}
