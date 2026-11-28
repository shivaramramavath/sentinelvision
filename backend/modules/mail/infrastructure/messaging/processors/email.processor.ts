import { Inject, Injectable } from '@nestjs/common';
import type { Job } from 'bullmq';
import { BaseProcessor } from '../../../../../libs/infrastructure/messaging/processors/base.processor.js';
import type { IMailer } from '../../../domain/interfaces/mailer.interface.js';
import { MAILER } from '../../../mail.tokens.js';
import {
  renderResetPasswordTemplate,
  renderVerifyEmailTemplate,
} from '../../templates/email-templates.js';
import type { EmailJob } from '../contracts/email.job.js';

@Injectable()
export class EmailProcessor extends BaseProcessor<EmailJob> {
  constructor(@Inject(MAILER) private readonly mailer: IMailer) {
    super();
  }

  protected async handle(job: Job<EmailJob>): Promise<void> {
    const { to, template, url } = job.data;
    const message =
      template === 'verify'
        ? renderVerifyEmailTemplate(to, url)
        : renderResetPasswordTemplate(to, url);
    await this.mailer.send(message);
  }
}
