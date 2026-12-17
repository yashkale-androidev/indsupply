
import { ApiError } from './errors.js';
import { mockHandler } from './mock.js';

const BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

const LIVE_CATALOG = import.meta.env.VITE_LIVE_CATALOG === 'true';

let TOKEN_KEY = 'indsupply_token';

// Separate token storage for customer and staff portals.
export const setTokenKey = (key) => {
  TOKEN_KEY = key;
};

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/**
 * Central HTTP request handler.
 *
 * Hybrid development mode:
 * Products and categories -> Django REST API
 * Pending modules -> Mock backend
 */
async function request(method, path, { params, body } = {}) {
  const token = tokenStore.get();

  // Identify live catalog endpoints.
  const isLiveCatalog =
  LIVE_CATALOG &&
  method === 'GET' &&
  /^\/(products(\/\d+)?|categories|brands)\/?$/.test(path);

  // Keep pending modules on the mock backend.
  if (USE_MOCK && !isLiveCatalog) {
    return mockHandler(method, path, {
      params: params || {},
      body: body || {},
      token,
    });
  }

  // Add trailing slash for Django catalog endpoints.
  if (isLiveCatalog) {
    path = path.replace(/\/$/, '') + '/';
  }

  // Do not send mock authentication tokens to Django.
  const realToken = USE_MOCK ? null : token;

  // Remove empty query parameters.
  const clean = Object.entries(params || {}).filter(
    ([, v]) => v !== undefined && v !== null && v !== ''
  );

  const qs = clean.length
    ? `?${new URLSearchParams(clean)}`
    : '';

  let res;

  try {
    res = await fetch(`${BASE}${path}${qs}`, {
      method,
      headers: {
        ...(body !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(realToken
          ? { Authorization: `Bearer ${realToken}` }
          : {}),
      },
      body: body !== undefined
        ? JSON.stringify(body)
        : undefined,
    });
  } catch {
    throw new ApiError(
      'Cannot reach the server. Check your connection and try again.'
    );
  }

  // Parse API response.
  const data =
    res.status === 204
      ? null
      : await res.json().catch(() => null);

  // Handle API errors.
  if (!res.ok) {
    if (res.status === 401 && realToken) {
      tokenStore.clear();
      window.dispatchEvent(new Event('auth:expired'));
    }

    throw new ApiError(
      data?.message ||
      data?.detail ||
      `Request failed (${res.status})`,
      res.status,
      data?.errors || null
    );
  }

  return data;
}

// Export reusable HTTP methods.
export const http = {
  get: (path, params) =>
    request('GET', path, { params }),

  post: (path, body) =>
    request('POST', path, { body }),

  put: (path, body) =>
    request('PUT', path, { body }),

  patch: (path, body) =>
    request('PATCH', path, { body }),

  delete: (path) =>
    request('DELETE', path),
};
