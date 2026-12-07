import { apiClient, simulateLatency, USE_MOCK_API } from './api';
import { LoginFormValues, RegisterFormValues } from '@/lib/validations';
import { User } from '@/types';
import { DEMO_USERS } from '@/lib/mockData';

export const authService = {
  async login(values: LoginFormValues): Promise<{ user: User; token: string }> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post('/auth/login', values);
      return data;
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

  async register(values: RegisterFormValues): Promise<{ user: User; token: string }> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post('/auth/register', values);
      return data;
    }

    await simulateLatency(null, 400);
    const initials = values.name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const user: User = {
      id: `usr-${Date.now()}`,
      name: values.name,
      email: values.email,
      role: values.role,
      avatarInitials: initials || 'BL',
      department: values.department,
      status: 'active',
      lastActiveAt: new Date().toISOString(),
    };

    return {
      user,
      token: `mock-jwt-${user.role}-${Date.now()}`,
    };
  },
};
