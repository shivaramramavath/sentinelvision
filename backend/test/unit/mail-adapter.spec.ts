import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Job } from 'bullmq';
import type { AppConfig } from '../../libs/configuration/env.schema.js';
import { InfraError } from '../../libs/core/application/exceptions/base.exception.js';
import type { IMailer } from '../../modules/mail/domain/interfaces/mailer.interface.js';
import { BrevoAdapter } from '../../modules/mail/infrastructure/adapters/brevo.adapter.js';
import type { EmailJob } from '../../modules/mail/infrastructure/messaging/contracts/email.job.js';
import { EmailProcessor } from '../../modules/mail/infrastructure/messaging/processors/email.processor.js';
import {
  renderResetPasswordTemplate,
  renderVerifyEmailTemplate,
} from '../../modules/mail/infrastructure/templates/email-templates.js';

describe('MailModule (Templates, BrevoAdapter, EmailProcessor)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders minimal black-and-white HTML templates', () => {
    const verify = renderVerifyEmailTemplate(
      'alice@example.com',
      'https://app.test/verify-email?token=abc',
    );
    expect(verify.subject).toBe('Verify your email');
    expect(verify.html).toContain('max-width:480px');
    expect(verify.html).toContain('Verify email');
    expect(verify.html).toContain('24 hours');

    const reset = renderResetPasswordTemplate(
      'alice@example.com',
      'https://app.test/reset-password?token=xyz',
    );
    expect(reset.subject).toBe('Reset your password');
    expect(reset.html).toContain('30 minutes');
  });

  it('BrevoAdapter maps 429/5xx to retryable InfraError and 400 to non-retryable InfraError', async () => {
    const cfg = {
      BREVO_API_KEY: 'test-key',
      MAIL_FROM: 'noreply@example.com',
    } as AppConfig;
    const adapter = new BrevoAdapter(cfg);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 429 }),
    );
    await expect(
      adapter.send({
        to: 'a@b.com',
        subject: 's',
        html: '<p>h</p>',
        text: 't',
      }),
    ).rejects.toSatisfy(
      (e: InfraError) => e instanceof InfraError && e.retryable === true,
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 400 }),
    );
    await expect(
      adapter.send({
        to: 'a@b.com',
        subject: 's',
        html: '<p>h</p>',
        text: 't',
      }),
    ).rejects.toSatisfy(
      (e: InfraError) => e instanceof InfraError && e.retryable === false,
    );
  });

  it('EmailProcessor renders template and calls IMailer.send', async () => {
    const sent: Array<{ to: string; subject: string }> = [];
    const mailer: IMailer = {
      send: async (msg) => {
        sent.push({ to: msg.to, subject: msg.subject });
      },
    };
    const processor = new EmailProcessor(mailer);
    const job = {
      id: 'j1',
      name: 'verify-email',
      attemptsMade: 0,
      opts: { attempts: 5 },
      data: {
        to: 'alice@example.com',
        template: 'verify',
        url: 'https://app.test/verify-email?token=abc',
      },
    } as unknown as Job<EmailJob>;

    await processor.process(job);
    expect(sent).toEqual([
      { to: 'alice@example.com', subject: 'Verify your email' },
    ]);
  });
});
