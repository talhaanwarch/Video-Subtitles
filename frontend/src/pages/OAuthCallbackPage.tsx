import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth';
import ParticleBackground from '@/components/ParticleBackground';
import Logo from '@/components/Logo';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';

const OAuthCallbackPage = () => {
  useForceDarkTheme();
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { login } = useAuthStore();

  useEffect(() => {
    const handleCallback = async () => {
      try {
        // For OAuth callbacks, we need to get the session differently
        // The session should be available after the OAuth redirect
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
          console.error('Session error:', sessionError);
          throw sessionError;
        }

        if (!session || !session.access_token || !session.refresh_token) {
          console.error('No session or tokens found:', { session, sessionError });
          setError('No session found. Please try logging in again.');
          setTimeout(() => navigate('/auth/login'), 3000);
          return;
        }

        // Store the OAuth session data for the CAPTCHA verification page
        window.sessionStorage.setItem('oauth_session', JSON.stringify({
          access_token: session.access_token,
          refresh_token: session.refresh_token,
        }));

        // Redirect to CAPTCHA verification page
        const urlParams = new URLSearchParams(window.location.search);
        const provider = urlParams.get('provider') || 'google';
        navigate(`/auth/oauth-captcha?provider=${provider}`);
      } catch (err: unknown) {
        console.error('OAuth callback error:', err);
        const error = err as { message?: string; response?: { data?: { message?: string }; status?: number } };
        console.error('Error details:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status
        });
        setError(error.response?.data?.message || error.message || 'Authentication failed. Please try again.');
        setTimeout(() => navigate('/auth/login'), 3000);
      }
    };

    handleCallback();
  }, [navigate, login]);

  return (
    <div className="min-h-screen bg-gradient-cosmic text-off-white relative overflow-hidden">
      <ParticleBackground />
      
      <div className="relative z-10 min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <Logo size="xl" className="justify-center" />
          </div>

          {/* Status */}
          <div className="bg-glassmorphism rounded-2xl p-8 border border-cyber-teal/20 backdrop-blur-md text-center">
            {error ? (
              <>
                <div className="mb-4">
                  <svg
                    className="mx-auto h-12 w-12 text-red-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                </div>
                <h2 className="text-xl font-bold mb-2 text-red-400">Authentication Failed</h2>
                <p className="text-off-white/70 mb-4">{error}</p>
                <p className="text-sm text-off-white/50">Redirecting to login...</p>
              </>
            ) : (
              <>
                <div className="mb-4">
                  <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-cyber-teal"></div>
                </div>
                <h2 className="text-xl font-bold mb-2 text-glow-amethyst">Completing Sign In</h2>
                <p className="text-off-white/70">Please wait while we log you in...</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OAuthCallbackPage;

