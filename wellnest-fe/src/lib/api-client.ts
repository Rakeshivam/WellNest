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

export async function downloadAuthenticatedFile(params: {
  readonly path: string;
  readonly fallbackFileName: string;
}): Promise<void> {
  const token = readStoredSession()?.accessToken;
  if (!token) {
    throw new Error('Sign in again to download protected clinical summaries.');
  }

  const normalizedPath = params.path.startsWith('/') ? params.path : `/${params.path}`;
  const res = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Download failed (${res.status}).`);
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = params.fallbackFileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
