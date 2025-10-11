import { useEffect, useRef, useState } from 'react';

interface TurnstileCaptchaProps {
  onTokenChange: (token: string | null) => void;
  onError?: (error: string | null) => void;
  resetTrigger?: number; // Used to reset the widget
  className?: string;
}

interface TurnstileConfig {
  sitekey: string;
  callback: (token: string) => void;
  'error-callback'?: (error: string) => void;
  'expired-callback'?: () => void;
  theme?: 'light' | 'dark' | 'auto';
  size?: 'normal' | 'compact';
}

declare global {
  interface Window {
    turnstile: {
      render: (element: string | HTMLElement, config: TurnstileConfig) => string;
      reset: (widgetId: string) => void;
      getResponse: (widgetId: string) => string;
    };
  }
}

const TurnstileCaptcha = ({
  onTokenChange,
  onError,
  resetTrigger = 0,
  className = ""
}: TurnstileCaptchaProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check if Turnstile script is loaded
    if (typeof window !== 'undefined' && window.turnstile) {
      setIsLoaded(true);
    } else {
      // Wait for script to load
      const checkTurnstile = () => {
        if (window.turnstile) {
          setIsLoaded(true);
        } else {
          setTimeout(checkTurnstile, 100);
        }
      };
      checkTurnstile();
    }
  }, []);

  useEffect(() => {
    if (isLoaded && containerRef.current && !widgetIdRef.current) {
      try {
        const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

        if (!siteKey) {
          const errorMessage = 'CAPTCHA site key not configured. Please add VITE_TURNSTILE_SITE_KEY to your .env file';
          setError(errorMessage);
          onError?.(errorMessage);
          if (import.meta.env.DEV) console.error('CAPTCHA Error:', errorMessage);
          return;
        }

        const widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          callback: (token: string) => {
            if (import.meta.env.DEV) console.log('CAPTCHA token generated successfully');
            setError(null);
            onTokenChange(token);
            onError?.(null);
          },
          'error-callback': (error: string) => {
            if (import.meta.env.DEV) console.error('CAPTCHA error callback:', error);
            setError(`CAPTCHA Error: ${error}`);
            onTokenChange(null);
            onError?.(error);
          },
          'expired-callback': () => {
            if (import.meta.env.DEV) console.log('CAPTCHA token expired');
            setError('Captcha expired');
            onTokenChange(null);
            onError?.('Captcha expired');
          }
        });
        widgetIdRef.current = widgetId;
        if (import.meta.env.DEV) console.log('CAPTCHA widget rendered successfully');
      } catch (err) {
        const errorMessage = 'Failed to load captcha widget';
        if (import.meta.env.DEV) console.error('CAPTCHA render error:', err);
        setError(errorMessage);
        onError?.(errorMessage);
      }
    }
  }, [isLoaded, onTokenChange, onError]);

  useEffect(() => {
    // Reset widget when resetTrigger changes
    if (widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
      onTokenChange(null);
      setError(null);
      onError?.(null);
    }
  }, [resetTrigger, onTokenChange, onError]);

  if (!isLoaded) {
    return (
      <div className={`flex items-center justify-center p-4 ${className}`}>
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
        <span className="ml-2 text-sm text-muted-foreground">Loading security check...</span>
      </div>
    );
  }

  return (
    <div className={className}>
      {error && (
        <div className="mb-2 p-2 bg-red-50 border border-red-200 rounded text-red-600 text-sm">
          {error}
        </div>
      )}
      <div ref={containerRef} className="flex justify-center"></div>
    </div>
  );
};

export default TurnstileCaptcha;