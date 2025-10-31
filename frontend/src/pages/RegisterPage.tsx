import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Eye, EyeOff } from 'lucide-react';
import { useAuthStore } from '@/store/auth';
import api from '@/lib/api';
import ParticleBackground from '@/components/ParticleBackground';
import Logo from '@/components/Logo';
import TurnstileCaptcha from '@/components/TurnstileCaptcha';
import { supabase } from '@/lib/supabase';
import { useForceDarkTheme } from '@/hooks/useForceDarkTheme';

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type RegisterForm = z.infer<typeof registerSchema>;

const RegisterPage = () => {
  useForceDarkTheme();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const navigate = useNavigate();
  const { login } = useAuthStore();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterForm) => {
    // Validate CAPTCHA
    if (!captchaToken) {
      setError('Please complete the security check');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await api.post('/api/auth/register', {
        ...data,
        captchaToken
      });

      // Check if response has session (no email confirmation) or just user (email confirmation required)
      if (response.data.response) {
        // No email confirmation - has session
        const { user, accessToken, refreshToken } = response.data.response;
        console.log('No email confirmation - logging in user');
        login(user, accessToken, refreshToken);
        navigate('/dashboard');
      } else {
        // Email confirmation required - redirect to verification page with email
        console.log('Email confirmation required - redirecting to verification page');
        setError(''); // Clear any error
        // Use email from response or fallback to form data
        const email = response.data.user?.email || data.email;
        navigate(`/auth/verify-email?email=${encodeURIComponent(email)}`);
      }
    } catch (err: unknown) {
      console.error('Registration error:', err);
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setIsLoading(true);
    setError('');

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        throw error;
      }
    } catch (err: unknown) {
      const message = (err as { message?: string })?.message;
      setError(message || 'Google sign up failed. Please try again.');
      setIsLoading(false);
    }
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

          {/* Register Form */}
          <div className="bg-glassmorphism rounded-2xl p-8 border border-cyber-teal/20 backdrop-blur-md">
            <h1 className="text-2xl font-bold text-center mb-6 text-glow-amethyst">Create Account</h1>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-md mb-6">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div>
              <label htmlFor="name" className="block text-sm font-medium mb-2 text-off-white/80">
                Full Name
              </label>
              <input
                id="name"
                type="text"
                {...register('name')}
                className="w-full px-3 py-2 bg-white/10 border border-cyber-teal/30 rounded-md focus:outline-none focus:ring-2 focus:ring-cyber-teal focus:border-transparent text-off-white placeholder-off-white/50"
                placeholder="Enter your full name"
              />
              {errors.name && (
                <p className="text-red-400 text-sm mt-1">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-2 text-off-white/80">
                Email
              </label>
              <input
                id="email"
                type="email"
                {...register('email')}
                className="w-full px-3 py-2 bg-white/10 border border-cyber-teal/30 rounded-md focus:outline-none focus:ring-2 focus:ring-cyber-teal focus:border-transparent text-off-white placeholder-off-white/50"
                placeholder="Enter your email"
              />
              {errors.email && (
                <p className="text-red-400 text-sm mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-2 text-off-white/80">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  {...register('password')}
                  className="w-full px-3 py-2 pr-10 bg-white/10 border border-cyber-teal/30 rounded-md focus:outline-none focus:ring-2 focus:ring-cyber-teal focus:border-transparent text-off-white placeholder-off-white/50"
                  placeholder="Create a password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-off-white/60" />
                  ) : (
                    <Eye className="h-5 w-5 text-off-white/60" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="text-red-400 text-sm mt-1">{errors.password.message}</p>
              )}
            </div>

            {/* CAPTCHA */}
            <div className="mb-4">
              <TurnstileCaptcha
                onTokenChange={setCaptchaToken}
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-electric-amethyst hover:bg-electric-amethyst/90 text-white border-0 rounded-full hover-lift hover-glow"
              disabled={isLoading || !captchaToken}
            >
              {isLoading ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          {/* Divider */}
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-cyber-teal/20"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-glassmorphism text-off-white/60">Or continue with</span>
            </div>
          </div>

          {/* Google Sign Up Button */}
          <Button
            type="button"
            onClick={handleGoogleSignUp}
            className="w-full bg-white/10 hover:bg-white/20 text-white border border-cyber-teal/30 rounded-full hover-lift"
            disabled={isLoading}
          >
            <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Sign up with Google
          </Button>

          <div className="mt-6 text-center">
            <p className="text-off-white/70">
              Already have an account?{' '}
              <Link to="/auth/login" className="text-cyber-teal hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};

export default RegisterPage;