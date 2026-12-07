import React, { createContext, useContext, useState } from 'react';
import { LoginFormValues, RegisterFormValues } from '@/lib/validations';
import { authService } from '@/services/supportService';
import { User } from '@/types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (values: LoginFormValues) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  register: (values: RegisterFormValues) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('basket_lane_user');
    if (!saved) return null;
    try {
      return JSON.parse(saved) as User;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState<string | null>(() => localStorage.getItem('basket_lane_token'));

  const login = async (values: LoginFormValues) => {
    const res = await authService.login(values);
    setUser(res.user);
    setToken(res.token);
    localStorage.setItem('basket_lane_user', JSON.stringify(res.user));
    localStorage.setItem('basket_lane_token', res.token);
  };

  const loginWithGoogle = async (credential: string) => {
    const res = await authService.loginWithGoogle(credential);
    setUser(res.user);
    setToken(res.token);
    localStorage.setItem('basket_lane_user', JSON.stringify(res.user));
    localStorage.setItem('basket_lane_token', res.token);
  };

  const register = async (values: RegisterFormValues) => {
    const res = await authService.register(values);
    setUser(res.user);
    setToken(res.token);
    localStorage.setItem('basket_lane_user', JSON.stringify(res.user));
    localStorage.setItem('basket_lane_token', res.token);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('basket_lane_user');
    localStorage.removeItem('basket_lane_token');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        login,
        loginWithGoogle,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
