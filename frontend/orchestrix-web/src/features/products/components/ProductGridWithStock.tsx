"use client"

import { useState, useEffect, useMemo } from "react";
import { Product } from "../types/product.types";
import { fetchBulkStock, isInStock } from "@/features/inventory/api/inventory.api";
import { useCartHydration } from "@/features/cart/store/cartStore";
import { useToast } from "@/components/toast/ToastProvider";
import { ProductCard } from "./ProductCard";

interface ProductGridWithStockProps {
  products: Product[];
}

export function ProductGridWithStock({ products }: ProductGridWithStockProps) {
  const [stockMap, setStockMap] = useState<Map<string, number>>(new Map());
  const [isLoading, setIsLoading] = useState(false);
  const { addItem, isAuthenticated, token, syncWithBackend } = useCartHydration();
  const { showToast } = useToast();

  const productIds = useMemo(() => products.map(p => p.id), [products]);

  useEffect(() => {
    const loadStock = async () => {
      if (productIds.length === 0) return;

      setIsLoading(true);

      try {
        const result = await fetchBulkStock(productIds);
        if (result.success && result.stockMap.size > 0) {
          setStockMap(result.stockMap);
        } else {
          const fallbackMap = new Map<string, number>();
          products.forEach(p => {
            fallbackMap.set(p.id, p.availableQuantity ?? (p.inStock ? 10 : 0));
          });
          setStockMap(fallbackMap);
        }
      } catch {
        const fallbackMap = new Map<string, number>();
        products.forEach(p => {
          fallbackMap.set(p.id, p.availableQuantity ?? (p.inStock ? 10 : 0));
        });
        setStockMap(fallbackMap);
      } finally {
        setIsLoading(false);
      }
    };

    loadStock();
  }, [productIds, products]);

  const handleAddToCart = async (product: Product) => {
    const quantity = isInStock(stockMap, product.id) ? 1 : 0;
    if (quantity <= 0) return;

    addItem(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
      },
      quantity
    );

    showToast(`${product.name} added to cart`);

    if (isAuthenticated && token) {
      await syncWithBackend(token);
    }
  };

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 border border-dashed border-border rounded-xl bg-bg-surface">
        <p className="text-muted-foreground text-lg">
          No products found. The catalog is currently empty.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {products.map((product) => (
        <ProductCard 
          key={product.id} 
          product={product}
          stockQuantity={stockMap.get(product.id)}
          isLoadingStock={isLoading && !stockMap.has(product.id)}
          onAddToCart={handleAddToCart}
        />
      ))}
    </div>
  );
}
