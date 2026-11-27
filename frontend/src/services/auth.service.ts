import { api } from './api';
import { User } from '../types';

export interface AuthConfigResponse {
  googleClientId: string;
  nonce?: string;
  features: {
    phoneVerificationRequired: boolean;
    freeTierEnabled: boolean;
    devAuthEnabled?: boolean;
  };
}

export interface AuthMeResponse {
  user: User;
  csrfToken: string;
  expiresAt: string;
}

export const authService = {
  async getConfig(): Promise<AuthConfigResponse> {
    const res = await api.get<AuthConfigResponse>('/auth/config');
    return res.data;
  },

  async getMe(): Promise<AuthMeResponse> {
    const res = await api.get<AuthMeResponse>('/auth/me');
    return res.data;
  },

  async verifyGoogleOneTap(credential: string, nonce?: string): Promise<AuthMeResponse> {
    const res = await api.post<AuthMeResponse>('/auth/google', { credential, nonce });
    return res.data;
  },

  async auth0Login(token: string): Promise<AuthMeResponse> {
    const res = await api.post<AuthMeResponse>('/auth/auth0', { token });
    return res.data;
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },

  async startPhoneVerification(phone: string): Promise<{ sent: boolean; cooldownSeconds: number }> {
    const res = await api.post('/auth/phone/start', { phone });
    return res.data;
  },

  async verifyPhoneOtp(phone: string, code: string): Promise<{ verified: boolean; phoneReady: boolean }> {
    const res = await api.post('/auth/phone/verify', { phone, code });
    return res.data;
  },

  /**
   * DEVELOPMENT-ONLY: Initiates mock session bypass.
   */
  async devLogin(): Promise<AuthMeResponse> {
    const res = await api.post<AuthMeResponse>('/auth/dev-login');
    return res.data;
  }
};

