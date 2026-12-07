import { apiClient, simulateLatency, USE_MOCK_API } from './api';
import { LoginFormValues, RegisterFormValues } from '@/lib/validations';
import { User } from '@/types';
import { DEMO_USERS } from '@/lib/mockData';
import { mapUser } from './backendApi';

interface BackendAuthResponse {
  success: boolean;
  data: { user: { id: string; name: string; email: string; role: 'admin' | 'agent' | 'customer'; department?: string; status?: string; lastActiveAt?: string | null }; token: string };
}

function decodeGoogleCredential(credential: string): { email?: string; name?: string } {
  try {
    const part = credential.split('.')[1];
    if (!part) return {};
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    const payload = JSON.parse(json) as { email?: string; name?: string };
    return { email: payload.email, name: payload.name };
  } catch {
    return {};
  }
}

function initials(name: string): string {
  return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase() || 'U';
}

function toFrontendUser(u: { id: string; name: string; email: string; role: string; department?: string; status?: string; lastActiveAt?: string | null }): User {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: (u.role === 'customer' ? 'agent' : u.role) as User['role'],
    avatarInitials: initials(u.name),
    department: u.department ?? '',
    status: (u.status as User['status']) ?? 'active',
    lastActiveAt: u.lastActiveAt ?? new Date().toISOString(),
  };
}

export const authService = {
  async login(values: LoginFormValues): Promise<{ user: User; token: string }> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<BackendAuthResponse>('/auth/login', {
        email: values.email,
        password: values.password,
      });
      return { user: toFrontendUser(data.data.user), token: data.data.token };
    }

    await simulateLatency(null, 350);
    const matched = DEMO_USERS.find((u) => u.email.toLowerCase() === values.email.toLowerCase());
    const user: User = matched
      ? { ...matched, role: values.role, lastActiveAt: new Date().toISOString() }
      : {
          id: `usr-${Date.now()}`,
          name: values.email
            .split('@')[0]
            .replace(/[._]/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase()),
          email: values.email,
          role: values.role,
          avatarInitials: values.email.slice(0, 2).toUpperCase(),
          department: values.role === 'admin' ? 'AI Operations' : 'Customer Support',
          status: 'active',
          lastActiveAt: new Date().toISOString(),
        };

    return {
      user,
      token: `mock-jwt-${user.role}-${Date.now()}`,
    };
  },

  async loginWithGoogle(credential: string): Promise<{ user: User; token: string }> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<BackendAuthResponse>('/auth/google', { credential });
      return { user: toFrontendUser(data.data.user), token: data.data.token };
    }

    await simulateLatency(null, 350);
    const profile = decodeGoogleCredential(credential);
    const email = profile.email || 'google.user@gmail.com';
    const name = profile.name || email.split('@')[0];
    const matched = DEMO_USERS.find((u) => u.email.toLowerCase() === email.toLowerCase());
    const user: User = matched
      ? { ...matched, lastActiveAt: new Date().toISOString() }
      : {
          id: `usr-google-${Date.now()}`,
          name,
          email,
          role: 'agent',
          avatarInitials: initials(name),
          department: 'Customer Support',
          status: 'active',
          lastActiveAt: new Date().toISOString(),
        };
    return { user, token: `mock-jwt-google-${Date.now()}` };
  },

  async register(values: RegisterFormValues): Promise<{ user: User; token: string }> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<BackendAuthResponse>('/auth/register', {
        name: values.name,
        email: values.email,
        password: values.password,
        role: values.role === 'admin' ? 'agent' : values.role,
        department: values.department,
      });
      return { user: toFrontendUser(data.data.user), token: data.data.token };
    }

    await simulateLatency(null, 400);
    const user: User = {
      id: `usr-${Date.now()}`,
      name: values.name,
      email: values.email,
      role: values.role,
      avatarInitials: initials(values.name) || 'BL',
      department: values.department,
      status: 'active',
      lastActiveAt: new Date().toISOString(),
    };

    return {
      user,
      token: `mock-jwt-${user.role}-${Date.now()}`,
    };
  },

  async logout(): Promise<void> {
    if (!USE_MOCK_API) {
      try {
        await apiClient.post('/auth/logout');
      } catch {
        // Stateless JWT — local cleanup is sufficient
      }
    }
  },

  async me(): Promise<User | null> {
    if (USE_MOCK_API) return null;
    try {
      const { data } = await apiClient.get<{ data: Parameters<typeof mapUser>[0] }>('/auth/me');
      return mapUser({ ...data.data, id: data.data.id });
    } catch {
      return null;
    }
  },
};
