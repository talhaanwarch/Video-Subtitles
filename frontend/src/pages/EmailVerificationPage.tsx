import { useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Mail, CheckCircle2, ArrowLeft } from 'lucide-react';
import ParticleBackground from '@/components/ParticleBackground';
import Logo from '@/components/Logo';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';

const EmailVerificationPage = () => {
  useForceDarkTheme();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  // Get email from URL params
  const email = searchParams.get('email') || '';

  useEffect(() => {
    // If no email provided, redirect to register page
    if (!email) {
      navigate('/auth/register');
    }
  }, [email, navigate]);

  return (
    <div className="min-h-screen bg-gradient-cosmic text-off-white relative overflow-hidden">
      <ParticleBackground />
      
      <div className="relative z-10 min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <Logo size="xl" className="justify-center" />
          </div>

          {/* Verification Card */}
          <div className="bg-glassmorphism rounded-2xl p-8 border border-cyber-teal/20 backdrop-blur-md">
            {/* Icon */}
            <div className="flex justify-center mb-6">
              <div className="relative">
                <div className="absolute inset-0 bg-cyber-teal/20 rounded-full blur-xl"></div>
                <div className="relative bg-cyber-teal/10 p-4 rounded-full border border-cyber-teal/30">
                  <Mail className="h-12 w-12 text-cyber-teal" />
                </div>
              </div>
            </div>

            {/* Title */}
            <h1 className="text-2xl font-bold text-center mb-4 text-glow-amethyst">
              Check Your Email
            </h1>

            {/* Message */}
            <div className="text-center mb-6 space-y-3">
              <p className="text-off-white/80 text-sm leading-relaxed">
                We've sent a verification link to
              </p>
              {email && (
                <p className="text-cyber-teal font-semibold text-base break-all">
                  {email}
                </p>
              )}
              <p className="text-off-white/70 text-sm leading-relaxed mt-4">
                Please click the link in the email to verify your account and complete your registration.
              </p>
            </div>

            {/* Instructions */}
            <div className="bg-white/5 rounded-lg p-4 mb-6 border border-cyber-teal/10">
              <div className="space-y-2 text-sm text-off-white/70">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-cyber-teal mt-0.5 flex-shrink-0" />
                  <span>Check your inbox (and spam folder if needed)</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-cyber-teal mt-0.5 flex-shrink-0" />
                  <span>Click the verification link in the email</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-cyber-teal mt-0.5 flex-shrink-0" />
                  <span>Return here to sign in after verification</span>
                </div>
              </div>
            </div>

            {/* Help Text */}
            <div className="mb-6">
              <p className="text-center text-sm text-off-white/60">
                Didn't receive the email? Please check your spam folder or contact support if you continue to have issues.
              </p>
            </div>

            {/* Back to Login */}
            <div className="pt-4 border-t border-cyber-teal/20">
              <Link
                to="/auth/login"
                className="flex items-center justify-center gap-2 text-sm text-cyber-teal hover:text-cyber-teal/80 hover:underline transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmailVerificationPage;

