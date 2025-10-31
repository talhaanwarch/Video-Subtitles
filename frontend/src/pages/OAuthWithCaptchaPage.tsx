import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import TurnstileCaptcha from '@/components/TurnstileCaptcha';
import ParticleBackground from '@/components/ParticleBackground';
import Logo from '@/components/Logo';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth';
import api from '@/lib/api';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';

const OAuthWithCaptchaPage = () => {
  useForceDarkTheme();
  const [searchParams] = useSearchParams();
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { login } = useAuthStore();

  // Get provider from URL params
  const provider = searchParams.get('provider') || 'google';

  useEffect(() => {
    // Check if we have OAuth session data
    const checkSession = async () => {
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError) {
          console.error('Session error:', sessionError);
          setError('Failed to retrieve authentication session');
          return;
        }

        if (!session || !session.access_token || !session.refresh_token) {
          setError('No authentication session found. Please try logging in again.');
          setTimeout(() => navigate('/auth/login'), 3000);
          return;
        }

        // Store the session data for later use after CAPTCHA verification
        window.sessionStorage.setItem('oauth_session', JSON.stringify({
          access_token: session.access_token,
          refresh_token: session.refresh_token,
        }));
      } catch (err) {
        console.error('Error checking session:', err);
        setError('Failed to verify authentication session');
      }
    };

    checkSession();
  }, [navigate]);

  const handleCaptchaVerification = async () => {
    if (!captchaToken) {
      setError('Please complete the security check');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      // Get the stored OAuth session data
      const sessionDataStr = window.sessionStorage.getItem('oauth_session');
      if (!sessionDataStr) {
        throw new Error('No authentication session found');
      }

      const sessionData = JSON.parse(sessionDataStr);

      // Exchange Supabase tokens for our backend tokens with CAPTCHA verification
      const response = await api.post('/api/auth/oauth/callback', {
        access_token: sessionData.access_token,
        refresh_token: sessionData.refresh_token,
        captchaToken
      });

      const { user, accessToken, refreshToken } = response.data.response;

      // Log the user in with our backend tokens
      login(user, accessToken, refreshToken);

      // Clear the stored session data
      window.sessionStorage.removeItem('oauth_session');

      // Redirect to dashboard
      navigate('/dashboard');
    } catch (err: unknown) {
      console.error('OAuth callback error:', err);
      const message = (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message || (err as { message?: string })?.message;
      setError(message || 'Authentication failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetry = () => {
    navigate('/auth/login');
  };

  return (
    <div className="min-h-screen bg-gradient-cosmic text-off-white relative overflow-hidden">
      <ParticleBackground />
      
      <div className="relative z-10 min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <Logo size="xl" className="justify-center" />
          </div>

          {/* CAPTCHA Verification */}
          <div className="bg-glassmorphism rounded-2xl p-8 border border-cyber-teal/20 backdrop-blur-md">
            <h1 className="text-2xl font-bold text-center mb-6 text-glow-amethyst">Security Verification</h1>
            <p className="text-center text-off-white/70 mb-6">
              Please complete the security check to finish signing in with {provider === 'google' ? 'Google' : provider}.
            </p>

            {error && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-md mb-6">
                {error}
              </div>
            )}

            {/* CAPTCHA */}
            <div className="mb-6">
              <TurnstileCaptcha
                onTokenChange={setCaptchaToken}
              />
            </div>

            <Button
              onClick={handleCaptchaVerification}
              className="w-full bg-electric-amethyst hover:bg-electric-amethyst/90 text-white border-0 rounded-full hover-lift hover-glow mb-4"
              disabled={isLoading || !captchaToken}
            >
              {isLoading ? 'Verifying...' : 'Complete Sign In'}
            </Button>

            <Button
              onClick={handleRetry}
              variant="outline"
              className="w-full border-cyber-teal/30 text-off-white/70 hover:bg-white/10"
            >
              Cancel and Return to Login
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OAuthWithCaptchaPage;