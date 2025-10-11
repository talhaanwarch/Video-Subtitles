import redisClient from '../lib/redis.js';

interface TurnstileVerifyResponse {
  success: boolean;
  challenge_ts?: string;
  hostname?: string;
  'error-codes'?: string[];
  action?: string;
  cdata?: string;
}

export class CaptchaService {
  private static readonly TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
  private static readonly REQUEST_TIMEOUT = 10000; // 10 seconds
  private static readonly MAX_RETRIES = 2;
  
  // Rate limiting constants
  private static readonly RATE_LIMIT_WINDOW = 60000; // 1 minute
  private static readonly RATE_LIMIT_MAX_ATTEMPTS = 10; // Max 10 attempts per minute

  /**
   * Verify a Turnstile CAPTCHA token with retry logic and timeout
   * @param token - The CAPTCHA token from the frontend
   * @param secretKey - Your Turnstile secret key
   * @returns Promise<boolean> - true if token is valid
   */
  static async verifyTurnstileToken(token: string, secretKey: string): Promise<boolean> {
    try {
      if (!token || !secretKey) {
        if (process.env.NODE_ENV !== 'production') {
          console.error('CAPTCHA verification failed: Missing token or secret key');
        }
        return false;
      }

      // Implement retry logic
      for (let attempt = 1; attempt <= this.MAX_RETRIES; attempt++) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), this.REQUEST_TIMEOUT);

          const response = await fetch(this.TURNSTILE_VERIFY_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
              secret: secretKey,
              response: token,
            }),
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (!response.ok) {
            if (process.env.NODE_ENV !== 'production') {
              console.error(`CAPTCHA verification HTTP error: ${response.status}`);
            }
            if (attempt < this.MAX_RETRIES) {
              // Exponential backoff
              await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
              continue;
            }
            return false;
          }

          const result: TurnstileVerifyResponse = await response.json();

          if (!result.success) {
            if (process.env.NODE_ENV !== 'production') {
              console.error('CAPTCHA verification failed:', result['error-codes']);
            }
            return false;
          }

          return true;
        } catch (fetchError) {
          if (process.env.NODE_ENV !== 'production') {
            console.error(`CAPTCHA verification attempt ${attempt} failed:`, fetchError);
          }
          
          // If this is the last attempt, return false
          if (attempt === this.MAX_RETRIES) {
            return false;
          }
          
          // Wait before retrying (exponential backoff)
          await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
        }
      }

      return false;
    } catch (error) {
      if (process.env.NODE_ENV !== 'production') {
        console.error('CAPTCHA verification error:', error);
      }
      return false;
    }
  }

  /**
   * Check rate limiting for a given identifier (IP or token) using Redis
   * @param identifier - IP address or token to rate limit
   * @returns boolean - true if rate limit is exceeded
   */
  private static async isRateLimited(identifier: string): Promise<boolean> {
    try {
      const key = `captcha_rate_limit:${identifier}`;
      const current = await redisClient.get(key);
      
      if (!current) {
        // Initialize the counter with 1 and set expiration
        await redisClient.setEx(key, this.RATE_LIMIT_WINDOW / 1000, '1');
        return false;
      }
      
      const count = parseInt(current, 10);
      
      if (count >= this.RATE_LIMIT_MAX_ATTEMPTS) {
        return true;
      }
      
      // Increment the counter
      await redisClient.incr(key);
      return false;
    } catch (error) {
      // If Redis fails, we fall back to allowing the request (fail open)
      console.error('Redis rate limiting error:', error);
      return false;
    }
  }

  /**
   * Middleware function to verify CAPTCHA in Express routes with rate limiting
   * @param token - The CAPTCHA token from request body
   * @param identifier - IP address or other identifier for rate limiting
   * @returns Promise<{isValid: boolean, error?: string}>
   */
  static async validateCaptchaMiddleware(
    token: string,
    identifier?: string
  ): Promise<{isValid: boolean, error?: string}> {
    const secretKey = process.env.TURNSTILE_SECRET_KEY;

    if (!secretKey) {
      if (process.env.NODE_ENV !== 'production') {
        console.error('TURNSTILE_SECRET_KEY environment variable not set');
      }
      return { isValid: false, error: 'CAPTCHA configuration error' };
    }

    // Check rate limiting if identifier is provided
    if (identifier && await this.isRateLimited(identifier)) {
      return { isValid: false, error: 'Too many verification attempts. Please try again later.' };
    }

    const isValid = await this.verifyTurnstileToken(token, secretKey);

    if (!isValid) {
      return { isValid: false, error: 'Invalid CAPTCHA verification' };
    }

    return { isValid: true };
  }
}