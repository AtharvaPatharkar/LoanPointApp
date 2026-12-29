import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../config/index.js';

export class EmailService {
  private transporter: Transporter | null = null;

  private getTransporter(): Transporter | null {
    if (!config.smtpUser || !config.smtpPass) {
      return null;
    }

    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: config.smtpHost || 'smtpout.secureserver.net',
        port: config.smtpPort || 587,
        secure: config.smtpSecure === true,
        requireTLS: config.smtpPort === 587 || !config.smtpSecure,
        auth: {
          user: config.smtpUser,
          pass: config.smtpPass,
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });
    }

    return this.transporter;
  }

  /**
   * Verify GoDaddy SMTP connection health.
   */
  public async verifySmtpConnection(): Promise<{ ok: boolean; message: string }> {
    const transporter = this.getTransporter();
    if (!transporter) {
      const msg = '[SMTP] SMTP_USER or SMTP_PASS is not configured in backend/.env';
      console.warn(msg);
      return { ok: false, message: msg };
    }

    try {
      await transporter.verify();
      const msg = `[SMTP] Connected successfully to ${config.smtpHost}:${config.smtpPort} (SSL=${config.smtpSecure})`;
      console.log(msg);
      return { ok: true, message: msg };
    } catch (err: any) {
      const msg = `[SMTP] Connection verification failed: ${err?.message || err}`;
      console.error(msg);
      return { ok: false, message: msg };
    }
  }

  /**
   * Send a 4-digit OTP email via GoDaddy SMTP (Nodemailer).
   */
  public async sendOtpEmail(toEmail: string, otp: string, recipientName?: string): Promise<boolean> {
    const cleanEmail = (toEmail || '').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return false;
    }

    const displayName = recipientName?.trim() || 'Valued Customer';
    const fromEmail = config.resendApiKey
      ? config.resendFromEmail || 'onboarding@resend.dev'
      : config.smtpFromEmail || 'info@loanpoint.in';
    const fromName = config.resendApiKey
      ? config.resendFromName || 'LoanPoint'
      : config.smtpFromName || 'LoanPoint';

    const subject = `${otp} is your LoanPoint verification code`;
    const text = `Hello ${displayName},\n\nYour LoanPoint 4-digit verification OTP is: ${otp}\n\nThis code is valid for 5 minutes. Do not share it with anyone.\n\nRegards,\nLoanPoint Team`;
    const html = `
          <div style="font-family: Arial, Helvetica, sans-serif; max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden;">
            <div style="background: #075665; padding: 20px 24px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 22px; letter-spacing: 0.5px;">LoanPoint</h1>
              <p style="margin: 4px 0 0; color: #bae6f7; font-size: 12px;">Secure Verification Code</p>
            </div>
            <div style="padding: 24px;">
              <p style="color: #0f172a; font-size: 15px; margin: 0 0 10px;">Hello <strong>${displayName}</strong>,</p>
              <p style="color: #334155; font-size: 14px; line-height: 1.5; margin: 0 0 18px;">
                Use the following 4-digit One-Time Password (OTP) to verify your LoanPoint account:
              </p>
              <div style="background: #f0f9ff; border: 1.5px solid #bae6f7; border-radius: 12px; padding: 18px; text-align: center; margin: 18px 0;">
                <span style="font-size: 32px; font-weight: 800; letter-spacing: 10px; color: #075665;">${otp}</span>
              </div>
              <p style="color: #64748b; font-size: 12.5px; line-height: 1.5; margin: 0;">
                This OTP is valid for <strong>5 minutes</strong>. For your security, never share this code with anyone.
              </p>
            </div>
            <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 12px 24px; text-align: center;">
              <p style="margin: 0; color: #94a3b8; font-size: 11.5px;">Sent from ${fromEmail} · © ${new Date().getFullYear()} LoanPoint</p>
            </div>
          </div>
        `;

    // Prefer Resend HTTPS API (port 443 — works on Render Free Tier!)
    if (config.resendApiKey) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: `${fromName} <${fromEmail}>`,
            to: [cleanEmail],
            subject,
            text,
            html,
          }),
        });
        const resText = await res.text().catch(() => '');
        if (!res.ok) {
          console.error(`[RESEND] Failed to send OTP email (${res.status}):`, resText);
          return false;
        }
        console.log(`[RESEND] OTP email sent to ${cleanEmail} (${res.status}): ${resText}`);
        return true;
      } catch (err: any) {
        console.error(`[RESEND] Error sending OTP email to ${cleanEmail}:`, err?.message || err);
        return false;
      }
    }

    const transporter = this.getTransporter();
    if (!transporter) {
      console.warn(`[EMAIL OTP] RESEND_API_KEY and SMTP_USER/SMTP_PASS not set in backend/.env — skipped sending OTP to ${cleanEmail}`);
      return false;
    }

    try {
      const info = await transporter.sendMail({
        from: `"${fromName}" <${fromEmail}>`,
        to: cleanEmail,
        subject,
        text,
        html,
      });

      console.log(`[SMTP] OTP email sent to ${cleanEmail} (messageId=${info.messageId})`);
      return true;
    } catch (err: any) {
      console.error(`[SMTP] Failed to send OTP email to ${cleanEmail}:`, err?.message || err);
      return false;
    }
  }

  /**
   * Send a loan application status update email to the customer via GoDaddy SMTP.
   */
  public async sendLoanStatusEmail(params: {
    toEmail: string;
    recipientName?: string;
    appId: string;
    loanTypeName: string;
    status: string;
    requestedAmount?: number;
    remarks?: string;
    nextAction?: string;
  }): Promise<boolean> {
    const cleanEmail = (params.toEmail || '').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return false;
    }

    const transporter = this.getTransporter();
    if (!transporter) {
      console.warn(`[EMAIL STATUS] SMTP_USER/SMTP_PASS not set — skipped status email to ${cleanEmail}`);
      return false;
    }

    const displayName = params.recipientName?.trim() || 'Valued Customer';
    const fromEmail = config.smtpFromEmail || 'info@loanpoint.in';
    const fromName = config.smtpFromName || 'LoanPoint';

    const statusLower = (params.status || '').toLowerCase();
    const badgeColor =
      statusLower.includes('approve') || statusLower.includes('disburs')
        ? '#15803d'
        : statusLower.includes('reject') || statusLower.includes('declin')
        ? '#dc2626'
        : statusLower.includes('hold') || statusLower.includes('pending')
        ? '#b45309'
        : '#0369a1';
    const badgeBg =
      statusLower.includes('approve') || statusLower.includes('disburs')
        ? '#dcfce7'
        : statusLower.includes('reject') || statusLower.includes('declin')
        ? '#fee2e2'
        : statusLower.includes('hold') || statusLower.includes('pending')
        ? '#fef3c7'
        : '#e0f2fe';

    try {
      const info = await transporter.sendMail({
        from: `"${fromName}" <${fromEmail}>`,
        to: cleanEmail,
        subject: `LoanPoint Update: ${params.loanTypeName} (${params.appId}) - ${params.status}`,
        html: `
          <div style="font-family: Arial, Helvetica, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #075665; margin-bottom: 8px;">Loan Application Status Update</h2>
            <p style="color: #334155; font-size: 14px;">Hello ${displayName},</p>
            <p style="color: #334155; font-size: 14px;">Your loan application status has been updated by the LoanPoint team:</p>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin: 16px 0;">
              <p style="margin: 4px 0; font-size: 13px; color: #475569;"><strong>Application ID:</strong> ${params.appId}</p>
              <p style="margin: 4px 0; font-size: 13px; color: #475569;"><strong>Loan Type:</strong> ${params.loanTypeName}</p>
              ${
                params.requestedAmount != null
                  ? `<p style="margin: 4px 0; font-size: 13px; color: #475569;"><strong>Requested Amount:</strong> ₹${Number(params.requestedAmount).toLocaleString('en-IN')}</p>`
                  : ''
              }
              <p style="margin: 10px 0 4px; font-size: 13px; color: #475569;">
                <strong>New Status:</strong>
                <span style="display: inline-block; background: ${badgeBg}; color: ${badgeColor}; font-weight: bold; padding: 3px 10px; border-radius: 999px; margin-left: 6px;">${params.status}</span>
              </p>
              ${params.remarks ? `<p style="margin: 8px 0 4px; font-size: 13px; color: #334155;"><strong>Remarks:</strong> ${params.remarks}</p>` : ''}
              ${params.nextAction ? `<p style="margin: 4px 0; font-size: 13px; color: #334155;"><strong>Next Action:</strong> ${params.nextAction}</p>` : ''}
            </div>
            <p style="color: #64748b; font-size: 12px;">Thank you for choosing LoanPoint.</p>
          </div>
        `,
      });

      console.log(`[SMTP] Loan status email sent to ${cleanEmail} (app=${params.appId}, status=${params.status}, messageId=${info.messageId})`);
      return true;
    } catch (err: any) {
      console.error(`[SMTP] Failed to send loan status email to ${cleanEmail}:`, err?.message || err);
      return false;
    }
  }
}

export const emailService = new EmailService();
