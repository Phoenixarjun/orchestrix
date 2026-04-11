import { Product } from "../types/product.types";
import { getApiGatewayUrl } from "@/lib/config/env";

interface RawProduct {
  id?: string;
  _id?: { $oid?: string } | string;
  name?: string;
  brand?: string;
  category?: string;
  description?: string;
  price?: number;
  inStock?: boolean;
  availableQuantity?: number;
  stock?: number;
  imageUrl?: string;
  image_url?: string;
  ImageURL?: string;
}

export async function fetchProductsByIds(ids: string[]): Promise<Map<string, Product>> {
  const productMap = new Map<string, Product>();
  
  if (!ids || ids.length === 0) {
    return productMap;
  }

  try {
    const uniqueIds = [...new Set(ids)];
    
    const response = await fetch(
      `${getApiGatewayUrl()}/api/products?ids=${uniqueIds.join(',')}&limit=100`,
      { cache: 'no-store' }
    );

    if (!response.ok) {
      console.warn('[fetchProductsByIds] Failed to fetch products:', response.status);
      return productMap;
    }

    const data = await response.json();
    const rawProducts: RawProduct[] = Array.isArray(data) ? data : (data.data || []);

    for (const p of rawProducts) {
      const id = p.id || (p._id && typeof p._id === 'object' ? p._id.$oid : p._id) || "";
      productMap.set(id, {
        id,
        name: p.name || "",
        brand: p.brand || "",
        category: p.category || "",
        description: p.description || "",
        price: p.price || 0,
        inStock: p.inStock ?? true,
        availableQuantity: p.availableQuantity ?? p.stock ?? 0,
        imageUrl: p.imageUrl || p.image_url || p.ImageURL || "",
      });
    }

    return productMap;
  } catch (error) {
    console.error('[fetchProductsByIds] Error:', error);
    return productMap;
  }
}
