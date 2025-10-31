import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';
import ParticleBackground from '@/components/ParticleBackground';
import Logo from '@/components/Logo';
import { Button } from '@/components/ui/button';

const EmailVerifiedPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [userEmail, setUserEmail] = useState<string>('');
  
  useEffect(() => {
    // Get email from URL params if available
    const email = searchParams.get('email') || '';
    setUserEmail(email);
  }, [searchParams]);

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
                onClick={() => navigate('/auth/login')}
                className="w-full bg-electric-amethyst hover:bg-electric-amethyst/90 text-white border-0 rounded-full hover-lift hover-glow"
              >
                Go to Sign In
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

