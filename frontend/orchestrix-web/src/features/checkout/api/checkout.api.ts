import { ENV, getApiGatewayUrl } from '@/lib/config/env';

const API_URL = getApiGatewayUrl();

export interface AddressResponse {
  id: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
}

export interface WalletResponse {
  userId: string;
  balance: number;
  currency: string;
}

export interface CheckoutOrderResponse {
  id: string;
  customerId: string;
  status: string;
  totalAmount: number;
  items: Array<{
    productId: string;
    quantity: number;
    priceAtPurchase: number;
  }>;
  createdAt: string;
}

export interface CheckoutResult {
  success: boolean;
  order?: CheckoutOrderResponse;
  message?: string;
}

export interface CheckoutError {
  success: false;
  message: string;
  code?: string;
}

export interface FundRequestResponse {
  id: string;
  customerId: string;
  requestedAmount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
}

function getHeaders(token: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
}

export async function fetchUserAddresses(token: string): Promise<AddressResponse[]> {
  try {
    const res = await fetch(`${API_URL}/api/users/addresses`, {
      method: 'GET',
      headers: getHeaders(token),
      cache: 'no-store',
    });

    if (!res.ok) {
      console.error('[CheckoutAPI] Failed to fetch addresses:', res.status);
      return [];
    }

    const data = await res.json();
    return Array.isArray(data) ? data : data.addresses || [];
  } catch (error) {
    console.error('[CheckoutAPI] Error fetching addresses:', error);
    return [];
  }
}

export async function fetchWalletBalance(token: string, userId: string): Promise<WalletResponse | null> {
  try {
    const res = await fetch(`${API_URL}/api/wallets/${userId}`, {
      method: 'GET',
      headers: getHeaders(token),
      cache: 'no-store',
    });

    if (!res.ok) {
      console.error('[CheckoutAPI] Failed to fetch wallet balance:', res.status);
      return null;
    }

    return await res.json();
  } catch (error) {
    console.error('[CheckoutAPI] Error fetching wallet balance:', error);
    return null;
  }
}

export interface CheckoutPayload {
  addressId: string;
}

export async function submitCheckout(
  token: string,
  idempotencyKey: string,
  payload: CheckoutPayload
): Promise<CheckoutResult> {
  try {
    const res = await fetch(`${API_URL}/api/orders/checkout`, {
      method: 'POST',
      headers: {
        ...getHeaders(token),
        'X-Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    if (!res.ok) {
      let errorMessage = 'Checkout failed. Please try again.';
      
      try {
        const errorData = await res.json();
        errorMessage = errorData.message || errorMessage;
      } catch {
        // Use default message
      }

      return {
        success: false,
        message: errorMessage,
      };
    }

    const order: CheckoutOrderResponse = await res.json();
    return {
      success: true,
      order,
    };
  } catch (error) {
    console.error('[CheckoutAPI] Checkout error:', error);
    return {
      success: false,
      message: 'Unable to process checkout. Please check your connection.',
    };
  }
}

export function generateIdempotencyKey(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
}

export async function createFundRequest(
  token: string,
  requestedAmount: number
): Promise<FundRequestResponse | null> {
  try {
    const res = await fetch(`${API_URL}/api/wallets/requests`, {
      method: 'POST',
      headers: {
        ...getHeaders(token),
      },
      body: JSON.stringify({ requestedAmount }),
      cache: 'no-store',
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({ error: 'Failed to create fund request' }));
      console.error('[CheckoutAPI] Failed to create fund request:', error);
      return null;
    }

    const data = await res.json();
    return {
      ...data,
      requestedAmount: Number(data.requestedAmount),
    };
  } catch (error) {
    console.error('[CheckoutAPI] Error creating fund request:', error);
    return null;
  }
}

export async function fetchPendingFundRequests(token: string): Promise<FundRequestResponse[]> {
  try {
    const res = await fetch(`${API_URL}/api/wallets/requests/pending`, {
      method: 'GET',
      headers: getHeaders(token),
      cache: 'no-store',
    });

    if (!res.ok) {
      console.error('[CheckoutAPI] Failed to fetch pending fund requests:', res.status);
      return [];
    }

    const data = await res.json();
    return (Array.isArray(data) ? data : []).map((item: FundRequestResponse) => ({
      ...item,
      requestedAmount: Number(item.requestedAmount),
    }));
  } catch (error) {
    console.error('[CheckoutAPI] Error fetching pending fund requests:', error);
    return [];
  }
}

export async function approveFundRequest(
  token: string,
  requestId: string,
  approvedAmount?: number
): Promise<FundRequestResponse | null> {
  try {
    const url = approvedAmount
      ? `${API_URL}/api/wallets/requests/${requestId}/approve?approvedAmount=${approvedAmount}`
      : `${API_URL}/api/wallets/requests/${requestId}/approve`;

    const res = await fetch(url, {
      method: 'PUT',
      headers: getHeaders(token),
      cache: 'no-store',
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({ error: 'Failed to approve fund request' }));
      console.error('[CheckoutAPI] Failed to approve fund request:', error);
      return null;
    }

    const data = await res.json();
    return {
      ...data,
      requestedAmount: Number(data.requestedAmount),
    };
  } catch (error) {
    console.error('[CheckoutAPI] Error approving fund request:', error);
    return null;
  }
}

export async function rejectFundRequest(
  token: string,
  requestId: string
): Promise<FundRequestResponse | null> {
  try {
    const res = await fetch(`${API_URL}/api/wallets/requests/${requestId}/reject`, {
      method: 'PUT',
      headers: getHeaders(token),
      cache: 'no-store',
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({ error: 'Failed to reject fund request' }));
      console.error('[CheckoutAPI] Failed to reject fund request:', error);
      return null;
    }

    const data = await res.json();
    return {
      ...data,
      requestedAmount: Number(data.requestedAmount),
    };
  } catch (error) {
    console.error('[CheckoutAPI] Error rejecting fund request:', error);
    return null;
  }
}
