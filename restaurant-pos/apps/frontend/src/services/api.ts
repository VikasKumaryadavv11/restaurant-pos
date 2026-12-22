import axios from 'axios';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();

// Use Vite's development proxy by default. Production deployments set
// VITE_API_URL to the publicly reachable backend API, including `/api/v1`.
export const apiBaseUrl = configuredApiUrl
  ? configuredApiUrl.replace(/\/$/, '')
  : '/api/v1';

export function assetUrl(assetPath: string) {
  if (!assetPath || /^https?:\/\//i.test(assetPath)) return assetPath;
  if (!/^https?:\/\//i.test(apiBaseUrl)) return assetPath;

  const backendOrigin = new URL(apiBaseUrl).origin;
  return `${backendOrigin}${assetPath.startsWith('/') ? assetPath : `/${assetPath}`}`;
}

export const api = axios.create({
  baseURL: apiBaseUrl,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

let refreshRequest: Promise<{ accessToken: string; refreshToken: string }> | null = null;

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Clear expired credentials. Route changes are handled by the application so
// an API error cannot cause a reload loop when authentication is disabled.
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config as (typeof error.config & { _authRetry?: boolean }) | undefined;
    const requestUrl = String(original?.url ?? '');
    const authEndpoint = /\/auth\/(login|refresh|register)(?:\?|$)/.test(requestUrl);

    if (error.response?.status !== 401 || !original || original._authRetry || authEndpoint) {
      return Promise.reject(error);
    }

    const storedRefreshToken = localStorage.getItem('refreshToken');
    if (!storedRefreshToken) {
      localStorage.removeItem('accessToken');
      window.dispatchEvent(new Event('auth:expired'));
      return Promise.reject(error);
    }

    original._authRetry = true;
    try {
      refreshRequest ??= axios
        .post(`${apiBaseUrl}/auth/refresh`, { refreshToken: storedRefreshToken })
        .then((response) => response.data.data as { accessToken: string; refreshToken: string })
        .finally(() => { refreshRequest = null; });

      const tokens = await refreshRequest;
      localStorage.setItem('accessToken', tokens.accessToken);
      localStorage.setItem('refreshToken', tokens.refreshToken);
      original.headers = original.headers ?? {};
      original.headers.Authorization = `Bearer ${tokens.accessToken}`;
      return api(original);
    } catch (refreshError) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      window.dispatchEvent(new Event('auth:expired'));
      return Promise.reject(refreshError);
    }
  }
);
