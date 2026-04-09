import {
  apiClient,
  API_BASE_URL,
  getAuthToken,
  logoutApi,
} from './client';
import { parseJwtPayload } from '../utils/jwt';

export interface User {
  id: number;
  email: string;
  name: string;
  is_admin: boolean;
  privacy_consent_at?: string | null;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface MfaChallengeResponse {
  mfaRequired: true;
  mfaToken: string;
}

export type LoginResponse = AuthResponse | MfaChallengeResponse;

export interface RegisterResponse {
  user: User;
}

export interface MeResponse {
  user: User;
}

export interface UpdateProfilePayload {
  name?: string;
  currentPassword?: string;
  newPassword?: string;
  /** Required when changing password if MFA is enabled on the account. */
  mfaCode?: string;
}

export function login(email: string, password: string) {
  return apiClient.post<LoginResponse>('/auth/login', { email, password });
}

export function adminLogin(email: string, password: string) {
  return apiClient.post<LoginResponse>('/auth/admin-login', { email, password });
}

export function verifyLoginMfa(mfaToken: string, code: string) {
  return apiClient.post<AuthResponse>('/auth/login/mfa', { mfaToken, code });
}

export function verifyAdminLoginMfa(mfaToken: string, code: string) {
  return apiClient.post<AuthResponse>('/auth/admin-login/mfa', { mfaToken, code });
}

export function register(
  name: string,
  email: string,
  password: string,
  acceptPrivacyPolicy: boolean,
) {
  return apiClient.post<RegisterResponse>('/auth/register', {
    name,
    email,
    password,
    acceptPrivacyPolicy,
  });
}

export function fetchMe() {
  return apiClient.get<MeResponse>('/auth/me');
}

export function updateProfile(payload: UpdateProfilePayload) {
  return apiClient.put<MeResponse>('/auth/me', payload);
}

export interface ForgotPasswordResponse {
  message: string;
  resetToken?: string;
  resetUrl?: string;
}

export function requestPasswordReset(email: string) {
  return apiClient.post<ForgotPasswordResponse>('/auth/forgot-password', {
    email,
  });
}

export function resetPassword(token: string, password: string) {
  return apiClient.post<{ message: string }>('/auth/reset-password', {
    token,
    password,
  });
}

/** RGPD / Loi 09-08 — télécharge une copie JSON des données personnelles. */
export async function downloadMyDataExport(): Promise<void> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }
  const res = await fetch(`${API_BASE_URL}/auth/me/data-export`, {
    credentials: 'include',
    headers: { Authorization: `Bearer ${token}` },
  });
  const text = await res.text();
  if (!res.ok) {
    let err: { message?: string } = { message: 'Export failed' };
    try {
      err = JSON.parse(text);
    } catch {
      /* ignore */
    }
    if (res.status === 401 && token && err.message === 'Invalid or expired token') {
      const payload = parseJwtPayload(token);
      void logoutApi();
      window.dispatchEvent(
        new CustomEvent('auth:session-expired', {
          detail: { wasAdmin: !!payload?.is_admin },
        }),
      );
    }
    throw err;
  }
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `my-data-export.json`;
  a.rel = 'noopener';
  a.click();
  URL.revokeObjectURL(url);
}

export function deleteMyAccount(confirmEmail: string) {
  return apiClient.post<{ message: string }>('/auth/me/delete-account', {
    confirmEmail,
  });
}

export interface MfaStatusResponse {
  enabled: boolean;
}

export interface MfaSetupResponse {
  secret: string;
  otpAuthUrl: string;
}

export function getMfaStatus() {
  return apiClient.get<MfaStatusResponse>('/auth/mfa/status');
}

export function setupMfa() {
  return apiClient.post<MfaSetupResponse>('/auth/mfa/setup', {});
}

export interface MfaEnableResponse extends MfaStatusResponse {
  backupCodes: string[];
}

export function enableMfa(code: string) {
  return apiClient.post<MfaEnableResponse>('/auth/mfa/enable', { code });
}

export function disableMfa(code: string, currentPassword: string) {
  return apiClient.post<MfaStatusResponse>('/auth/mfa/disable', { code, currentPassword });
}

