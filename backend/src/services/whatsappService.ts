import { getConfig } from '../config/index.js';

const WHATSAPP_OTP_ENABLED = false;

export class WhatsAppService {
  /**
   * Sends a 4-digit OTP via Meta WhatsApp Cloud API using the configured template.
   */
  public async sendOtp(mobile: string, otpCode: string): Promise<boolean> {
    if (!WHATSAPP_OTP_ENABLED) {
      console.log(`[WHATSAPP OTP] Disabled — skipped sending OTP to ${mobile}`);
      return false;
    }

    const config = getConfig();
    if (!config.whatsappPhoneNumberId || !config.whatsappAccessToken) {
      console.warn('[WHATSAPP OTP] Missing WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN');
      return false;
    }

    const digits = mobile.replace(/\D/g, '');
    const to = digits.length === 10 ? `91${digits}` : digits;
    const url = `https://graph.facebook.com/${config.whatsappApiVersion}/${config.whatsappPhoneNumberId}/messages`;

    const payload = {
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: config.whatsappTemplateName,
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' },
        components: [
          {
            type: 'body',
            parameters: [{ type: 'text', text: otpCode }],
          },
          {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [{ type: 'text', text: otpCode }],
          },
        ],
      },
    };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.whatsappAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const responseBody = await response.text().catch(() => '');
      console.log(`[WHATSAPP OTP] Meta API response (${response.status}):`, responseBody);

      if (!response.ok) {
        console.error(`[WHATSAPP OTP] Failed (${response.status}):`, responseBody);
        return false;
      }

      console.log(`[WHATSAPP OTP] Sent successfully to +${to}`);
      return true;
    } catch (err: any) {
      console.error('[WHATSAPP OTP] Request error:', err?.message || err);
      return false;
    }
  }
}

export const whatsappService = new WhatsAppService();
