import { create } from 'zustand';
import { User } from '../types';
import { authService } from '../services/auth.service';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  csrfToken: string | null;
  setUser: (user: User | null, csrfToken?: string) => void;
  checkAuth: () => Promise<void>;
  devLogin: () => Promise<void>;
  auth0Login: (token: string) => Promise<void>;
  logout: () => Promise<void>;
}


export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  csrfToken: null,

  setUser: (user, csrfToken) =>
    set({
      user,
      isAuthenticated: Boolean(user),
      csrfToken: csrfToken || null,
      isLoading: false
    }),

  checkAuth: async () => {
    try {
      set({ isLoading: true });
      const data = await authService.getMe();
      set({
        user: data.user,
        isAuthenticated: true,
        csrfToken: data.csrfToken,
        isLoading: false
      });
    } catch {
      set({
        user: null,
        isAuthenticated: false,
        csrfToken: null,
        isLoading: false
      });
    }
  },

  devLogin: async () => {
    set({ isLoading: true });
    try {
      const data = await authService.devLogin();
      set({
        user: data.user,
        isAuthenticated: true,
        csrfToken: data.csrfToken,
        isLoading: false
      });
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  auth0Login: async (token: string) => {
    set({ isLoading: true });
    try {
      const data = await authService.auth0Login(token);
      set({
        user: data.user,
        isAuthenticated: true,
        csrfToken: data.csrfToken,
        isLoading: false
      });
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  logout: async () => {
    try {
      await authService.logout();
    } finally {
      set({
        user: null,
        isAuthenticated: false,
        csrfToken: null,
        isLoading: false
      });
    }
  }
}));
