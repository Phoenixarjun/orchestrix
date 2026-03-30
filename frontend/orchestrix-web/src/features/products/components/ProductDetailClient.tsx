"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ShoppingCart, Zap, ShieldCheck, Truck, Minus, Plus, Loader2 } from "lucide-react";
import { Product } from "@/features/products/types/product.types";
import { useCartHydration } from "@/features/cart/store/cartStore";
import { useToast } from "@/components/toast/ToastProvider";
import { Button } from "@/components/ui/Button";
import { EngagementBar } from "@/features/engagement/components/EngagementBar";
import { CommentSection } from "@/features/engagement/components/CommentSection";

interface ProductDetailClientProps {
  product: Product;
}

interface StockResponse {
  productId: string;
  quantity: number;
}

export function ProductDetailClient({ product }: ProductDetailClientProps) {
  const router = useRouter();
  const { addItem, isAuthenticated, token, syncWithBackend } = useCartHydration();
  const { showToast } = useToast();
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [availableQuantity, setAvailableQuantity] = useState(product.availableQuantity);
  const [isLoadingStock, setIsLoadingStock] = useState(true);

  const maxQuantity = Math.min(availableQuantity, 10);
  const isOutOfStock = availableQuantity === 0;

  useEffect(() => {
    const fetchRealTimeStock = async () => {
      setIsLoadingStock(true);
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:8000'}/api/inventory/${product.id}`
        );
        if (response.ok) {
          const data: StockResponse = await response.json();
          setAvailableQuantity(data.quantity);
        }
      } catch (error) {
        console.error("[ProductDetail] Failed to fetch stock:", error);
      } finally {
        setIsLoadingStock(false);
      }
    };

    fetchRealTimeStock();
  }, [product.id]);

  useEffect(() => {
    if (quantity > maxQuantity) {
      setQuantity(Math.max(1, maxQuantity));
    }
  }, [maxQuantity, quantity]);

  const handleQuantityChange = (newQuantity: number) => {
    if (newQuantity >= 1 && newQuantity <= maxQuantity) {
      setQuantity(newQuantity);
    }
  };

  const handleAddToCart = async () => {
    setIsAdding(true);
    addItem(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
      },
      quantity
    );

    showToast(`${quantity} item${quantity > 1 ? "s" : ""} added to cart`);

    if (isAuthenticated && token) {
      await syncWithBackend(token);
    }

    setIsAdding(false);
  };

  const handleBuyNow = async () => {
    addItem(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
      },
      quantity
    );

    if (isAuthenticated && token) {
      await syncWithBackend(token);
    }

    router.push("/checkout");
  };

  const fallbackImage = `https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&h=800&fit=crop`;
  const displayImage = product.imageUrl || fallbackImage;

  return (
    <div className="flex flex-col min-h-screen bg-bg-surface">
      <main className="flex-1 w-full max-w-screen-xl mx-auto px-4 md:px-8 py-8 md:py-12">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-16">
          <div className="w-full md:w-1/2 flex flex-col items-center">
            <div className="relative w-full aspect-square max-w-lg rounded-2xl overflow-hidden border border-border bg-muted shadow-sm group">
              <Image
                src={displayImage}
                alt={product.name}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="w-full max-w-lg mt-4">
              <EngagementBar productId={product.id} />
            </div>
          </div>

          <div className="w-full md:w-1/2 flex flex-col space-y-8">
            <div className="space-y-4">
              <span className="text-sm font-bold uppercase tracking-widest text-brand-primary">
                {product.brand}
              </span>
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
                {product.name}
              </h1>

              <div className="flex items-center gap-4 flex-wrap">
                {isLoadingStock ? (
                  <span className="inline-flex items-center gap-2 rounded-full bg-muted/50 px-3 py-1 text-sm font-medium text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Checking stock...
                  </span>
                ) : isOutOfStock ? (
                  <span className="inline-flex items-center rounded-full bg-destructive/15 px-3 py-1 text-sm font-semibold text-destructive">
                    Out of Stock
                  </span>
                ) : availableQuantity <= 10 ? (
                  <span className="inline-flex items-center rounded-full bg-yellow-500/15 px-3 py-1 text-sm font-semibold text-yellow-600">
                    Few only left ({availableQuantity})
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-success/15 px-3 py-1 text-sm font-semibold text-success">
                    In Stock
                  </span>
                )}
                <span className="text-sm text-muted-foreground">
                  Category: {product.category}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-baseline gap-4">
                <span className="text-4xl font-black text-foreground">
                  ${(product.price).toFixed(2)}
                </span>
                <span className="text-lg text-muted-foreground line-through">
                  ${(product.price * 1.2).toFixed(2)}
                </span>
              </div>
              <p className="text-sm font-medium text-brand-accent">
                Inclusive of all taxes
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="font-semibold text-lg text-foreground">Description</h3>
              <p className="text-muted-foreground leading-relaxed">
                {product.description}
              </p>
            </div>

            {!isLoadingStock && !isOutOfStock && (
              <div className="space-y-3">
                <label className="text-sm font-semibold text-foreground">
                  Quantity
                </label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleQuantityChange(quantity - 1)}
                    disabled={quantity <= 1}
                    className="flex items-center justify-center w-10 h-10 rounded-lg border border-border bg-muted hover:bg-muted/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    value={quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      if (!isNaN(val)) {
                        handleQuantityChange(val);
                      }
                    }}
                    min={1}
                    max={maxQuantity}
                    className="w-16 h-10 rounded-lg border border-border bg-background text-center text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-brand-accent"
                  />
                  <button
                    onClick={() => handleQuantityChange(quantity + 1)}
                    disabled={quantity >= maxQuantity}
                    className="flex items-center justify-center w-10 h-10 rounded-lg border border-border bg-muted hover:bg-muted/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <span className="text-sm text-muted-foreground">
                    Max: {maxQuantity}
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-4 pt-4 border-t border-border">
              <Button
                size="lg"
                className="w-full sm:w-1/2 h-14 text-base font-bold bg-muted text-foreground hover:bg-muted/80 shadow-none border border-border disabled:opacity-50"
                disabled={isLoadingStock || isOutOfStock || isAdding}
                onClick={handleAddToCart}
              >
                <ShoppingCart className="mr-2 h-5 w-5" />
                {isAdding ? "Adding..." : "Add to Cart"}
              </Button>
              <Button
                size="lg"
                className="w-full sm:w-1/2 h-14 text-base font-bold bg-brand-accent text-white hover:bg-brand-primary transition-all shadow-md disabled:opacity-50"
                disabled={isLoadingStock || isOutOfStock}
                onClick={handleBuyNow}
              >
                <Zap className="mr-2 h-5 w-5" />
                Buy Now
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-6 mt-6">
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <div className="p-2 rounded-full bg-elevated border border-border">
                  <ShieldCheck className="h-4 w-4 text-brand-primary" />
                </div>
                1 Year Warranty
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <div className="p-2 rounded-full bg-elevated border border-border">
                  <Truck className="h-4 w-4 text-brand-primary" />
                </div>
                Free Delivery
              </div>
            </div>
          </div>
        </div>

        {/* User Generated Content Thread */}
        <div className="mt-16 border-t border-border pt-8">
          <CommentSection productId={product.id} />
        </div>
      </main>
    </div>
  );
}
