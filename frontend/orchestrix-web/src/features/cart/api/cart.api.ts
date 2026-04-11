import { secureFetch } from '@/lib/api/apiClient';
import { ENV, getApiGatewayUrl } from '@/lib/config/env';

const API_URL = getApiGatewayUrl();

// ─── Request Types ────────────────────────────────────────────────────────────

export interface CartItemPayload {
  productId: string;
  quantity: number;
}

export interface SyncCartPayload {
  items: CartItemPayload[];
  guestId: string | null;
}

// ─── Shared Header Builder ────────────────────────────────────────────────────

function getHeaders(token: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
}

// ─── Mutation Helpers ─────────────────────────────────────────────────────────

export async function updateItemQuantityBackend(
  token: string,
  productId: string,
  quantity: number
): Promise<boolean> {
  try {
    const res = await secureFetch(
      `${API_URL}/api/cart/items/${encodeURIComponent(productId)}?quantity=${quantity}`,
      {
        method: 'PUT',
        headers: getHeaders(token),
      }
    );
    return res.ok || res.status === 200;
  } catch (error) {
    console.error('[CartAPI] updateItemQuantity error:', error);
    return false;
  }
}

export async function removeItemBackend(
  token: string,
  productId: string
): Promise<boolean> {
  try {
    const res = await secureFetch(
      `${API_URL}/api/cart/items/${encodeURIComponent(productId)}`,
      {
        method: 'DELETE',
        headers: getHeaders(token),
      }
    );
    return res.ok || res.status === 204;
  } catch (error) {
    console.error('[CartAPI] removeItem error:', error);
    return false;
  }
}

export async function clearCartBackend(token: string): Promise<boolean> {
  try {
    const res = await secureFetch(`${API_URL}/api/cart`, {
      method: 'DELETE',
      headers: getHeaders(token),
    });
    return res.ok || res.status === 204;
  } catch (error) {
    console.error('[CartAPI] clearCart error:', error);
    return false;
  }
}

// ─── Sync / Merge / Fetch (Previously inline in cartStore.ts) ─────────────────

/**
 * Syncs the current local cart state (including guest ID) to the backend.
 * Called on login or when the user is already authenticated and mutates cart.
 */
export async function syncCartBackend(
  token: string,
  payload: SyncCartPayload
): Promise<boolean> {
  try {
    const res = await secureFetch(`${API_URL}/api/cart`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify(payload),
    });
    if (res.ok) return true;
    console.warn('[CartAPI] syncCart failed with status:', res.status);
    return false;
  } catch (error) {
    console.warn('[CartAPI] syncCart error:', error);
    return false;
  }
}

/**
 * Merges a guest cart into the authenticated user's cart.
 * Called once immediately after login if guest cart is non-empty.
 */
export async function mergeCartBackend(
  token: string,
  guestItems: CartItemPayload[]
): Promise<boolean> {
  if (!guestItems || guestItems.length === 0) return false;
  try {
    const res = await secureFetch(`${API_URL}/api/cart/merge`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify({ items: guestItems }),
    });
    if (res.ok) return true;
    return false;
  } catch (error) {
    console.warn('[CartAPI] mergeCart error:', error);
    return false;
  }
}

/**
 * Fetches the full cart state from the backend for an authenticated user.
 * Returns raw backend items (productId → quantity map) for enrichment.
 */
export async function fetchCartBackend(
  token: string
): Promise<Record<string, number> | null> {
  try {
    const res = await secureFetch(`${API_URL}/api/cart`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      return (data.items ?? {}) as Record<string, number>;
    }
    console.warn('[CartAPI] fetchCart failed with status:', res.status);
    return null;
  } catch (error) {
    console.warn('[CartAPI] fetchCart error:', error);
    return null;
  }
}
