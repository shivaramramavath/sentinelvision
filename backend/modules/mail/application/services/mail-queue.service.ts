import { Inject, Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { RequestContext } from '../../../../libs/common/observability/request-context.js';
import {
  QUEUE_NAMES,
  getQueueToken,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import type { EmailJob } from '../../infrastructure/messaging/contracts/email.job.js';

@Injectable()
export class MailQueueService {
  constructor(
    @Inject(getQueueToken(QUEUE_NAMES.email))
    private readonly emailQueue: Queue<EmailJob>,
  ) {}

  async enqueueVerifyEmail(to: string, url: string): Promise<void> {
    await this.emailQueue.add('verify-email', {
      to,
      template: 'verify',
      url,
      requestId: RequestContext.getRequestId(),
    });
  }

  async enqueueResetPassword(to: string, url: string): Promise<void> {
    await this.emailQueue.add('reset-password', {
      to,
      template: 'reset',
      url,
      requestId: RequestContext.getRequestId(),
    });
  }

  async enqueueStepUpOtp(to: string, code: string): Promise<void> {
    await this.emailQueue.add('step-up-otp', {
      to,
      template: 'stepup-otp',
      code,
      requestId: RequestContext.getRequestId(),
    });
  }
}
