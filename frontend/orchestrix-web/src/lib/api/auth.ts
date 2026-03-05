'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isRedirectError } from 'next/dist/client/components/redirect-error';
import type { LoginFormData, RegisterFormData } from '@/lib/schema/auth.schema';
import { authResponseSchema } from '@/lib/schema/auth.schema';

// Must be the full absolute URL to the API Gateway — never a relative path.
// A relative path like '/api/auth/...' would resolve to the Next.js server, not Spring Boot.
const API_URL = process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:8080';

const COOKIE_NAME = 'orchestrix_token';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days in seconds

// ── Shared cookie setter (Server-side httpOnly) ───────────────────────────────
async function setAuthCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,      // JS cannot read this — immune to XSS attacks
    secure: process.env.NODE_ENV === 'production', // HTTPS-only in prod
    sameSite: 'lax',    // CSRF protection
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  });
}

// ── Clear auth cookie on logout ───────────────────────────────────────────────
export async function clearAuthCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

// ── Shared types ──────────────────────────────────────────────────────────────
export type AuthActionResult =
  | { success: true }
  | { success: false; message: string };

// ── Login Server Action ───────────────────────────────────────────────────────
export async function loginAction(data: LoginFormData): Promise<AuthActionResult> {
  try {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Only send email + password. Never send extra fields the backend doesn't expect.
      body: JSON.stringify({
        email: data.email,
        password: data.password,
      }),
      cache: 'no-store',
    });

    const json: unknown = await response.json();

    if (!response.ok) {
      // Surface the exact `message` from Spring Boot's GlobalExceptionHandler
      const errorMessage =
        (json as { message?: string })?.message ??
        'Invalid credentials. Please try again.';
      return { success: false, message: errorMessage };
    }

    // Validate the response shape before touching the token
    const parsed = authResponseSchema.safeParse(json);
    if (!parsed.success) {
      console.error('[Auth] Unexpected login response shape:', json);
      return { success: false, message: 'Unexpected response from server. Please try again.' };
    }

    await setAuthCookie(parsed.data.token);

    // Role-based post-login redirect (AGENT.md §4.3)
    const redirectMap: Record<string, string> = {
      ROLE_ADMIN: '/admin/dashboard',
      ROLE_BPO: '/bpo/dashboard',
      ROLE_CUSTOMER: '/',
    };
    redirect(redirectMap[parsed.data.role] ?? '/');

  } catch (error: unknown) {
    // In Next.js 15, redirect() throws a special internal error that must re-propagate.
    if (isRedirectError(error)) throw error;

    const message =
      error instanceof Error
        ? error.message
        : 'An unexpected error occurred. Please try again.';
    return { success: false, message };
  }
}

// ── Register Server Action ────────────────────────────────────────────────────
export async function registerAction(data: RegisterFormData): Promise<AuthActionResult> {
  try {
    const response = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // confirmPassword is a UI-only concept — NEVER send it to the backend.
      // The backend RegisterRequest DTO only has { email, password }.
      body: JSON.stringify({
        email: data.email,
        password: data.password,
      }),
      cache: 'no-store',
    });

    const json: unknown = await response.json();

    if (!response.ok) {
      const errorMessage =
        (json as { message?: string })?.message ??
        'Registration failed. Please try again.';
      return { success: false, message: errorMessage };
    }

    const parsed = authResponseSchema.safeParse(json);
    if (!parsed.success) {
      console.error('[Auth] Unexpected register response shape:', json);
      return { success: false, message: 'Unexpected response from server. Please try again.' };
    }

    await setAuthCookie(parsed.data.token);

    // New users are always ROLE_CUSTOMER → redirect to storefront
    redirect('/');

  } catch (error: unknown) {
    if (isRedirectError(error)) throw error;

    const message =
      error instanceof Error
        ? error.message
        : 'An unexpected error occurred. Please try again.';
    return { success: false, message };
  }
}
