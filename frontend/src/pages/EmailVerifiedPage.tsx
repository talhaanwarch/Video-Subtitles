import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Sparkles, ArrowRight, AlertCircle } from 'lucide-react';
import ParticleBackground from '@/components/ParticleBackground';
import Logo from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';

const EmailVerifiedPage = () => {
  useForceDarkTheme();
  const navigate = useNavigate();
  const [userEmail, setUserEmail] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [countdown, setCountdown] = useState<number>(3);
  
  useEffect(() => {
    let verificationCompleted = false;
    let timer: NodeJS.Timeout | null = null;
    let subscription: { unsubscribe: () => void } | null = null;
    
    const handleSuccess = async (email: string) => {
      if (verificationCompleted) return;
      verificationCompleted = true;
      
      let finalEmail = email;
      
      // If no email provided, try to get it from session
      if (!finalEmail) {
        await new Promise(resolve => setTimeout(resolve, 300));
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user?.email) {
          finalEmail = session.user.email;
        }
      }

      // Success - email is verified (even if already verified before)
      setUserEmail(finalEmail);
      setIsLoading(false);

      // Start countdown for auto-redirect
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            if (timer) clearInterval(timer);
            const emailParam = finalEmail ? `&email=${encodeURIComponent(finalEmail)}` : '';
            navigate(`/auth/login?verified=true${emailParam}`);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    };
    
    const handleVerification = async () => {
      try {
        // Check URL hash AND query params for verification type indicator
        // Supabase may use either depending on configuration
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const queryParams = new URLSearchParams(window.location.search);
        const type = hashParams.get('type') || queryParams.get('type');
        const accessToken = hashParams.get('access_token') || queryParams.get('access_token');
        
        console.log('Verification params:', { 
          type, 
          hasAccessToken: !!accessToken,
          hash: window.location.hash,
          search: window.location.search
        });
        
        // Set up auth state change listener to catch verification events
        const { data: { subscription: authSubscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
          console.log('Auth state change:', event, { hasSession: !!session, email: session?.user?.email });
          
          if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session && !verificationCompleted) {
            await handleSuccess(session.user.email || '');
          }
        });
        subscription = authSubscription;
        
        // Supabase processes hash fragments automatically via detectSessionInUrl
        // Give Supabase time to process the hash fragments and create session
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Get the session to verify email verification was successful
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        console.log('Session check:', { 
          hasSession: !!session, 
          hasUser: !!(session?.user), 
          email: session?.user?.email,
          emailConfirmed: !!session?.user?.email_confirmed_at 
        });
        
        // Check if we have a session OR if type=signup is in the URL (indicates successful verification)
        // Even if email_confirmed_at is not set, if we have type=signup and/or a session, verification succeeded
        if (type === 'signup' || (session && session.user)) {
          await handleSuccess(session?.user?.email || '');
        } else if (!verificationCompleted) {
          // If we reach here, verification failed
          if (sessionError) {
            console.error('Session error:', sessionError);
            setError('Verification failed. The link may be invalid or expired.');
          } else {
            setError('Verification failed. Please try registering again.');
          }
          setIsLoading(false);
        }
      } catch (err) {
        console.error('Verification error:', err);
        setError('An error occurred during verification. Please try again.');
        setIsLoading(false);
      }
    };

    handleVerification();
    
    // Cleanup on unmount
    return () => {
      if (timer) clearInterval(timer);
      if (subscription) subscription.unsubscribe();
    };
  }, [navigate]);

  const redirectToLogin = () => {
    const emailParam = userEmail ? `&email=${encodeURIComponent(userEmail)}` : '';
    navigate(`/auth/login?verified=true${emailParam}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-cosmic text-off-white relative overflow-hidden">
        <ParticleBackground />
        
        <div className="relative z-10 min-h-screen flex items-center justify-center px-4">
          <div className="w-full max-w-md">
            <div className="text-center mb-8">
              <Logo size="xl" className="justify-center" />
            </div>
            <div className="bg-glassmorphism rounded-2xl p-8 border border-cyber-teal/20 backdrop-blur-md text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyber-teal mx-auto mb-4"></div>
              <p className="text-off-white/80">Verifying your email...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-cosmic text-off-white relative overflow-hidden">
        <ParticleBackground />
        
        <div className="relative z-10 min-h-screen flex items-center justify-center px-4">
          <div className="w-full max-w-md">
            <div className="text-center mb-8">
              <Logo size="xl" className="justify-center" />
            </div>
            <div className="bg-glassmorphism rounded-2xl p-8 border border-red-500/20 backdrop-blur-md">
              <div className="flex justify-center mb-6">
                <AlertCircle className="h-16 w-16 text-red-400" />
              </div>
              <h1 className="text-2xl font-bold text-center mb-4 text-red-400">
                Verification Failed
              </h1>
              <p className="text-center mb-6 text-off-white/80">
                {error}
              </p>
              <div className="space-y-4">
                <Button
                  onClick={() => navigate('/auth/register')}
                  className="w-full bg-electric-amethyst hover:bg-electric-amethyst/90 text-white border-0 rounded-full hover-lift hover-glow"
                >
                  Back to Register
                </Button>
                <div className="text-center">
                  <Link
                    to="/"
                    className="text-sm text-cyber-teal hover:text-cyber-teal/80 hover:underline transition-colors"
                  >
                    Back to Home
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-cosmic text-off-white relative overflow-hidden">
      <ParticleBackground />
      
      <div className="relative z-10 min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <Logo size="xl" className="justify-center" />
          </div>

          {/* Success Card */}
          <div className="bg-glassmorphism rounded-2xl p-8 border border-cyber-teal/20 backdrop-blur-md">
            {/* Success Icon */}
            <div className="flex justify-center mb-6">
              <div className="relative">
                <div className="absolute inset-0 bg-cyber-teal/30 rounded-full blur-xl animate-pulse"></div>
                <div className="relative bg-cyber-teal/20 p-4 rounded-full border-2 border-cyber-teal">
                  <CheckCircle2 className="h-16 w-16 text-cyber-teal" />
                </div>
              </div>
            </div>

            {/* Title */}
            <h1 className="text-3xl font-bold text-center mb-4 text-glow-amethyst">
              Email Verified!
            </h1>

            {/* Welcome Message */}
            <div className="text-center mb-6 space-y-3">
              <p className="text-off-white/90 text-lg leading-relaxed">
                Welcome to our platform!
              </p>
              {userEmail && (
                <p className="text-cyber-teal font-semibold text-base break-all">
                  {userEmail}
                </p>
              )}
              <p className="text-off-white/80 text-sm leading-relaxed mt-4">
                Your email has been successfully verified. You can now sign in to your account and start using all the features.
              </p>
            </div>

            {/* Success Details */}
            <div className="bg-white/5 rounded-lg p-4 mb-6 border border-cyber-teal/10">
              <div className="space-y-3 text-sm text-off-white/80">
                <div className="flex items-center gap-3">
                  <Sparkles className="h-5 w-5 text-cyber-teal flex-shrink-0" />
                  <span>Your account is now active</span>
                </div>
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-cyber-teal flex-shrink-0" />
                  <span>You can sign in with your credentials</span>
                </div>
                <div className="flex items-center gap-3">
                  <Sparkles className="h-5 w-5 text-cyber-teal flex-shrink-0" />
                  <span>Start exploring our features</span>
                </div>
              </div>
            </div>

            {/* CTA Button */}
            <div className="space-y-4">
              <Button
                onClick={redirectToLogin}
                className="w-full bg-electric-amethyst hover:bg-electric-amethyst/90 text-white border-0 rounded-full hover-lift hover-glow"
              >
                Go to Sign In {countdown > 0 && `(${countdown})`}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>

              {/* Back to Home */}
              <div className="text-center">
                <Link
                  to="/"
                  className="text-sm text-cyber-teal hover:text-cyber-teal/80 hover:underline transition-colors"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmailVerifiedPage;

