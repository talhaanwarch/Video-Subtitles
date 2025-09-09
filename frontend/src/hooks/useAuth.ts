import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth';

export function useAuth() {
  const { user, token, hydrateUser } = useAuthStore();
  useEffect(() => {
    if (token && !user) {
      hydrateUser();
    }
  }, [token, user, hydrateUser]);
  return useAuthStore();
}


