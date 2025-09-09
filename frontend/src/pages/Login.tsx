import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import Navbar from '@/components/Navbar';
import { login as apiLogin } from '@/services/api';
import { useAuthStore } from '@/store/auth';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

type FormValues = z.infer<typeof schema>;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation() as any;
  const { token, setAuth } = useAuthStore();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (token) navigate('/dashboard', { replace: true });
  }, [token, navigate]);

  const onSubmit = async (values: FormValues) => {
    try {
      const res = await apiLogin(values.email, values.password);
      const { accessToken, user } = res.response;
      setAuth(accessToken, user);
      const redirectTo = location.state?.from?.pathname || '/dashboard';
      navigate(redirectTo, { replace: true });
    } catch (e: any) {
      alert(e?.response?.data?.message || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-900">
      <Navbar />
      <main className="container-narrow py-12">
        <div className="mx-auto max-w-md">
          <h2 className="text-2xl font-semibold">Login</h2>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4 card">
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" {...register('email')} />
              {errors.email && <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label">Password</label>
              <input className="input" type="password" {...register('password')} />
              {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>}
            </div>
            <button className="btn w-full" type="submit" disabled={isSubmitting}>Sign in</button>
            <p className="text-center text-sm text-gray-600 dark:text-gray-300">
              No account? <Link className="text-brand hover:underline" to="/auth/register">Register</Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}


