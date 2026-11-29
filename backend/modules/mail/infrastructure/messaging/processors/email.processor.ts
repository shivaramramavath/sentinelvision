import {
  Inject,
  Injectable,
  Optional,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConnectionOptions, Job } from 'bullmq';
import { APP_CONFIG } from '../../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../../libs/configuration/env.schema.js';
import { BaseProcessor } from '../../../../../libs/infrastructure/messaging/processors/base.processor.js';
import { QUEUE_NAMES } from '../../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { createRedisOptions } from '../../../../../libs/infrastructure/redis/redis.config.js';
import type { IMailer } from '../../../domain/interfaces/mailer.interface.js';
import { MAILER } from '../../../mail.tokens.js';
import {
  renderCandidateAlertTemplate,
  renderResetPasswordTemplate,
  renderStepUpOtpTemplate,
  renderVerifyEmailTemplate,
} from '../../templates/email-templates.js';
import type { EmailJob } from '../contracts/email.job.js';

@Injectable()
export class EmailProcessor
  extends BaseProcessor<EmailJob>
  implements OnModuleInit
{
  constructor(
    @Inject(MAILER) private readonly mailer: IMailer,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    if (this.config) {
      this.startWorker(
        QUEUE_NAMES.email,
        createRedisOptions(this.config) as ConnectionOptions,
      );
      this.logger.log(`Started BullMQ worker on queue "${QUEUE_NAMES.email}"`);
    }
  }

  protected async handle(job: Job<EmailJob>): Promise<void> {
    const { to, template, url, code, alert } = job.data;
    const message =
      template === 'verify'
        ? renderVerifyEmailTemplate(to, url ?? '')
        : template === 'stepup-otp'
          ? renderStepUpOtpTemplate(to, code ?? '')
          : template === 'candidate-alert' && alert
            ? renderCandidateAlertTemplate(to, url ?? '', alert)
            : renderResetPasswordTemplate(to, url ?? '');
    await this.mailer.send(message);
    this.logger.log(`Sent "${template}" email to ${to}`);
  }
}
