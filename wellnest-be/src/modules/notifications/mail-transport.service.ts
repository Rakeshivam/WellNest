import { Injectable } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { getLogger } from '../../common/logger/pino-logger';
import { loadEnv } from '../../config/env';

export interface MailDeliveryResult {
  readonly delivered: boolean;
  readonly messageId?: string;
  readonly error?: string;
}

/**
 * Outbound SMTP mail delivery adapter targeting Mailpit in local dev (`127.0.0.1:1025`)
 * and SES/SMTP relays in staging/production. Never logs OTP secrets or PHI payloads.
 */
@Injectable()
export class MailTransportService {
  private readonly logger = getLogger();
  private transporter: Transporter | null = null;

  private getTransporter(): Transporter {
    if (this.transporter) return this.transporter;
    const env = loadEnv();
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      ...(env.SMTP_USER && env.SMTP_PASS
        ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } }
        : {}),
      connectionTimeout: 3000,
      greetingTimeout: 3000,
      socketTimeout: 5000,
    });
    return this.transporter;
  }

  async sendOtpEmail(params: {
    readonly toEmail: string;
    readonly code: string;
    readonly expiresMinutes: number;
  }): Promise<MailDeliveryResult> {
    const env = loadEnv();
    try {
      const info = await this.getTransporter().sendMail({
        from: env.SMTP_FROM,
        to: params.toEmail,
        subject: 'Your Wellnest verification code',
        text: `Use code ${params.code} to sign in to Wellnest. This code expires in ${params.expiresMinutes} minutes and should not be shared with anyone.`,
        html: `
          <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#F8F5ED;color:#132641;border-radius:12px;">
            <h2 style="margin:0 0 12px;color:#235D50;">Wellnest Sign-In Code</h2>
            <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">
              Enter this 6-digit verification code to access your Wellnest care workspace:
            </p>
            <div style="background:#FFFFFF;border:1px solid #DDE4DF;border-radius:10px;padding:16px;text-align:center;font-size:28px;font-weight:700;letter-spacing:6px;color:#132641;">
              ${params.code}
            </div>
            <p style="margin:16px 0 0;font-size:13px;color:#536576;">
              Expires in ${params.expiresMinutes} minutes. If you did not request this code, you can safely ignore this message.
            </p>
          </div>
        `,
      });
      return { delivered: true, messageId: info.messageId };
    } catch (err) {
      const errName = err instanceof Error ? err.name : 'MailError';
      this.logger.warn({ errName }, 'SMTP OTP delivery failed; local preview remains available in dev');
      return { delivered: false, error: errName };
    }
  }

  async sendZeroPhiNotificationEmail(params: {
    readonly toEmail: string;
    readonly title: string;
    readonly body: string;
  }): Promise<MailDeliveryResult> {
    const env = loadEnv();
    try {
      const info = await this.getTransporter().sendMail({
        from: env.SMTP_FROM,
        to: params.toEmail,
        subject: params.title,
        text: `${params.body}\n\nFor your privacy, clinical details and medicine names are never included in emails or push alerts.`,
        html: `
          <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#F8F5ED;color:#132641;border-radius:12px;">
            <h2 style="margin:0 0 10px;color:#235D50;">${params.title}</h2>
            <p style="margin:0 0 14px;font-size:15px;line-height:1.5;">${params.body}</p>
            <p style="margin:0;font-size:12px;color:#536576;">
              Privacy protection: Wellnest alerts never contain diagnoses, medication names, or personal health details.
            </p>
          </div>
        `,
      });
      return { delivered: true, messageId: info.messageId };
    } catch (err) {
      const errName = err instanceof Error ? err.name : 'MailError';
      this.logger.warn({ errName }, 'SMTP notification email failed');
      return { delivered: false, error: errName };
    }
  }
}
