import { Router, Request, Response } from "express";
import { CaptchaService } from "../services/captchaService.js";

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
    // TODO: Implement actual contact form processing
    // This could include:
    // - Sending an email to support
    // - Storing the message in a database
    // - Creating a ticket in a support system
    // - Sending a notification to Slack/Discord
    
    // For now, we'll just log the message and return success
    if (process.env.NODE_ENV !== 'production') {
      console.log('Contact form submission:', {
        name,
        email,
        subject,
        message: message.substring(0, 100) + '...', // Log first 100 chars
        timestamp: new Date().toISOString()
      });
    }

    // In a real implementation, you would do something like:
    // await emailService.sendContactNotification({ name, email, subject, message });
    // await contactRepository.save({ name, email, subject, message });

    return res.status(200).json({ 
      message: "Message sent successfully. We'll get back to you within 24 hours." 
    });
  } catch (error) {
    console.error('Error processing contact form:', error);
    return res.status(500).json({ 
      message: "Failed to send message. Please try again later." 
    });
  }
});

export default router;