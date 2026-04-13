// ==========================================
// USER SERVICE API LAYER
// ==========================================

import { secureFetch } from '@/lib/api/apiClient';
import { ENV, getApiGatewayUrl } from '@/lib/config/env';

const API_BASE = `${getApiGatewayUrl()}/api/users`;

export interface CustomerProfileResponse {
  id: string;
  authId: string;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string | null;
  email: string | null;
  profileImageUrl: string | null;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

async function handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
  if (!response.ok) {
    const errorText = await response.text();
    return {
      success: false,
      message: errorText || `HTTP ${response.status}: ${response.statusText}`,
    };
  }

  try {
    const data = await response.json() as T;
    return { success: true, data };
  } catch {
    return { success: true, message: 'Response parsed as empty' };
  }
}

/**
 * Fetch customer profile by authId (which is stored as customerId on tickets)
 * This endpoint is accessible by ROLE_BPO and ROLE_ADMIN
 * GET /api/users/{authId}
 */
export async function getCustomerProfile(customerId: string): Promise<ApiResponse<CustomerProfileResponse>> {
  const response = await secureFetch(`${API_BASE}/${customerId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<CustomerProfileResponse>(response);
}
