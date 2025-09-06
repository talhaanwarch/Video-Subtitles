import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import Navbar from '@/components/Navbar';
import { register as apiRegister } from '@/services/api';
import { useAuthStore } from '@/store/auth';

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
});

type FormValues = z.infer<typeof schema>;

export default function Register() {
  const navigate = useNavigate();
  const { token } = useAuthStore();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (token) navigate('/dashboard', { replace: true });
  }, [token, navigate]);

  const onSubmit = async (values: FormValues) => {
    try {
      await apiRegister(values.name, values.email, values.password);
      alert('Registration successful. Please login.');
      navigate('/auth/login');
    } catch (e: any) {
      alert(e?.response?.data?.message || 'Registration failed');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-zinc-900">
      <Navbar />
      <main className="container-narrow py-12">
        <div className="mx-auto max-w-md">
          <h2 className="text-2xl font-semibold">Create your account</h2>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4 card">
            <div>
              <label className="label">Name</label>
              <input className="input" {...register('name')} />
              {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>}
            </div>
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
            <button className="btn w-full" type="submit" disabled={isSubmitting}>Create account</button>
            <p className="text-center text-sm text-gray-600 dark:text-gray-300">
              Already have an account? <Link className="text-brand hover:underline" to="/auth/login">Login</Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}


