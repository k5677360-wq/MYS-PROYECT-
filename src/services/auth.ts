import { UserSession } from '../types';
import { apiRequest } from './api';

export const AuthService = {
  async getCurrentUser(): Promise<UserSession | null> {
    try {
      const result = await apiRequest<{ user: UserSession }>('auth/me');
      return result.user;
    } catch (error) {
      if (error instanceof Error && 'status' in error && error.status === 401) return null;
      throw error;
    }
  },

  async getSetupStatus(): Promise<{ needsSetup: boolean }> {
    return apiRequest('setup/status');
  },

  async login(username: string, password: string): Promise<UserSession> {
    const result = await apiRequest<{ user: UserSession }>('auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    return result.user;
  },

  async setup(input: { setupToken: string; username: string; name: string; password: string }): Promise<UserSession> {
    const result = await apiRequest<{ user: UserSession }>('setup', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return result.user;
  },

  async logout(): Promise<void> {
    await apiRequest('auth/logout', { method: 'POST', body: '{}' });
  },

  async recordActivity(idleMs: number, signal: AbortSignal): Promise<number> {
    const result = await apiRequest<{ idleRemainingMs: number }>('auth/activity', {
      method: 'POST', body: JSON.stringify({ idleMs }), signal,
    });
    return result.idleRemainingMs;
  },
};
