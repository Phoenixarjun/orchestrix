const API_URL = process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:8000';

function getHeaders(token: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
}

export async function updateItemQuantityBackend(
  token: string,
  productId: string,
  quantity: number
): Promise<boolean> {
  try {
    const res = await fetch(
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
    const res = await fetch(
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
    const res = await fetch(`${API_URL}/api/cart`, {
      method: 'DELETE',
      headers: getHeaders(token),
    });
    return res.ok || res.status === 204;
  } catch (error) {
    console.error('[CartAPI] clearCart error:', error);
    return false;
  }
}
