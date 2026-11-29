import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  NOTIFICATION_CHANNELS,
  RECIPIENT_POLICY,
} from '../../alerts.tokens.js';
import type {
  AlertCandidateContext,
  INotificationChannel,
  IRecipientPolicy,
} from '../../domain/interfaces/alert-channels.interface.js';
import type { AlertDto } from '../mappers/notification.mapper.js';

@Injectable()
export class FanoutAlertUseCase extends BaseUseCase<
  AlertCandidateContext,
  number
> {
  protected readonly useCaseName = 'FanoutAlertUseCase';

  constructor(
    @Inject(RECIPIENT_POLICY)
    private readonly recipientPolicy: IRecipientPolicy,
    @Inject(NOTIFICATION_CHANNELS)
    private readonly channels: INotificationChannel[],
  ) {
    super();
  }

  protected async run(ctx: AlertCandidateContext): Promise<number> {
    const recipients = await this.recipientPolicy.recipientsFor(ctx);
    const alert: AlertDto = {
      id: '',
      type: ctx.type,
      severity: ctx.severity,
      actionRequired: ctx.actionRequired,
      title: ctx.title,
      body: ctx.body,
      caseId: ctx.caseId,
      candidateId: ctx.candidateId,
      sightingId: ctx.sightingId,
      band: ctx.band,
      reasons: ctx.reasons,
      createdAt: ctx.ts,
    };

    for (const user of recipients) {
      for (const channel of this.channels) {
        await channel.send(user, alert, ctx);
      }
    }
    return recipients.length;
  }
}
