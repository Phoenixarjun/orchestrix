import { secureFetch } from '@/lib/api/apiClient';
import { AdminUserResponse, PaginatedResponse, UpdateRoleRequest, UpdateStatusRequest } from './admin.types';
import { ENV, getApiGatewayUrl } from '@/lib/config/env';

const API_URL = getApiGatewayUrl();

export const adminApi = {
  getUsers: async (
    role: string,
    search: string = '',
    page: number = 0,
    size: number = 20
  ): Promise<PaginatedResponse<AdminUserResponse>> => {
    const params = new URLSearchParams({
      role,
      page: page.toString(),
      size: size.toString(),
    });

    if (search.trim()) {
      params.append('search', search.trim());
    }

    const response = await secureFetch(`${API_URL}/api/auth/admin/users?${params.toString()}`);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.message || `Failed to fetch users: ${response.statusText}`);
    }

    return response.json();
  },

  updateUserRole: async (id: string, request: UpdateRoleRequest): Promise<void> => {
    const response = await secureFetch(`${API_URL}/api/auth/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.message || `Failed to update user role: ${response.statusText}`);
    }
  },

  updateUserStatus: async (id: string, request: UpdateStatusRequest): Promise<void> => {
    const response = await secureFetch(`${API_URL}/api/auth/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.message || `Failed to update user status: ${response.statusText}`);
    }
  },
};
