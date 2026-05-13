// Tiny REST client used by every tool. Centralises base URL + auth header.

const DEFAULT_BASE = 'https://api.foldo.dev';

export interface ClientConfig {
  baseUrl: string;
  token: string;
}

export function loadClientConfig(): ClientConfig {
  const baseUrl = (process.env.FOLDO_API_URL ?? DEFAULT_BASE).replace(/\/+$/, '');
  const token = process.env.FOLDO_TOKEN ?? '';
  if (!token) {
    throw new Error(
      'FOLDO_TOKEN env var is required. Mint one at https://foldo.dev/settings → API tokens (or for now copy localStorage["foldo:token"] from a logged-in browser tab).',
    );
  }
  return { baseUrl, token };
}

export class FoldoApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(`Foldo API ${status} (${code}): ${message}`);
    this.status = status;
    this.code = code;
  }
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}

export async function foldoFetch<T>(
  config: ClientConfig,
  path: string,
  opts: ApiOptions = {},
): Promise<T> {
  const url = `${config.baseUrl}${path.startsWith('/') ? path : '/' + path}`;
  const res = await fetch(url, {
    method: opts.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${config.token}`,
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    let code = 'UNKNOWN';
    let message = `${res.status} ${res.statusText}`;
    try {
      const body = (await res.json()) as { error?: string; code?: string };
      code = body.code ?? code;
      message = body.error ?? message;
    } catch {
      // ignore — keep the default message
    }
    throw new FoldoApiError(res.status, code, message);
  }
  return (await res.json()) as T;
}
