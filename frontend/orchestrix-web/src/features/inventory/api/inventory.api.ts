import { secureFetch } from '@/lib/api/apiClient';
import { ENV, getApiGatewayUrl } from '@/lib/config/env';

const API_BASE_URL = getApiGatewayUrl();

export interface StockResponse {
  productId: string;
  quantity: number;
}

export interface BulkStockResponse {
  [productId: string]: number;
}

export interface StockResult {
  success: boolean;
  quantity: number;
  error?: string;
}

export interface BulkStockResult {
  success: boolean;
  stockMap: Map<string, number>;
  error?: string;
}

export interface UpdateStockResult {
  success: boolean;
  productId: string;
  quantity: number;
  error?: string;
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries = 2,
  delay = 1000
): Promise<Response> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await secureFetch(url, options);
      if (response.ok || attempt === retries) {
        return response;
      }
      if (response.status >= 500 && attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, delay * (attempt + 1)));
        continue;
      }
      return response;
    } catch (error) {
      lastError = error as Error;
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, delay * (attempt + 1)));
      }
    }
  }

  throw lastError || new Error('Fetch failed after retries');
}

export async function fetchStockById(productId: string): Promise<StockResult> {
  try {
    const response = await fetchWithRetry(
      `${API_BASE_URL}/api/inventory/${encodeURIComponent(productId)}`,
      {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
      }
    );

    if (!response.ok) {
      console.error(`[InventoryAPI] Failed to fetch stock for ${productId}: ${response.status}`);
      return { success: false, quantity: 0, error: `HTTP ${response.status}` };
    }

    const data: StockResponse = await response.json();
    return { success: true, quantity: data.quantity ?? 0 };
  } catch (error) {
    console.error(`[InventoryAPI] Network error fetching stock for ${productId}:`, error);
    return { success: false, quantity: 0, error: 'Network error' };
  }
}

export async function fetchBulkStock(productIds: string[]): Promise<BulkStockResult> {
  if (!productIds || productIds.length === 0) {
    return { success: true, stockMap: new Map() };
  }

  const idsToFetch = productIds.length > 100 ? productIds.slice(0, 100) : productIds;

  if (idsToFetch.length === 0) {
    return { success: true, stockMap: new Map() };
  }

  try {
    const productIdsParam = idsToFetch.join(',');
    const response = await fetchWithRetry(
      `${API_BASE_URL}/api/inventory/bulk?productIds=${encodeURIComponent(productIdsParam)}`,
      {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
      }
    );

    if (!response.ok) {
      console.error(`[InventoryAPI] Bulk stock fetch failed: ${response.status}`);
      return { success: false, stockMap: new Map(), error: `HTTP ${response.status}` };
    }

    const data: BulkStockResponse = await response.json();
    const stockMap = new Map<string, number>(Object.entries(data));

    return { success: true, stockMap };
  } catch (error) {
    console.error('[InventoryAPI] Network error in bulk stock fetch:', error);
    return { success: false, stockMap: new Map(), error: 'Network error' };
  }
}

export function getStockQuantity(stockMap: Map<string, number>, productId: string): number {
  return stockMap.get(productId) ?? 0;
}

export function isInStock(stockMap: Map<string, number>, productId: string): boolean {
  return getStockQuantity(stockMap, productId) > 0;
}

export async function updateInventoryStock(
  productId: string,
  quantity: number,
  token?: string
): Promise<UpdateStockResult> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await secureFetch(
      `${API_BASE_URL}/api/inventory/admin/${encodeURIComponent(productId)}?quantity=${quantity}`,
      {
        method: 'PUT',
        headers,
        cache: 'no-store',
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error(`[InventoryAPI] Failed to update stock for ${productId}: ${response.status}`, errorData);
      return { 
        success: false, 
        productId, 
        quantity, 
        error: errorData.error || errorData.message || `HTTP ${response.status}` 
      };
    }

    const data = await response.json();
    return { 
      success: true, 
      productId: data.productId || productId, 
      quantity: data.quantity ?? quantity 
    };
  } catch (error) {
    console.error(`[InventoryAPI] Network error updating stock for ${productId}:`, error);
    return { success: false, productId, quantity, error: 'Network error' };
  }
}
