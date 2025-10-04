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

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type RegisterForm = z.infer<typeof registerSchema>;

const RegisterPage = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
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
    setIsLoading(true);
    setError('');

    try {
      console.log('Sending registration request:', data);
      const response = await api.post('/api/auth/register', data);
      console.log('Registration response:', response.data);

      // Check if response has session (no email confirmation) or just user (email confirmation required)
      if (response.data.response) {
        // No email confirmation - has session
        const { user, accessToken, refreshToken } = response.data.response;
        console.log('No email confirmation - logging in user');
        login(user, accessToken, refreshToken);
        navigate('/dashboard');
      } else {
        // Email confirmation required
        console.log('Email confirmation required - showing success message');
        setError(''); // Clear any error
        // Could show a success message or redirect to login
        navigate('/auth/login?message=check-email');
      }
    } catch (err: any) {
      console.error('Registration error:', err);
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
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
            <Link to="/" className="inline-flex items-center space-x-2">
              <div className="relative">
                <svg
                  viewBox="0 0 40 40"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-10 w-10"
                >
                  {/* Main circle background */}
                  <circle
                    cx="20"
                    cy="20"
                    r="18"
                    fill="currentColor"
                    className="text-electric-amethyst"
                  />

                  {/* Video play icon */}
                  <path
                    d="M16 12L28 20L16 28V12Z"
                    fill="white"
                  />

                  {/* AI/tech accent elements */}
                  <circle
                    cx="32"
                    cy="8"
                    r="3"
                    fill="white"
                    className="opacity-80"
                  />
                  <circle
                    cx="8"
                    cy="32"
                    r="2"
                    fill="white"
                    className="opacity-60"
                  />
                </svg>
              </div>
              <span className="text-3xl font-bold text-off-white">autovidify</span>
            </Link>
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

            <Button
              type="submit"
              className="w-full bg-electric-amethyst hover:bg-electric-amethyst/90 text-white border-0 rounded-full hover-lift hover-glow"
              disabled={isLoading}
            >
              {isLoading ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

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