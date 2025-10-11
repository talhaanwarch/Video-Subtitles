import { Router, Request, Response } from "express";
import { CaptchaService } from "../services/captchaService.js";
import { EmailService } from "../services/emailService.js";

const router = Router();

interface ContactRequest {
  name: string;
  email: string;
  subject: string;
  message: string;
  captchaToken: string;
}

router.post("/", async (req: Request, res: Response) => {
  const { name, email, subject, message, captchaToken }: ContactRequest = req.body;

  // Validate required fields
  if (!name || !email || !subject || !message) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ message: "Invalid email address" });
  }

  // Verify CAPTCHA token
  if (!captchaToken) {
    return res.status(400).json({ message: "CAPTCHA verification required" });
  }

  const captchaValidation = await CaptchaService.validateCaptchaMiddleware(
    captchaToken, 
    req.ip || req.connection.remoteAddress || 'unknown'
  );
  if (!captchaValidation.isValid) {
    return res.status(400).json({ message: captchaValidation.error || "CAPTCHA verification failed" });
  }

  try {
    // Send notification email to support team
    await EmailService.sendContactEmail({
      name,
      email,
      subject,
      message
    });

    // Send confirmation email to user
    await EmailService.sendUserConfirmationEmail({
      name,
      email,
      subject,
      message
    });

    // Log successful submission
    if (process.env.NODE_ENV !== 'production') {
      console.log('Contact form submission processed successfully:', {
        name,
        email,
        subject,
        message: message.substring(0, 100) + '...', // Log first 100 chars
        timestamp: new Date().toISOString()
      });
    }

    return res.status(200).json({
      message: "Message sent successfully. Check your email for confirmation. We'll get back to you within 24 hours."
    });
  } catch (error) {
    console.error('Error processing contact form:', error);
    return res.status(500).json({ 
      message: "Failed to send message. Please try again later." 
    });
  }
});

export default router;