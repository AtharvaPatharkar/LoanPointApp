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
            email: config.brevoSenderEmail || 'arvindpatil555999@gmail.com',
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

  /**
   * Send a loan application status update email to the customer via Brevo.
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
    if (!config.brevoApiKey) {
      console.log(`[EMAIL ADAPTER] BREVO_API_KEY not set. Skipping status email to ${params.toEmail}`);
      return false;
    }

    const cleanEmail = (params.toEmail || '').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return false;
    }

    const displayName = params.recipientName?.trim() || 'Valued Customer';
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
            email: config.brevoSenderEmail || 'arvindpatil555999@gmail.com',
          },
          to: [{ email: cleanEmail, name: displayName }],
          subject: `Loan Point Update: ${params.loanTypeName} (${params.appId}) - ${params.status}`,
          htmlContent: `
            <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="color: #075665; margin-bottom: 8px;">Loan Application Status Update</h2>
              <p style="color: #334155; font-size: 14px;">Hello ${displayName},</p>
              <p style="color: #334155; font-size: 14px;">Your loan application status has been updated by the Loan Point team:</p>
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
              <p style="color: #64748b; font-size: 12px;">Thank you for choosing Loan Point.</p>
            </div>
          `,
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.warn(`[BREVO] Failed to send loan status email (${response.status}):`, errText);
        return false;
      }

      console.log(`[BREVO] Loan status email dispatched to ${cleanEmail} (app=${params.appId}, status=${params.status})`);
      return true;
    } catch (err: any) {
      console.warn('[BREVO] Error sending loan status email:', err?.message || err);
      return false;
    }
  }
}

export const emailService = new EmailService();
