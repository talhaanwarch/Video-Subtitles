import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getMe, logout as apiLogout } from '@/services/api';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
};

type AuthState = {
  user: AuthUser | null;
  token: string | null;
  setAuth: (token: string, user?: AuthUser | null) => void;
  hydrateUser: () => Promise<void>;
  logout: () => Promise<void>;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      setAuth: (token, user) => set({ token, user: user ?? get().user }),
      hydrateUser: async () => {
        const token = get().token;
        if (!token) return;
        try {
          const me = await getMe();
          set({ user: me.user });
        } catch {
          set({ user: null, token: null });
        }
      },
      logout: async () => {
        try { await apiLogout(); } catch {}
        set({ user: null, token: null });
      },
    }),
    {
      name: 'vs-auth',
      partialize: (state) => ({ token: state.token, user: state.user }),
    }
  )
);


