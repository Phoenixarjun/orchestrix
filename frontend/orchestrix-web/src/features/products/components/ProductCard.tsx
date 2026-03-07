"use client"

import Image from "next/image";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { Product } from "../types/product.types";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  // Use a beautifully generic 'empty box/placeholder' Unsplash image
  const fallbackImage = `https://images.unsplash.com/photo-1491897554428-130a60dd4757?w=500&h=500&fit=crop&q=80`;
  const displayImage = product.imageUrl || fallbackImage;

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-all hover:shadow-lg hover:border-primary/50 relative h-full">
      {/* Image Container with strict aspect ratio and LCP optimization priorities */}
      <Link href={`/products/${product.id}`} className="block relative aspect-square w-full overflow-hidden bg-muted">
        <Image 
          src={displayImage} 
          alt={product.name}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {/* Simple Stock Indicator overlay */}
        {product.inStock ? (
          <div className="absolute top-2 right-2 rounded-md bg-success/10 px-2 py-1 text-xs font-semibold text-success backdrop-blur-md border border-success/20">
            In Stock
          </div>
        ) : (
          <div className="absolute top-2 right-2 rounded-md bg-destructive/10 px-2 py-1 text-xs font-semibold text-destructive backdrop-blur-md border border-destructive/20">
            Out of Stock
          </div>
        )}
      </Link>

      {/* Content */}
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
            disabled={!product.inStock}
            onClick={() => alert(`Added ${product.name} to cart!`)}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-brand-accent py-2.5 text-sm font-semibold text-white transition-all hover:bg-brand-primary active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground shadow-sm"
            aria-label="Add to cart"
          >
            <ShoppingCart className="h-4 w-4" />
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
}
