"use client"

import Image from "next/image";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { Product } from "../types/product.types";
import { Loader2 } from "lucide-react";

interface ProductCardProps {
  product: Product;
  stockQuantity?: number;
  isLoadingStock?: boolean;
  onAddToCart?: (product: Product) => void;
}

export function ProductCard({ product, stockQuantity, isLoadingStock, onAddToCart }: ProductCardProps) {
  const fallbackImage = `https://images.unsplash.com/photo-1491897554428-130a60dd4757?w=500&h=500&fit=crop&q=80`;
  const displayImage = product.imageUrl || fallbackImage;

  const effectiveQuantity = stockQuantity ?? product.availableQuantity;
  const isInStock = effectiveQuantity > 0;
  const isLowStock = effectiveQuantity > 0 && effectiveQuantity <= 10;

  const handleAddToCart = () => {
    if (onAddToCart && isInStock) {
      onAddToCart(product);
    }
  };

  const getStockLabel = () => {
    if (isLoadingStock) {
      return null;
    }
    if (!isInStock) {
      return "Out of Stock";
    }
    if (isLowStock) {
      return `Few only left (${effectiveQuantity})`;
    }
    return "In Stock";
  };

  const stockLabel = getStockLabel();

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-all hover:shadow-lg hover:border-primary/50 relative h-full">
      <Link href={`/products/${product.id}`} className="block relative aspect-square w-full overflow-hidden bg-muted">
        <Image 
          src={displayImage} 
          alt={product.name}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {isLoadingStock ? (
          <div className="absolute top-2 right-2 flex items-center gap-1 rounded-md bg-muted/80 px-2 py-1 backdrop-blur-md border border-border/50">
            <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
          </div>
        ) : stockLabel && (
          <div className={`absolute top-2 right-2 rounded-md px-2 py-1 text-xs font-semibold backdrop-blur-md border ${
            !isInStock 
              ? 'bg-destructive/10 text-destructive border-destructive/20' 
              : isLowStock 
                ? 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20'
                : 'bg-success/10 text-success border-success/20'
          }`}>
            {stockLabel}
          </div>
        )}
      </Link>

      <div className="flex flex-col flex-1 p-4 space-y-2">
        <div className="flex flex-col space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{product.brand}</span>
          <Link href={`/products/${product.id}`} className="font-medium text-sm md:text-base text-foreground hover:text-primary transition-colors line-clamp-2 leading-tight">
            {product.name}
          </Link>
        </div>
        
        <div className="flex flex-col space-y-3 mt-auto pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-foreground">
              ${(product.price).toFixed(2)}
            </span>
            <span className="text-xs text-muted-foreground line-through">
              ${(product.price * 1.2).toFixed(2)}
            </span>
            <span className="text-xs font-semibold text-brand-accent">
              20% off
            </span>
          </div>
          <button 
            type="button"
            disabled={!isInStock || isLoadingStock}
            onClick={handleAddToCart}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-brand-accent py-2.5 text-sm font-semibold text-white transition-all hover:bg-brand-primary active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground shadow-sm"
            aria-label="Add to cart"
          >
            <ShoppingCart className="h-4 w-4" />
            {isInStock ? 'Add to Cart' : 'Out of Stock'}
          </button>
        </div>
      </div>
    </div>
  );
}
