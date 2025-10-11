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
        region: env.AWS_REGION,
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

    // Email content
    const htmlBody = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>New Contact Form Submission</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #f8f9fa; padding: 20px; border-radius: 5px; margin-bottom: 20px; }
            .content { background: #ffffff; padding: 20px; border: 1px solid #dee2e6; border-radius: 5px; }
            .field { margin-bottom: 15px; }
            .field-label { font-weight: bold; color: #495057; }
            .field-value { background: #f8f9fa; padding: 10px; border-radius: 3px; margin-top: 5px; }
            .footer { margin-top: 20px; padding-top: 20px; border-top: 1px solid #dee2e6; font-size: 12px; color: #6c757d; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2>New Contact Form Submission</h2>
              <p>You have received a new message from your website contact form.</p>
            </div>

            <div class="content">
              <div class="field">
                <div class="field-label">From:</div>
                <div class="field-value">${name} &lt;${email}&gt;</div>
              </div>

              <div class="field">
                <div class="field-label">Subject:</div>
                <div class="field-value">${subject}</div>
              </div>

              <div class="field">
                <div class="field-label">Message:</div>
                <div class="field-value">${message.replace(/\n/g, '<br>')}</div>
              </div>

              <div class="field">
                <div class="field-label">Received:</div>
                <div class="field-value">${new Date().toLocaleString()}</div>
              </div>
            </div>

            <div class="footer">
              <p>This email was sent from the contact form on your website.</p>
              <p>Reply directly to this email to respond to the customer.</p>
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
          <title>Thank you for contacting us</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #007bff; color: white; padding: 20px; border-radius: 5px; margin-bottom: 20px; }
            .content { background: #ffffff; padding: 20px; border: 1px solid #dee2e6; border-radius: 5px; }
            .footer { margin-top: 20px; padding-top: 20px; border-top: 1px solid #dee2e6; font-size: 12px; color: #6c757d; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2>Thank you for contacting us!</h2>
            </div>

            <div class="content">
              <p>Dear ${name},</p>

              <p>Thank you for reaching out to us. We have received your message regarding "${subject}" and will get back to you within 24 hours.</p>

              <p>Here's a copy of your message for your records:</p>

              <blockquote style="background: #f8f9fa; padding: 15px; border-left: 4px solid #007bff; margin: 20px 0;">
                ${contactData.message.replace(/\n/g, '<br>')}
              </blockquote>

              <p>If you have any additional information or urgent questions, please don't hesitate to reply to this email.</p>

              <p>Best regards,<br>
              The AutoVidify Team</p>
            </div>

            <div class="footer">
              <p>This is an automated confirmation email. Please do not reply to this message.</p>
              <p>For support, contact us at ${supportEmail}</p>
            </div>
          </div>
        </body>
      </html>
    `;

    const textBody = `
Thank you for contacting us!

Dear ${name},

Thank you for reaching out to us. We have received your message regarding "${subject}" and will get back to you within 24 hours.

Here's a copy of your message for your records:
${contactData.message}

If you have any additional information or urgent questions, please reply to this email.

Best regards,
The AutoVidify Team

---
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
