// src/features/admin/api/adminProducts.ts
import { ENV, getApiGatewayUrl } from '@/lib/config/env';

const API_URL = getApiGatewayUrl();

// ==========================================
// TYPES
// ==========================================

export interface ProductResponse {
  id: string;
  name: string;
  description: string;
  brand: string;
  category: string;
  price: number;
  imageUrl: string | null;
  inStock: boolean;
  availableQuantity?: number;
}

export interface CreateProductRequest {
  name: string;
  description: string;
  brand: string;
  category: string;
  price: number;
  imageUrl: string;
  inStock: boolean;
}

export type ApiResult<T> =
  | { success: true; data: T; total?: number }
  | { success: false; message: string };

export interface GetProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  brand?: string;
}

// ==========================================
// HELPERS
// ==========================================

function getAdminHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

// ==========================================
// FETCHERS
// ==========================================

/**
 * Fetch all products — requires ADMIN role.
 * The API Gateway verifies the JWT and ADMIN role claim.
 */
export async function getAdminProducts(
  token: string,
  params?: GetProductsParams
): Promise<ApiResult<ProductResponse[]>> {
  try {
    const url = new URL(`${API_URL}/api/products`);
    
    // Add valid query parameters to URL
    if (params) {
      if (params.page !== undefined) url.searchParams.append('page', params.page.toString());
      if (params.limit !== undefined) url.searchParams.append('limit', params.limit.toString());
      if (params.search) url.searchParams.append('search', params.search);
      if (params.category) url.searchParams.append('category', params.category);
      if (params.brand) url.searchParams.append('brand', params.brand);
    }

    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: getAdminHeaders(token),
      cache: 'no-store',
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return { success: false, message: 'Access denied. Admin role required.' };
      }
      const errorData = await res.json().catch(() => ({}));
      return {
        success: false,
        message: errorData.message ?? 'Failed to fetch products.',
      };
    }

    const data: ProductResponse[] = await res.json();
    const totalCountHeader = res.headers.get('X-Total-Count');
    const total = totalCountHeader ? parseInt(totalCountHeader, 10) : undefined;
    
    return { success: true, data, total };
  } catch (error) {
    console.error('[Admin] getAdminProducts error:', error);
    return { success: false, message: 'Unable to connect to the server. Please try again.' };
  }
}

/**
 * Create a new product — requires ADMIN role.
 * Passes the Zustand token so the Gateway can verify the ADMIN claim.
 */
export async function createProduct(
  token: string,
  data: CreateProductRequest
): Promise<ApiResult<ProductResponse>> {
  try {
    const res = await fetch(`${API_URL}/api/products`, {
      method: 'POST',
      headers: getAdminHeaders(token),
      body: JSON.stringify(data),
      cache: 'no-store',
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return { success: false, message: 'Access denied. Admin role required.' };
      }
      const errorData = await res.json().catch(() => ({}));
      return {
        success: false,
        message: errorData.message ?? 'Failed to create product.',
      };
    }

    const created: ProductResponse = await res.json();
    return { success: true, data: created };
  } catch (error) {
    console.error('[Admin] createProduct error:', error);
    return { success: false, message: 'A network error occurred while creating the product.' };
  }
}

/**
 * Update an existing product — requires ADMIN role.
 */
export async function updateProduct(
  token: string,
  id: string,
  data: CreateProductRequest
): Promise<ApiResult<ProductResponse>> {
  try {
    const res = await fetch(`${API_URL}/api/products/${id}`, {
      method: 'PUT',
      headers: getAdminHeaders(token),
      body: JSON.stringify(data),
      cache: 'no-store',
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return { success: false, message: 'Access denied. Admin role required.' };
      }
      const errorData = await res.json().catch(() => ({}));
      return {
        success: false,
        message: errorData.message ?? 'Failed to update product.',
      };
    }

    // discovery-service PUT currently returns {"message": "Product updated successfully"}
    // However typically we'd return the updated object. For now we will return success.
    return { success: true, data: { ...data, id } as ProductResponse };
  } catch (error) {
    console.error('[Admin] updateProduct error:', error);
    return { success: false, message: 'A network error occurred while updating the product.' };
  }
}

/**
 * Delete a product — requires ADMIN role.
 */
export async function deleteProduct(
  token: string,
  id: string
): Promise<ApiResult<void>> {
  try {
    const res = await fetch(`${API_URL}/api/products/${id}`, {
      method: 'DELETE',
      headers: getAdminHeaders(token),
      cache: 'no-store',
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return { success: false, message: 'Access denied. Admin role required.' };
      }
      const errorData = await res.json().catch(() => ({}));
      return {
        success: false,
        message: errorData.message ?? 'Failed to delete product.',
      };
    }

    return { success: true, data: undefined };
  } catch (error) {
    console.error('[Admin] deleteProduct error:', error);
    return { success: false, message: 'A network error occurred while deleting the product.' };
  }
}

/**
 * Fetch all products with a high limit to get all categories for dropdowns.
 * Uses a high limit (10000) to ensure we get all products.
 */
export async function getAllProductsForCategories(
  token: string
): Promise<ApiResult<ProductResponse[]>> {
  try {
    const url = new URL(`${API_URL}/api/products`);
    url.searchParams.append('limit', '10000');
    url.searchParams.append('page', '1');

    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: getAdminHeaders(token),
      cache: 'no-store',
    });

    if (!res.ok) {
      return { success: false, message: 'Failed to fetch all products for categories.' };
    }

    const data: ProductResponse[] = await res.json();
    return { success: true, data };
  } catch (error) {
    console.error('[Admin] getAllProductsForCategories error:', error);
    return { success: false, message: 'Unable to fetch categories.' };
  }
}
