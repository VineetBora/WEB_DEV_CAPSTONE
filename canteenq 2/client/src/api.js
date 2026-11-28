// Small wrapper around the Fetch API. It adds the access token to every request and, when
// the server says 401, tries once to get a new token pair with the refresh token.
const BASE = import.meta.env.VITE_API_URL || '/api';
const STORAGE_KEY = 'canteenq_tokens';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function readStored() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    return null;
  }
}

let tokens = readStored();

export const getAccessToken = () => tokens?.accessToken || null;
export const hasSession = () => Boolean(tokens?.refreshToken);

export function setTokens(next) {
  tokens = next;
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage can be blocked; the session then lasts until the tab closes */
  }
}

let refreshing = null;

// Returns true when we have a fresh token pair, false when the user must log in again.
export function refreshTokens() {
  if (!tokens?.refreshToken) return Promise.resolve(false);
  if (refreshing) return refreshing; // several requests failing together share one refresh

  const used = tokens.refreshToken;
  refreshing = fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: used }),
  })
    .then(async (res) => {
      if (!res.ok) throw new Error('refresh failed');
      const data = await res.json();
      setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
      return true;
    })
    .catch(() => {
      // Another browser tab may have refreshed already and saved newer tokens
      const stored = readStored();
      if (stored && stored.refreshToken !== used) {
        tokens = stored;
        return true;
      }
      setTokens(null);
      window.dispatchEvent(new Event('auth:expired'));
      return false;
    })
    .finally(() => {
      refreshing = null;
    });

  return refreshing;
}

async function request(method, path, body, canRetry = true) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (tokens?.accessToken) headers.Authorization = `Bearer ${tokens.accessToken}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  if (res.status === 401 && canRetry && !path.startsWith('/auth/') && (await refreshTokens())) {
    return request(method, path, body, false);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) throw new ApiError(data?.message || `Request failed (${res.status})`, res.status);
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  patch: (path, body = {}) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
};
