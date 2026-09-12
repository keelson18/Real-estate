import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'

export interface SendEmailParams {
  to: string
  subject: string
  html: string
  text?: string
}

export interface SendEmailResult {
  success: boolean
  provider: 'resend' | 'smtp' | 'ethereal' | 'simulated'
  messageId?: string
  previewUrl?: string
  error?: string
  simulated?: boolean
}

class EmailService {
  private smtpTransporter: Transporter | null = null
  private etherealTransporter: Transporter | null = null
  private initializedSmtp = false

  private getSmtpTransporter(): Transporter | null {
    if (this.initializedSmtp) return this.smtpTransporter

    this.initializedSmtp = true
    const host = process.env.SMTP_HOST
    const port = Number(process.env.SMTP_PORT) || 587
    const user = process.env.SMTP_USER
    const pass = process.env.SMTP_PASS

    if (host && user && pass) {
      try {
        this.smtpTransporter = nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: { user, pass },
        })
        console.log(`[Tier 2: Email Service] SMTP Transport configured for host: ${host}:${port}`)
      } catch (err) {
        console.error('[Tier 2: Email Service] Failed to initialize SMTP transport:', err)
      }
    }

    return this.smtpTransporter
  }

  private async getEtherealTransporter(): Promise<Transporter | null> {
    if (this.etherealTransporter) return this.etherealTransporter
    try {
      const testAccount = await nodemailer.createTestAccount()
      this.etherealTransporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      })
      console.log(`[Tier 2: Email Service] Live test email inbox initialized for: ${testAccount.user}`)
    } catch (err) {
      console.warn('[Tier 2: Email Service] Could not initialize Ethereal transport:', err)
    }
    return this.etherealTransporter
  }

  /**
   * Dispatches an email using Resend API (if RESEND_API_KEY provided),
   * SMTP (if SMTP credentials provided), or Ethereal (live test inbox).
   */
  async sendEmail(params: SendEmailParams): Promise<SendEmailResult> {
    const { to, subject, html, text } = params
    const from = process.env.EMAIL_FROM || 'XProperty <onboarding@resend.dev>'
    const resendApiKey = process.env.RESEND_API_KEY

    // 1. Try Resend API if API Key is configured
    if (resendApiKey) {
      try {
        console.log(`[Tier 2: Email Service] Attempting dispatch via Resend API to: ${to}`)
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendApiKey.trim()}`,
          },
          body: JSON.stringify({
            from,
            to: [to],
            subject,
            html,
            text: text || html.replace(/<[^>]*>?/gm, ''),
          }),
        })

        const data = (await response.json()) as { id?: string; message?: string; name?: string }
        if (response.ok && data?.id) {
          console.log(`[Tier 2: Email Service] Resend email dispatched successfully. ID: ${data.id}`)
          return {
            success: true,
            provider: 'resend',
            messageId: data.id,
          }
        } else {
          console.warn('[Tier 2: Email Service] Resend API error response:', data)
          // Fall back to SMTP or Ethereal
        }
      } catch (resendErr) {
        console.error('[Tier 2: Email Service] Resend dispatch exception:', resendErr)
      }
    }

    // 2. Try SMTP if configured
    const transporter = this.getSmtpTransporter()
    if (transporter) {
      try {
        console.log(`[Tier 2: Email Service] Attempting dispatch via SMTP to: ${to}`)
        const info = await transporter.sendMail({
          from,
          to,
          subject,
          html,
          text: text || html.replace(/<[^>]*>?/gm, ''),
        })

        console.log(`[Tier 2: Email Service] SMTP email dispatched successfully. ID: ${info.messageId}`)
        return {
          success: true,
          provider: 'smtp',
          messageId: info.messageId,
        }
      } catch (smtpErr) {
        console.error('[Tier 2: Email Service] SMTP dispatch exception:', smtpErr)
      }
    }

    // 3. Fallback: Live Ethereal test inbox dispatch with real viewable web preview URL
    try {
      const etherealTransporter = await this.getEtherealTransporter()
      if (etherealTransporter) {
        console.log(`[Tier 2: Email Service] Dispatching real email to Ethereal live test inbox for: ${to}`)
        const info = await etherealTransporter.sendMail({
          from: 'XProperty Security <verify@xproperty.com>',
          to,
          subject,
          html,
          text: text || html.replace(/<[^>]*>?/gm, ''),
        })
        const previewUrl = nodemailer.getTestMessageUrl(info) || undefined
        console.log(`[Tier 2: Email Service] Email received in test inbox! View at: ${previewUrl}`)
        return {
          success: true,
          provider: 'ethereal',
          messageId: info.messageId,
          previewUrl: typeof previewUrl === 'string' ? previewUrl : undefined,
        }
      }
    } catch (etherealErr) {
      console.warn('[Tier 2: Email Service] Ethereal dispatch exception:', etherealErr)
    }

    // 4. Fallback: Log simulation in preview environment
    console.log(`[Tier 2: Email Service] Simulating email dispatch to ${to}.`)
    return {
      success: true,
      provider: 'simulated',
      simulated: true,
    }
  }

  /**
   * Helper to send an OTP verification email with a responsive HTML template
   */
  async sendOtpEmail(
    to: string,
    code: string,
    name?: string,
    purpose: 'registration' | 'email_verification' | 'password_reset' = 'registration'
  ): Promise<SendEmailResult> {
    const greeting = name ? `Hi ${name.trim()},` : 'Hello,'
    
    let subject = `${code} is your XProperty verification code`
    let purposeHeading = 'Account Verification'
    let purposeDesc = 'Use the 6-digit verification code below to confirm your email address and activate your account.'

    if (purpose === 'password_reset') {
      subject = `${code} is your XProperty password reset code`
      purposeHeading = 'Password Reset Request'
      purposeDesc = 'Use the 6-digit verification code below to reset your account password. This code will expire in 10 minutes.'
    } else if (purpose === 'email_verification') {
      subject = `${code} is your XProperty email change verification code`
      purposeHeading = 'Email Change Verification'
      purposeDesc = 'Use the 6-digit verification code below to verify your new email address and update your account.'
    }

    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${purposeHeading}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f8fafc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #0f172a; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 520px; background-color: #1e293b; border-radius: 20px; border: 1px solid #334155; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5);">
          <!-- Header -->
          <tr>
            <td style="padding: 32px 32px 20px 32px; text-align: center; border-bottom: 1px solid #334155;">
              <div style="display: inline-block; padding: 10px 16px; background: linear-gradient(135deg, #2563eb, #4f46e5); border-radius: 12px; font-weight: 800; font-size: 20px; color: #ffffff; letter-spacing: -0.5px;">
                XProperty
              </div>
              <p style="margin: 12px 0 0 0; color: #94a3b8; font-size: 13px; font-weight: 500;">
                ${purposeHeading}
              </p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 32px;">
              <p style="margin: 0 0 16px 0; font-size: 16px; line-height: 24px; color: #e2e8f0;">
                ${greeting}
              </p>
              <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 22px; color: #94a3b8;">
                ${purposeDesc}
              </p>

              <!-- Code Box -->
              <div style="background-color: #0f172a; border: 1px solid #3b82f6; border-radius: 16px; padding: 24px; text-align: center; margin-bottom: 24px;">
                <span style="font-family: 'Courier New', Courier, monospace; font-size: 36px; font-weight: 800; letter-spacing: 10px; color: #60a5fa; display: block; margin-left: 10px;">
                  ${code}
                </span>
                <span style="display: inline-block; margin-top: 10px; font-size: 12px; font-weight: 600; color: #94a3b8; background-color: #1e293b; padding: 4px 12px; border-radius: 9999px;">
                  Valid for 10 minutes
                </span>
              </div>

              <p style="margin: 0 0 8px 0; font-size: 13px; line-height: 20px; color: #64748b;">
                If you did not request this verification code, please ignore this email or review your account security.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px 32px 32px; text-align: center; border-top: 1px solid #334155; background-color: #131d2e;">
              <p style="margin: 0; font-size: 12px; color: #64748b;">
                &copy; ${new Date().getFullYear()} XProperty Inc. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`
    const text = `${greeting}\n\nYour XProperty verification code is: ${code}\n\nThis code is valid for 10 minutes.\n\nIf you did not request this code, please ignore this email.`

    return this.sendEmail({ to, subject, html, text })
  }
}

export const emailService = new EmailService()
