const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

// Access token lives strictly in memory (never localStorage or sessionStorage).
let inMemoryAccessToken = null;
let refreshPromise = null;

export class ApiError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR', fieldErrors = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function clearAccessToken() {
  inMemoryAccessToken = null;
}

async function parseJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function refreshAccessToken() {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    let response;
    try {
      response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
        },
      });
    } catch {
      clearAccessToken();
      throw new ApiError(
        'Unable to connect to the Connectly server. Please check your connection.',
        { status: 0, code: 'NETWORK_ERROR' }
      );
    }

    const data = await parseJsonSafe(response);
    if (!response.ok) {
      clearAccessToken();
      throw new ApiError(data?.message || 'Session expired. Please sign in again.', {
        status: response.status,
        code: data?.code || 'REFRESH_FAILED',
      });
    }

    setAccessToken(data?.accessToken || null);
    return data;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

export async function apiRequest(
  path,
  { method = 'GET', body, headers = {}, retryOnUnauthorized = true } = {}
) {
  const requestHeaders = {
    Accept: 'application/json',
    ...headers,
  };

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  if (body !== undefined && !isFormData) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (inMemoryAccessToken) {
    requestHeaders.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers: requestHeaders,
      body: body !== undefined ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to connect to Connectly right now. Please check your internet connection and try again.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  }

  const isAuthEndpoint =
    path === '/api/auth/login' ||
    path === '/api/auth/register' ||
    path === '/api/auth/refresh';

  if (response.status === 401 && retryOnUnauthorized && !isAuthEndpoint) {
    try {
      await refreshAccessToken();
      return apiRequest(path, {
        method,
        body,
        headers,
        retryOnUnauthorized: false,
      });
    } catch (refreshError) {
      throw refreshError;
    }
  }

  const data = await parseJsonSafe(response);

  if (!response.ok) {
    throw new ApiError(
      data?.message || 'Something went wrong. Please try again.',
      {
        status: response.status,
        code: data?.code || 'REQUEST_FAILED',
        fieldErrors: data?.fieldErrors || null,
      }
    );
  }

  return data;
}
