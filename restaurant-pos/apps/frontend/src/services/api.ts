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
    if (error.response?.status === 401) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
    }
    return Promise.reject(error);
  }
);
