import { config } from '../config/index.js';

export class EmailService {
  /**
   * Send a 4-digit OTP email via Brevo Transactional Email API (300/day free tier)
   */
  public async sendOtpEmail(toEmail: string, otp: string, recipientName?: string): Promise<boolean> {
    if (!config.brevoApiKey) {
      console.log(`[EMAIL ADAPTER] BREVO_API_KEY not set. Skipping email OTP to ${toEmail}`);
      return false;
    }

    const cleanEmail = (toEmail || '').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return false;
    }

    const displayName = recipientName?.trim() || 'Valued Customer';

    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': config.brevoApiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: {
            name: config.brevoSenderName || 'Loan Point',
            email: config.brevoSenderEmail || 'noreply@loanpoint.in',
          },
          to: [{ email: cleanEmail, name: displayName }],
          subject: `${otp} is your Loan Point verification code`,
          htmlContent: `
            <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="color: #075665; margin-bottom: 8px;">Loan Point Verification</h2>
              <p style="color: #334155; font-size: 14px;">Hello ${displayName},</p>
              <p style="color: #334155; font-size: 14px;">Use the following 4-digit OTP to verify your Loan Point account:</p>
              <div style="background: #e6f6fc; border: 1px solid #bae6f7; border-radius: 10px; padding: 14px; text-align: center; margin: 18px 0;">
                <span style="font-size: 28px; font-weight: bold; letter-spacing: 8px; color: #075665;">${otp}</span>
              </div>
              <p style="color: #64748b; font-size: 12px;">This code is valid for 5 minutes. Do not share it with anyone.</p>
            </div>
          `,
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.warn(`[BREVO] Failed to send OTP email (${response.status}):`, errText);
        return false;
      }

      console.log(`[BREVO] OTP email dispatched to ${cleanEmail}`);
      return true;
    } catch (err: any) {
      console.warn('[BREVO] Error sending OTP email:', err?.message || err);
      return false;
    }
  }
}

export const emailService = new EmailService();
