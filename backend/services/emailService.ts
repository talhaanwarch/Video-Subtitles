import { SESClient, SendEmailCommand, SendEmailCommandInput } from '@aws-sdk/client-ses';
import { env } from '../config/env.js';

const SUPPORT_EMAIL = env.SUPPORT_EMAIL;

export interface ContactEmailData {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export class EmailService {
  private static sesClient: SESClient;

  private static getSesClient(): SESClient {
    if (!this.sesClient) {
      this.sesClient = new SESClient({
        region: env.SES_AWS_REGION,
        credentials: {
          accessKeyId: env.AWS_ACCESS_KEY_ID,
          secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
        },
      });
    }
    return this.sesClient;
  }

  /**
   * Send a contact form email to support
   * @param contactData - The contact form data
   * @returns Promise<void>
   */
  static async sendContactEmail(contactData: ContactEmailData): Promise<void> {
    const { name, email, subject, message } = contactData;

    // Email content - Branded, improved UX
    const htmlBody = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>New Contact Form Submission - Autovidify</title>
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.7; color: #23272F; background: #f4f8fb;}
            .container { max-width: 650px; margin: 40px auto; background: #fff; border-radius: 10px; box-shadow: 0 4px 24px 0 rgba(44,62,80,0.05); overflow: hidden;}
            .header { background: #131f47; color: #fff; padding: 32px 32px 24px 32px; display: flex; align-items: center; }
            .header-logo { height: 44px; margin-right: 20px; }
            .header-content h2 { margin: 0 0 4px 0; font-size: 1.55rem; font-weight: 700;}
            .header-content p { margin: 0; font-size: 1rem;}
            .content { padding: 32px 32px 18px 32px; }
            .field { margin-bottom: 18px; }
            .field-label { font-size: 1rem; font-weight: 600; color: #213072; letter-spacing: 0.01em;}
            .field-value { background: #f4f8fb; padding: 14px; border-radius: 5px; margin-top: 7px; font-size: 1.08rem; word-break: break-word; }
            .footer { background: #f8faff; padding: 20px 32px; border-top: 1px solid #ebeff4; color: #7c8593; font-size: 13px; text-align: center;}
            .brand-link { color: #0e2fcd; text-decoration: none; font-weight: 500; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <img src="https://autovidify.com/logo.png" alt="Autovidify Logo" class="header-logo" width="44" height="44" />
              <div class="header-content">
                <h2>Autovidify: New Contact Form Submission</h2>
                <p>You received a new message from the <a href="https://autovidify.com/contact" style="color:#BBE1FA;text-decoration: underline;" target="_blank" rel="noopener">Autovidify Contact Page</a>.</p>
              </div>
            </div>

            <div class="content">
              <div class="field">
                <div class="field-label">From</div>
                <div class="field-value">${name} &lt;${email}&gt;</div>
              </div>
              <div class="field">
                <div class="field-label">Subject</div>
                <div class="field-value">${subject}</div>
              </div>
              <div class="field">
                <div class="field-label">Message</div>
                <div class="field-value">${message.replace(/\n/g, '<br>')}</div>
              </div>
              <div class="field">
                <div class="field-label">Received</div>
                <div class="field-value">${new Date().toLocaleString()}</div>
              </div>
            </div>

            <div class="footer">
              <strong>Autovidify</strong> &mdash; The AI-powered tool for fast, accurate subtitle generation. <br>
              Message sent from <a href="https://autovidify.com/contact" class="brand-link" target="_blank" rel="noopener">autovidify.com/contact</a> <br><br>
              Simply reply to this email to get back to the sender.<br>
              <span style="opacity:0.70">For more info, visit <a href="https://autovidify.com/" class="brand-link">autovidify.com</a></span>
            </div>
          </div>
        </body>
      </html>
    `;

    const textBody = `
New Contact Form Submission

From: ${name} <${email}>
Subject: ${subject}

Message:
${message}

Received: ${new Date().toLocaleString()}

---
This email was sent from the contact form on your website.
Reply directly to this email to respond to the customer.
    `;

    // Get the support email from environment or use a default
    const supportEmail = SUPPORT_EMAIL;

    const params: SendEmailCommandInput = {
      Source: supportEmail, // Must be verified in SES
      Destination: {
        ToAddresses: [supportEmail],
      },
      Message: {
        Subject: {
          Data: `Contact Form: ${subject}`,
          Charset: 'UTF-8',
        },
        Body: {
          Html: {
            Data: htmlBody,
            Charset: 'UTF-8',
          },
          Text: {
            Data: textBody,
            Charset: 'UTF-8',
          },
        },
      },
      ReplyToAddresses: [email], // Allow replying directly to the user
    };

    try {
      const command = new SendEmailCommand(params);
      const result = await this.getSesClient().send(command);

      if (process.env.NODE_ENV !== 'production') {
        console.log('Email sent successfully:', result.MessageId);
      }
    } catch (error) {
      console.error('Failed to send email via SES:', error);
      throw new Error('Failed to send contact email');
    }
  }

  /**
   * Send a confirmation email to the user
   * @param contactData - The contact form data
   * @returns Promise<void>
   */
  static async sendUserConfirmationEmail(contactData: ContactEmailData): Promise<void> {
    const { name, email, subject } = contactData;

    // Get the support email from environment or use a default
    const supportEmail = SUPPORT_EMAIL;

    const htmlBody = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Thank you for contacting us - Autovidify</title>
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.7; color: #23272F; background: #f4f8fb;}
            .container { max-width: 650px; margin: 40px auto; background: #fff; border-radius: 10px; box-shadow: 0 4px 24px 0 rgba(44,62,80,0.05); overflow: hidden;}
            .header { background: #131f47; color: #fff; padding: 32px 32px 24px 32px; display: flex; align-items: center; }
            .header-logo { height: 44px; margin-right: 20px; }
            .header-content h2 { margin: 0 0 4px 0; font-size: 1.55rem; font-weight: 700;}
            .header-content p { margin: 0; font-size: 1rem;}
            .content { padding: 32px 32px 18px 32px; }
            .welcome-text { font-size: 1.1rem; margin-bottom: 24px; color: #213072; }
            .highlight-box { background: #f8faff; border: 1px solid #ebeff4; border-radius: 8px; padding: 20px; margin: 24px 0; }
            .highlight-box h3 { margin: 0 0 12px 0; color: #213072; font-size: 1.1rem; }
            .message-content { background: #ffffff; padding: 16px; border-radius: 5px; border-left: 4px solid #0e2fcd; margin-top: 12px; font-style: italic; }
            .footer { background: #f8faff; padding: 20px 32px; border-top: 1px solid #ebeff4; color: #7c8593; font-size: 13px; text-align: center;}
            .brand-link { color: #0e2fcd; text-decoration: none; font-weight: 500; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <img src="https://autovidify.com/logo.png" alt="Autovidify Logo" class="header-logo" width="44" height="44" />
              <div class="header-content">
                <h2>Thank You for Contacting Autovidify!</h2>
                <p>We've received your message and will respond within 24 hours.</p>
              </div>
            </div>

            <div class="content">
              <p class="welcome-text">Dear ${name},</p>

              <p>Thank you for reaching out to the Autovidify team! We truly appreciate you taking the time to contact us regarding <strong>"${subject}"</strong>.</p>

              <div class="highlight-box">
                <h3>✓ Message Received Successfully</h3>
                <p>Your inquiry has been logged in our system and we're already reviewing it. Our team typically responds within 24 hours during business days.</p>
              </div>

              <p><strong>For your records, here's a copy of your message:</strong></p>

              <div class="message-content">
                ${contactData.message.replace(/\n/g, '<br>')}
              </div>

              <p>If you have any questions, please feel free to reply to this email.</p>

              <p>We're committed to providing you with the best possible experience and look forward to assisting you!</p>

              <p>Best regards,<br>
              <strong>The AutoVidify Team</strong></p>
            </div>

            <div class="footer">
              <strong>Autovidify</strong> &mdash; The AI-powered tool for fast, accurate subtitle generation. <br>
              Message sent from <a href="https://autovidify.com/contact" class="brand-link" target="_blank" rel="noopener">autovidify.com/contact</a> <br><br>
              <span style="opacity:0.70">This is an automated confirmation email. Please do not reply to this message.</span><br>
              <span style="opacity:0.70">For support, contact us at <a href="mailto:${supportEmail}" class="brand-link">${supportEmail}</a></span>
            </div>
          </div>
        </body>
      </html>
    `;

    const textBody = `
Thank You for Contacting Autovidify!

Dear ${name},

Thank you for reaching out to the Autovidify team! We truly appreciate you taking the time to contact us regarding "${subject}".

✓ MESSAGE RECEIVED SUCCESSFULLY
Your inquiry has been logged in our system and we're already reviewing it. Our team typically responds within 24 hours during business days.

FOR YOUR RECORDS, HERE'S A COPY OF YOUR MESSAGE:
${contactData.message}

If you have any questions, please feel free to reply to this email.

We're committed to providing you with the best possible experience and look forward to assisting you!

Best regards,
The AutoVidify Team

---
Autovidify - The AI-powered tool for fast, accurate subtitle generation.
Message sent from autovidify.com/contact

This is an automated confirmation email. Please do not reply to this message.
For support, contact us at ${supportEmail}
    `;

    const params: SendEmailCommandInput = {
      Source: supportEmail, // Must be verified in SES
      Destination: {
        ToAddresses: [email],
      },
      Message: {
        Subject: {
          Data: 'Thank you for contacting AutoVidify',
          Charset: 'UTF-8',
        },
        Body: {
          Html: {
            Data: htmlBody,
            Charset: 'UTF-8',
          },
          Text: {
            Data: textBody,
            Charset: 'UTF-8',
          },
        },
      },
    };

    try {
      const command = new SendEmailCommand(params);
      const result = await this.getSesClient().send(command);

      if (process.env.NODE_ENV !== 'production') {
        console.log('Confirmation email sent successfully:', result.MessageId);
      }
    } catch (error) {
      console.error('Failed to send confirmation email via SES:', error);
      // Don't throw error for confirmation email failure - the contact was still processed
    }
  }
}
