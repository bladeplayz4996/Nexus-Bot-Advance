/**
 * Nexus — api_client.js
 *
 * Single HTTP client for the dashboard. Handles:
 *   - credentials: 'include' (session cookie)
 *   - automatic CSRF token acquisition (cached in-memory)
 *   - automatic CSRF retry on 403 csrf_failed (token rotated)
 *   - JSON request/response
 *   - structured error surface: { status, code, message, issues }
 *   - 401 treated specially (session expired)
 */

const CSRF_HEADER = 'X-CSRF-Token';
const CSRF_PATH = '/api/csrf-token';

let csrfToken = null;
let csrfPending = null;

async function fetchCsrf(force = false) {
  if (!force && csrfToken) return csrfToken;
  if (csrfPending) return csrfPending;

  csrfPending = fetch(CSRF_PATH, { credentials: 'include' })
    .then(async (res) => {
      if (!res.ok) throw new Error(`CSRF endpoint returned ${res.status}`);
      const data = await res.json();
      csrfToken = data.token;
      return csrfToken;
    })
    .finally(() => {
      csrfPending = null;
    });

  return csrfPending;
}

export class ApiError extends Error {
  constructor(status, code, message, issues = null) {
    super(message || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

async function request(method, path, body = null, opts = {}) {
  const url = path.startsWith('/api') ? path : `/api${path}`;
  const headers = { Accept: 'application/json' };
  let payload;

  if (body !== null && body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const needsCsrf = method !== 'GET' && method !== 'HEAD';
  if (needsCsrf) headers[CSRF_HEADER] = await fetchCsrf();

  let response = await fetch(url, {
    method,
    headers,
    body: payload,
    credentials: 'include',
    signal: opts.signal,
  });

  // Retry once if CSRF failed (token rotated)
  if (needsCsrf && response.status === 403) {
    const peek = await response.clone().json().catch(() => ({}));
    if (peek?.error === 'csrf_failed') {
      await fetchCsrf(true);
      headers[CSRF_HEADER] = csrfToken;
      response = await fetch(url, {
        method, headers, body: payload, credentials: 'include', signal: opts.signal,
      });
    }
  }

  // 204 No Content
  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const code = data?.error ?? 'http_error';
    const message = data?.message ?? `Request failed (${response.status})`;
    throw new ApiError(response.status, code, message, data?.issues ?? null);
  }

  // Unwrap { ok: true, data: ... }
  if (data && data.ok === true && 'data' in data) return data.data;
  return data;
}

export const api = {
  get: (path, opts) => request('GET', path, null, opts),
  post: (path, body, opts) => request('POST', path, body, opts),
  patch: (path, body, opts) => request('PATCH', path, body, opts),
  put: (path, body, opts) => request('PUT', path, body, opts),
  delete: (path, opts) => request('DELETE', path, null, opts),

  // Auth shortcuts
  getMe: () => request('GET', '/auth/me'),
  logout: () => request('POST', '/auth/logout'),
  loginUrl: () => '/api/auth/login',
};