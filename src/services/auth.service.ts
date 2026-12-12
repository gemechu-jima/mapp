import type { AuthResponse, RegisterRequest } from '@/types/auth';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';

export async function loginUser(
  phoneNumber: string,
  activationCode?: string,
  password?: string,
) {
  const normalized = phoneNumber.trim();
  if (!normalized) {
    throw new Error('Phone number is required');
  }

  const payload: {
    phoneNumber: string;
    activationCode?: string;
    password?: string;
  } = {
    phoneNumber: normalized,
  };

  if (activationCode && activationCode.trim()) {
    payload.activationCode = activationCode.trim();
  }
  if (password && password.trim()) {
    payload.password = password;
  }

  const response = await api.post('/users/login', payload);
  return response.data;
}
export async function registerUser(data: RegisterRequest): Promise<AuthResponse> {
  const response = await api.post<AuthResponse>('/users/register', data);
  return response.data;
}
export async function registerUserSMS(data: RegisterRequest): Promise<AuthResponse> {
  const response = await api.post<AuthResponse>('/users/register-sms', data);
  return response.data;
}
export async function requestPasswordReset(phoneNumber: string) {
  const response = await api.post('/users/forgot-password', { phoneNumber });
  return response.data;
}

export async function resetPassword(payload: {
    identifier: string;
    code: string;
    newPassword: string;
}) {
  const response = await api.post('/users/reset-password', payload);
  return response.data;
}

// SecureStore (encrypted) on phones; AsyncStorage on web, where SecureStore does not exist
export const authStorage = {
  get: (key: string) =>
    Platform.OS === 'web' ? AsyncStorage.getItem(key) : SecureStore.getItemAsync(key),
  set: (key: string, value: string) =>
    Platform.OS === 'web' ? AsyncStorage.setItem(key, value) : SecureStore.setItemAsync(key, value),
  remove: (key: string) =>
    Platform.OS === 'web' ? AsyncStorage.removeItem(key) : SecureStore.deleteItemAsync(key),
};