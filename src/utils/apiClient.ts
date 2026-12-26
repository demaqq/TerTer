import { IS_STATIC_DEMO } from './staticDemo';
import { NETWORK_ERROR_EN, localizeServerError } from './serverErrors';

/** A non-2xx API reply; `status` lets callers react to specific cases such as 409. */
export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type AuthTokenProvider = () => Promise<string | null>;

let authTokenProvider: AuthTokenProvider | null = null;

export function setAuthTokenProvider(provider: AuthTokenProvider | null): void {
  authTokenProvider = provider;
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (authTokenProvider) {
    try {
      const token = await authTokenProvider();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    } catch {
      // Proceed without bearer token if Firebase token retrieval fails; server handles optional/required auth.
    }
  }

  if (IS_STATIC_DEMO && url.startsWith('/api/')) {
    const { handleLocalApi } = await import('../demo/localApi');
    const local = await handleLocalApi(url, options);
    const localData = local.body as any;
    if (local.status >= 400) {
      throw new ApiError(localizeServerError((localData && typeof localData.error === 'string' && localData.error) || `Request failed (${local.status})`), local.status);
    }
    return localData as T;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (err) {
    // Aborted requests keep their own error so callers can ignore them.
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new Error(localizeServerError(NETWORK_ERROR_EN));
  }

  const text = await response.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${response.status})`;
    throw new ApiError(localizeServerError(message), response.status);
  }

  return data as T;
}
