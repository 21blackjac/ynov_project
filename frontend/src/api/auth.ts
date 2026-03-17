import { apiClient } from './client';

export interface User {
  id: number;
  email: string;
  name: string;
  is_admin: boolean;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface MeResponse {
  user: User;
}

export interface UpdateProfilePayload {
  name?: string;
  currentPassword?: string;
  newPassword?: string;
}

export function login(email: string, password: string) {
  return apiClient.post<AuthResponse>('/auth/login', { email, password });
}

export function adminLogin(email: string, password: string) {
  return apiClient.post<AuthResponse>('/auth/admin-login', { email, password });
}

export function register(name: string, email: string, password: string) {
  return apiClient.post<AuthResponse>('/auth/register', {
    name,
    email,
    password,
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

