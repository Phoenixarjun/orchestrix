/**
 * apiClient.ts — Centralized Fetch Wrapper
 *
 * All authenticated API calls should route through `secureFetch` so that:
 *   1. A mid-session 401 (expired JWT) automatically clears the auth store and
 *      redirects the user to /login — no silent stale-state, no app crash.
 *   2. A single place owns cross-cutting request concerns (logging, retries, etc.).
 *
 * Public (unauthenticated) calls such as product catalog reads may still use
 * native `fetch()` directly because they carry no auth token and cannot expire.
 */

import { useAuthStore } from '@/features/auth/store/authStore';

/**
 * Drop-in replacement for `fetch()` for authenticated requests.
 * Automatically handles 401 Unauthorized by clearing auth state and
 * redirecting to the login page.
 *
 * @param url     The request URL.
 * @param options Standard `RequestInit` options (method, headers, body, cache…).
 * @returns       The raw `Response` object — callers handle non-401 error codes.
 */
export async function secureFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const { token, user } = useAuthStore.getState();
  
  // Create a new Headers instance from existing options
  const headers = new Headers(options.headers);
  
  // Inject Bearer token if it exists and isn't already set
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  // Inject Gateway wrapper headers for direct microservice connection
  if (user?.id && !headers.has('X-User-Id')) {
    headers.set('X-User-Id', user.id);
  }
  if (user?.role && !headers.has('X-User-Role')) {
    headers.set('X-User-Role', user.role);
  }

  const securedOptions = {
    ...options,
    headers,
  };

  const response = await fetch(url, securedOptions);

  if (response.status === 401) {
    // Token has expired or was revoked mid-session.
    // Clear Zustand store *and* persisted localStorage state atomically.
    useAuthStore.getState().logout();

    if (typeof window !== 'undefined') {
      // Hard redirect — clears any in-flight React state as well.
      window.location.href = '/login';
    }
  }

  return response;
}
