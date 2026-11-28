import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { InfraError } from '../../../../libs/core/application/exceptions/base.exception.js';
import type {
  IMailer,
  MailMessage,
} from '../../domain/interfaces/mailer.interface.js';

@Injectable()
export class BrevoAdapter implements IMailer {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  async send(msg: MailMessage): Promise<void> {
    if (!this.config.BREVO_API_KEY) {
      throw new InfraError(
        'BrevoAdapter',
        'BREVO_API_KEY is not configured',
        false,
      );
    }

    let response: Response;
    try {
      response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'api-key': this.config.BREVO_API_KEY,
        },
        body: JSON.stringify({
          sender: {
            email: this.config.BREVO_SENDER_EMAIL ?? this.config.MAIL_FROM,
            name: this.config.BREVO_SENDER_NAME ?? 'SentinelVision',
          },
          to: [{ email: msg.to }],
          subject: msg.subject,
          htmlContent: msg.html,
          textContent: msg.text,
        }),
      });
    } catch (err) {
      throw new InfraError(
        'BrevoAdapter',
        err instanceof Error ? err.message : 'Brevo network failure',
        true,
      );
    }

    if (!response.ok) {
      const retryable = response.status === 429 || response.status >= 500;
      const errBody =
        typeof response.text === 'function'
          ? await response.text().catch(() => '')
          : '';
      throw new InfraError(
        'BrevoAdapter',
        `Brevo API responded with status ${response.status}${errBody ? `: ${errBody}` : ''}`,
        retryable,
      );
    }
  }
}
