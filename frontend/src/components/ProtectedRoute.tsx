import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';

type Props = { children: React.ReactNode };

export default function ProtectedRoute({ children }: Props) {
  const { token } = useAuth();
  const location = useLocation();
  if (!token) {
    return <Navigate to="/auth/login" replace state={{ from: location }} />;
  }
  return <>{children}</>;
}


