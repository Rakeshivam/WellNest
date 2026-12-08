import { createWellnestClient } from '@wellnest/contracts';
import { readStoredSession, writeStoredSession } from './auth-session';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || 'http://localhost:4000';

export const wellnestApi = createWellnestClient({
  baseUrl: API_BASE_URL,
  getAccessToken: () => readStoredSession()?.accessToken ?? null,
  onUnauthorized: () => {
    writeStoredSession(null);
  },
});
