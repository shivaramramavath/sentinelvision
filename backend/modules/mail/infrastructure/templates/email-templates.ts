import type { MailMessage } from '../../domain/interfaces/mailer.interface.js';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMinimalLayout(params: {
  heading: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  footer: string;
}): string {
  const url = escapeHtml(params.ctaUrl);
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>${escapeHtml(params.heading)}</title></head>
<body style="margin:0;padding:32px 16px;background:#ffffff;color:#0a0a0a;font-family:Inter,system-ui,-apple-system,sans-serif;">
  <div style="max-width:480px;margin:0 auto;border:1px solid #e5e5e5;border-radius:8px;padding:32px;">
    <h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#0a0a0a;">${escapeHtml(params.heading)}</h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.5;color:#262626;">${escapeHtml(params.body)}</p>
    <a href="${url}" style="display:inline-block;padding:10px 20px;background:#0a0a0a;color:#ffffff;text-decoration:none;border-radius:6px;font-size:14px;font-weight:500;">${escapeHtml(params.ctaLabel)}</a>
    <p style="margin:24px 0 0;font-size:12px;color:#737373;">${escapeHtml(params.footer)}</p>
  </div>
</body>
</html>`;
}

export function renderStepUpOtpTemplate(to: string, code: string): MailMessage {
  const safeCode = escapeHtml(code);
  return {
    to,
    subject: 'Your SentinelVision verification code',
    html: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>Verification code</title></head>
<body style="margin:0;padding:32px 16px;background:#ffffff;color:#0a0a0a;font-family:Inter,system-ui,-apple-system,sans-serif;">
  <div style="max-width:480px;margin:0 auto;border:1px solid #e5e5e5;border-radius:8px;padding:32px;">
    <h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#0a0a0a;">Confirm it is you</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#262626;">Use this 6-digit verification code to confirm your sensitive action:</p>
    <div style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 20px;background:#f5f5f5;border-radius:6px;text-align:center;">${safeCode}</div>
    <p style="margin:24px 0 0;font-size:12px;color:#737373;">This code expires in 5 minutes.</p>
  </div>
</body>
</html>`,
    text: `Your SentinelVision verification code is ${code}. It expires in 5 minutes.`,
  };
}

export function renderVerifyEmailTemplate(
  to: string,
  verifyUrl: string,
): MailMessage {
  return {
    to,
    subject: 'Verify your email',
    html: renderMinimalLayout({
      heading: 'Verify your email',
      body: 'Confirm your email address to activate your SentinelVision account.',
      ctaLabel: 'Verify email',
      ctaUrl: verifyUrl,
      footer: 'This link expires in 24 hours.',
    }),
    text: `Verify your email: ${verifyUrl}\nThis link expires in 24 hours.`,
  };
}

export function renderResetPasswordTemplate(
  to: string,
  resetUrl: string,
): MailMessage {
  return {
    to,
    subject: 'Reset your password',
    html: renderMinimalLayout({
      heading: 'Reset your password',
      body: 'Use the link below to choose a new password for your SentinelVision account.',
      ctaLabel: 'Reset password',
      ctaUrl: resetUrl,
      footer: 'This link expires in 30 minutes.',
    }),
    text: `Reset your password: ${resetUrl}\nThis link expires in 30 minutes.`,
  };
}

export function renderCandidateAlertTemplate(
  to: string,
  loginUrl: string,
  alert: {
    caseNumber: string;
    cameraName: string;
    time: string;
    band: string;
    actionRequired: boolean;
  },
): { to: string; subject: string; text: string; html: string } {
  const statusLine = alert.actionRequired
    ? 'Action required: verification is needed.'
    : 'Informational: sighting auto-verified.';
  const subject = `[SentinelVision] Case ${alert.caseNumber} (${alert.band}) - ${alert.cameraName}`;
  const text = [
    `Case: ${alert.caseNumber}`,
    `Camera: ${alert.cameraName}`,
    `Time: ${alert.time}`,
    `Band: ${alert.band}`,
    statusLine,
    `Sign in to review: ${loginUrl}`,
  ].join('\n');
  const html = `<p><strong>Case:</strong> ${alert.caseNumber}</p>
<p><strong>Camera:</strong> ${alert.cameraName}</p>
<p><strong>Time:</strong> ${alert.time}</p>
<p><strong>Band:</strong> ${alert.band}</p>
<p>${statusLine}</p>
<p><a href="${loginUrl}">Sign in to SentinelVision</a></p>`;
  return { to, subject, text, html };
}
