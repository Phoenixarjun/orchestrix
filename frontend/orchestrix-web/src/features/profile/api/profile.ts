// src/features/profile/api/profile.ts

// Must be the full absolute URL to the API Gateway
import { ENV, getApiGatewayUrl } from '@/lib/config/env';

const API_URL = getApiGatewayUrl();

// ==========================================
// TYPES
// ==========================================

export interface AddressResponse {
  id: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
}

export interface UserProfileResponse {
  id: string;
  authId: string;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string | null;
  profileImageUrl: string | null;
  addresses: AddressResponse[];
}

export interface UpdateProfileRequest {
  firstName: string;
  lastName: string;
  phoneNumber?: string | null;
  profileImageUrl?: string | null;
}

export interface AddressRequest {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
}

export type ApiResult<T> = 
  | { success: true; data: T }
  | { success: false; message: string };

// ==========================================
// FETCHERS
// ==========================================

/**
 * Helper to construct standard headers with Bearer token
 */
function getHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
}

/**
 * Fetch the user's complete profile and addresses
 */
export async function getProfile(token: string): Promise<ApiResult<UserProfileResponse>> {
  try {
    const url = `${API_URL}/api/users/profile`;
    
    const res = await fetch(url, {
      method: 'GET',
      headers: getHeaders(token),
      cache: 'no-store'
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return { success: false, message: 'Unauthorized. Please log in again.' };
      }
      
      try {
        const errorData = await res.json();
        return { success: false, message: errorData.message || 'Failed to fetch profile data.' };
      } catch {
        return { success: false, message: 'Failed to fetch profile data.' };
      }
    }

    const data: UserProfileResponse = await res.json();
    return { success: true, data };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('Profile API Error:', error);
    return { success: false, message: 'Unable to connect to the server. Please try again.' };
  }
}

/**
 * Update the user's personal information
 */
export async function updateProfile(token: string, data: UpdateProfileRequest): Promise<ApiResult<UserProfileResponse>> {
  try {
    const res = await fetch(`${API_URL}/api/users/profile`, {
      method: 'PUT',
      headers: getHeaders(token),
      body: JSON.stringify(data),
      cache: 'no-store'
    });

    if (!res.ok) {
      const errorJson = await res.json().catch(() => ({}));
      return { success: false, message: errorJson.message || 'Failed to update profile.' };
    }

    const updatedData: UserProfileResponse = await res.json();
    return { success: true, data: updatedData };
  } catch (error) {
    console.error('updateProfile Error:', error);
    return { success: false, message: 'A network error occurred while updating your profile.' };
  }
}

/**
 * Add a new address to the user's profile
 */
export async function addAddress(token: string, data: AddressRequest): Promise<ApiResult<AddressResponse>> {
  try {
    const res = await fetch(`${API_URL}/api/users/addresses`, {
      method: 'POST',
      headers: getHeaders(token),
      body: JSON.stringify(data),
      cache: 'no-store'
    });

    if (!res.ok) {
      const errorJson = await res.json().catch(() => ({}));
      return { success: false, message: errorJson.message || 'Failed to add address.' };
    }

    const newAddress: AddressResponse = await res.json();
    return { success: true, data: newAddress };
  } catch (error) {
    console.error('addAddress Error:', error);
    return { success: false, message: 'A network error occurred while adding the address.' };
  }
}

/**
 * Update an existing address in the user's profile
 */
export async function updateAddress(token: string, addressId: string, data: AddressRequest): Promise<ApiResult<AddressResponse>> {
  try {
    const res = await fetch(`${API_URL}/api/users/addresses/${addressId}`, {
      method: 'PUT',
      headers: getHeaders(token),
      body: JSON.stringify(data),
      cache: 'no-store'
    });

    if (!res.ok) {
      const errorJson = await res.json().catch(() => ({}));
      return { success: false, message: errorJson.message || 'Failed to update address.' };
    }

    const updatedAddress: AddressResponse = await res.json();
    return { success: true, data: updatedAddress };
  } catch (error) {
    console.error('updateAddress Error:', error);
    return { success: false, message: 'A network error occurred while updating the address.' };
  }
}

/**
 * Delete a specific address from the user's profile
 */
export async function deleteAddress(token: string, addressId: string): Promise<ApiResult<void>> {
  try {
    const res = await fetch(`${API_URL}/api/users/addresses/${addressId}`, {
      method: 'DELETE',
      headers: getHeaders(token),
      cache: 'no-store'
    });

    if (!res.ok) {
      const errorJson = await res.json().catch(() => ({}));
      return { success: false, message: errorJson.message || 'Failed to delete address.' };
    }

    return { success: true, data: undefined };
  } catch (error) {
    console.error('deleteAddress Error:', error);
    return { success: false, message: 'A network error occurred while deleting the address.' };
  }
}
