import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
// Mock mode is opt-in via env; real backend API is the default
export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API === 'true';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('basket_lane_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Expired/invalid session → clear credentials and bounce to login
    if (error?.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('basket_lane_token');
      localStorage.removeItem('basket_lane_user');
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.assign('/login');
      }
    }
    const message = !error?.response
      ? 'Cannot reach the Basket Lane API. Confirm the backend is running on port 5000.'
      : error?.response?.data?.message ||
        error?.message ||
        'An unexpected network error occurred.';
    return Promise.reject(new Error(message));
  }
);

export function simulateLatency<T>(data: T, ms = 220): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(data), ms));
}
