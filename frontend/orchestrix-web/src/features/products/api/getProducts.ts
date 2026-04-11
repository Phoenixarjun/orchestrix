import { Product } from "../types/product.types";
import { getApiGatewayUrl } from "@/lib/config/env";

const API_URL = getApiGatewayUrl();

export interface ProductQueryParams {
  category?: string;
  brand?: string;
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  limit?: number;
}

export async function getProducts(params?: ProductQueryParams): Promise<Product[]> {
  try {
    const query = new URLSearchParams();
    
    if (params?.limit) query.append("limit", params.limit.toString());
    else query.append("limit", "12"); // Default limit

    if (params?.category) query.append("category", params.category);
    if (params?.brand) query.append("brand", params.brand);
    if (params?.search) query.append("search", params.search);
    if (params?.minPrice) query.append("minPrice", params.minPrice);
    if (params?.maxPrice) query.append("maxPrice", params.maxPrice);
    if (params?.sort) query.append("sort", params.sort);

    const url = `${API_URL}/api/products?${query.toString()}`;
    
    // We use next: { revalidate: 30 } so ISR caches the catalog short term 
    // but refreshes without total full rebuilds.
    const res = await fetch(url, {
      next: { revalidate: 30 },
    });

    if (!res.ok) {
      throw new Error(`Failed to fetch products. Status: ${res.status}`);
    }

    // The Go backend might return { data: [...] } or just an array [...]
    // Handle both cases gracefully
    const jsonStr = await res.json();
    const data = Array.isArray(jsonStr) ? jsonStr : (jsonStr.data || []);

    console.log(`[getProducts] Successfully returned ${data.length} products (Filters: Category=${params?.category || "ALL"}|Brand=${params?.brand || "ALL"})`);

    // Map the Go/Mongo struct fields to our strict TypeScript interface
    return data.map((p: any) => ({
      id: p.id || p._id?.$oid || p._id || "",
      name: p.name || "",
      brand: p.brand || "",
      category: p.category || "",
      description: p.description || "",
      price: p.price || 0,
      inStock: p.inStock ?? true,
      availableQuantity: p.availableQuantity ?? p.stock ?? 0,
      imageUrl: p.imageUrl || p.image_url || p.ImageURL || "",
    }));
  } catch (error) {
    console.error("[getProducts] API fetch error:", error);
    throw error; // Let the Error Boundary (error.tsx) catch this
  }
}
