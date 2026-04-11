import axios from 'axios';
import { ENV, getApiGatewayUrl } from '@/lib/config/env';

/**
 * Base Axios client for the Orchestrix API Gateway.
 * All API calls MUST use this instance — never raw fetch() in components.
 * Interceptors centralize auth header injection and error normalization.
 */
const apiClient = axios.create({
  baseURL: getApiGatewayUrl(),
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10_000, // 10 second timeout
});

// ── Request Interceptor ───────────────────────────────────────────────────────
// Attach the JWT from cookies to every outgoing request (for protected routes).
apiClient.interceptors.request.use(
  (config) => {
    // Cookie reading is only valid client-side.
    if (typeof document !== 'undefined') {
      const cookieValue = document.cookie
        .split('; ')
        .find((row) => row.startsWith('orchestrix_token='))
        ?.split('=')[1];

      if (cookieValue) {
        config.headers.Authorization = `Bearer ${cookieValue}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response Interceptor ──────────────────────────────────────────────────────
// Normalizes server errors into a consistent shape for components to consume.
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response) {
      // Surface the backend's standardized error message from GlobalExceptionHandler
      const serverMessage: string =
        (error.response.data as { message?: string })?.message ??
        'An unexpected error occurred. Please try again.';
      return Promise.reject(new Error(serverMessage));
    }
    if (axios.isAxiosError(error) && error.request) {
      return Promise.reject(
        new Error('Unable to reach the server. Please check your connection.')
      );
    }
    return Promise.reject(error);
  }
);

export default apiClient;
