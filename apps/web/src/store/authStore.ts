import { create } from 'zustand';
import api from '@/lib/api';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  branchId?: string;
  businessId: string;
  businessName: string;
  currency: string;
  taxRate: number;
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  loadFromStorage: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: false,

  login: async (email, password) => {
    set({ isLoading: true });
    try {
      const res = await api.post('/auth/login', { email, password });
      const { token, user } = res.data.data;
      localStorage.setItem('foodics_token', token);
      set({ token, user, isLoading: false });
    } catch (err) {
      set({ isLoading: false });
      throw err;
    }
  },

  logout: () => {
    localStorage.removeItem('foodics_token');
    set({ user: null, token: null });
    window.location.href = '/login';
  },

  loadFromStorage: async () => {
    const token = localStorage.getItem('foodics_token');
    if (!token) return;
    try {
      const res = await api.get('/auth/me');
      set({ token, user: res.data.data });
    } catch {
      localStorage.removeItem('foodics_token');
    }
  },
}));
