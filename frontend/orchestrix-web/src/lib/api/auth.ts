'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isRedirectError } from 'next/dist/client/components/redirect-error';
import type { LoginFormData, RegisterFormData } from '@/lib/schema/auth.schema';
import { authResponseSchema } from '@/lib/schema/auth.schema';
import { ENV, getApiGatewayUrl } from '@/lib/config/env';

const API_URL = getApiGatewayUrl();

const COOKIE_NAME = 'orchestrix_token';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

async function setAuthCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  });
}

export async function clearAuthCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export type AuthActionResult =
  | { success: true; token: string; role: string }
  | { success: false; message: string };

async function parseResponse<T>(response: Response): Promise<{ ok: boolean; data?: T; error?: string }> {
  const text = await response.text();
  
  if (!text.trim()) {
    return { ok: response.ok, error: 'Empty response from server' };
  }
  
  try {
    const json = JSON.parse(text) as T;
    return { ok: response.ok, data: json };
  } catch {
    return { ok: false, error: 'Invalid JSON response' };
  }
}

export async function loginAction(data: LoginFormData): Promise<AuthActionResult> {
  try {
    const response = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: data.email,
        password: data.password,
      }),
      cache: 'no-store',
    });

    const result = await parseResponse<Record<string, unknown>>(response);

    if (!result.ok || !result.data) {
      let errorMessage = 'Invalid credentials. Please try again.';
      if (result.error) {
        errorMessage = result.error;
      } else if (result.data && 'message' in result.data) {
        errorMessage = String(result.data.message);
      }
      return { success: false, message: errorMessage };
    }

    const parsed = authResponseSchema.safeParse(result.data);
    if (!parsed.success) {
      console.error('[Auth] Unexpected login response shape:', result.data);
      return { success: false, message: 'Unexpected response from server. Please try again.' };
    }

    await setAuthCookie(parsed.data.token);
    return { success: true, token: parsed.data.token, role: parsed.data.role };

  } catch (error: unknown) {
    if (isRedirectError(error as Error)) throw error;

    const message =
      error instanceof Error
        ? error.message
        : 'An unexpected error occurred. Please try again.';
    return { success: false, message };
  }
}

export async function registerAction(data: RegisterFormData): Promise<AuthActionResult> {
  try {
    const response = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: data.email,
        password: data.password,
      }),
      cache: 'no-store',
    });

    const result = await parseResponse<Record<string, unknown>>(response);

    if (!result.ok || !result.data) {
      let errorMessage = 'Registration failed. Please try again.';
      if (result.error) {
        errorMessage = result.error;
      } else if (result.data && 'message' in result.data) {
        errorMessage = String(result.data.message);
      }
      return { success: false, message: errorMessage };
    }

    const parsed = authResponseSchema.safeParse(result.data);
    if (!parsed.success) {
      console.error('[Auth] Unexpected register response shape:', result.data);
      return { success: false, message: 'Unexpected response from server. Please try again.' };
    }

    await setAuthCookie(parsed.data.token);
    return { success: true, token: parsed.data.token, role: parsed.data.role };

  } catch (error: unknown) {
    if (isRedirectError(error as Error)) throw error;

    const message =
      error instanceof Error
        ? error.message
        : 'An unexpected error occurred. Please try again.';
    return { success: false, message };
  }
}
