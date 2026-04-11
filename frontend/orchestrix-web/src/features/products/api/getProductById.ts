import { Product } from "../types/product.types";
import { getApiGatewayUrl } from "@/lib/config/env";

export async function getProductById(id: string): Promise<Product | null> {
  try {
    const res = await fetch(`${getApiGatewayUrl()}/api/products/${id}`, {
      next: { revalidate: 30 }, // ISR
    });

    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`Failed to fetch product. Status: ${res.status}`);
    }

    const p = await res.json();
    
    // Map the Go/Mongo struct fields to our strict TypeScript interface
    return {
      id: p.id || p._id?.$oid || p._id || "",
      name: p.name || "",
      brand: p.brand || "",
      category: p.category || "",
      description: p.description || "",
      price: p.price || 0,
      inStock: p.inStock ?? true,
      availableQuantity: p.availableQuantity ?? p.stock ?? 0,
      imageUrl: p.imageUrl || "",
    };
  } catch (error) {
    console.error("[getProductById] API fetch error:", error);
    throw error;
  }
}
