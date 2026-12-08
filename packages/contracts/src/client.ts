import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from './schema.js';

export type { paths } from './schema.js';

export interface WellnestClientConfig {
  readonly baseUrl: string;
  readonly getAccessToken?: () => Promise<string | null> | string | null;
  readonly onUnauthorized?: () => void | Promise<void>;
}

export class WellnestApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;

  constructor(params: { status: number; code: string; message: string; requestId?: string }) {
    super(params.message);
    this.name = 'WellnestApiError';
    this.status = params.status;
    this.code = params.code;
    this.requestId = params.requestId;
  }
}

export function createWellnestClient(config: WellnestClientConfig) {
  const client = createClient<paths>({
    baseUrl: config.baseUrl.replace(/\/+$/, ''),
    headers: {
      Accept: 'application/json',
    },
  });

  const authAndTraceMiddleware: Middleware = {
    async onRequest({ request }) {
      if (config.getAccessToken) {
        const token = await config.getAccessToken();
        if (token) {
          request.headers.set('Authorization', `Bearer ${token}`);
        }
      }
      const webCrypto = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
      if (!request.headers.has('X-Request-Id') && webCrypto?.randomUUID) {
        request.headers.set('X-Request-Id', webCrypto.randomUUID());
      }
      return request;
    },
    async onResponse({ response }) {
      if (response.status === 401 && config.onUnauthorized) {
        await config.onUnauthorized();
      }
      return response;
    },
  };

  client.use(authAndTraceMiddleware);
  return client;
}
