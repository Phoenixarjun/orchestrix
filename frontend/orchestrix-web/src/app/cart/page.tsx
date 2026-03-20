'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Minus, Plus, Trash2, ArrowLeft, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useCartHydration } from '@/features/cart/store/cartStore';
import { useToast } from '@/components/toast/ToastProvider';
import { Button } from '@/components/ui/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CartItem {
  productId: string;
  name?: string;
  price?: number;
  quantity: number;
  imageUrl?: string;
}

export default function CartPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const {
    items,
    subtotal,
    totalItems,
    updateQuantity,
    removeItem,
    clearCart,
    syncWithBackend,
    isAuthenticated,
    token,
    isHydrated,
  } = useCartHydration();

  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showClearDialog, setShowClearDialog] = useState(false);

  const validItems = items.filter((item): item is CartItem => {
    if (!item.name || item.price === undefined || item.price === 0) {
      console.warn(`[Cart] Removing unavailable product: ${item.productId}`);
      return false;
    }
    return true;
  });

  const unavailableCount = items.length - validItems.length;

  const TAX_RATE = 0.08;
  const estimatedTax = subtotal * TAX_RATE;
  const finalTotal = subtotal + estimatedTax;

  const handleQuantityChange = async (productId: string, currentQuantity: number, delta: number) => {
    const newQuantity = currentQuantity + delta;
    if (newQuantity >= 1) {
      const success = await updateQuantity(productId, newQuantity);
      if (!success) {
        showToast('Failed to update quantity. Please try again.', 'error');
      }
    }
  };

  const handleRemoveItem = async (productId: string) => {
    const success = await removeItem(productId);
    if (!success) {
      showToast('Failed to remove item. Please try again.', 'error');
    }
  };

  const handleClearCart = () => {
    setShowClearDialog(true);
  };

  const confirmClearCart = async () => {
    const success = await clearCart();
    if (!success) {
      showToast('Failed to clear cart. Please try again.', 'error');
      setShowClearDialog(false);
      return;
    }
    setShowClearDialog(false);
  };

  const handleProceedToBuy = async () => {
    if (!isHydrated) return;

    if (!isAuthenticated) {
      router.push('/login?redirect=/cart');
      return;
    }

    setIsProcessing(true);

    try {
      if (token) {
        await syncWithBackend(token);
      }

      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        router.push('/checkout');
      }, 1000);
    } catch (error) {
      console.error('[Cart] Checkout error:', error);
      setIsProcessing(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="flex flex-col min-h-screen bg-bg-surface">
        <main className="flex-1 w-full max-w-screen-xl mx-auto px-4 md:px-8 py-8">
          <div className="flex items-center justify-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
          </div>
        </main>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col min-h-screen bg-bg-surface">
        <main className="flex-1 w-full max-w-screen-xl mx-auto px-4 md:px-8 py-8">
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
            <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center mb-6">
              <ShoppingCart className="h-12 w-12 text-muted-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-2">Your cart is empty</h1>
            <p className="text-muted-foreground mb-6 max-w-md">
              Looks like you haven&apos;t added any items to your cart yet. Start shopping to fill it up!
            </p>
            <Button asChild className="bg-brand-accent hover:bg-brand-primary">
              <Link href="/products">
                <ShoppingCart className="mr-2 h-4 w-4" />
                Start Shopping
              </Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-bg-surface">
      <main className="flex-1 w-full max-w-screen-xl mx-auto px-4 md:px-8 py-8">
        <div className="flex items-center gap-4 mb-8">
          <Link 
            href="/products" 
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Continue Shopping
          </Link>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            Shopping Cart
          </h1>
          <span className="text-sm text-muted-foreground">
            ({totalItems} {totalItems === 1 ? 'item' : 'items'})
          </span>
        </div>

        {unavailableCount > 0 && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-800">
                {unavailableCount} {unavailableCount === 1 ? 'product is' : 'products are'} unavailable
              </p>
              <p className="text-sm text-amber-700 mt-1">
                Some items in your cart may have been removed from the catalog and will not be included in your order.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-8">
          <div className="flex-1">
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="hidden md:grid md:grid-cols-12 gap-4 px-6 py-3 bg-muted/50 border-b border-border text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <div className="col-span-6">Product</div>
                <div className="col-span-2 text-center">Price</div>
                <div className="col-span-2 text-center">Quantity</div>
                <div className="col-span-2 text-right">Total</div>
              </div>

              <div className="divide-y divide-border">
                {validItems.map((item) => (
                  <div key={item.productId} className="p-4 md:p-6">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="col-span-1 md:col-span-6 flex gap-4">
                        <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-muted border border-border flex-shrink-0">
                          {item.imageUrl ? (
                            <Image
                              src={item.imageUrl}
                              alt={item.name || 'Product'}
                              fill
                              className="object-cover"
                              sizes="80px"
                            />
                          ) : (
                            <div className="flex items-center justify-center w-full h-full">
                              <ShoppingCart className="h-6 w-6 text-muted-foreground/50" />
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col justify-center min-w-0">
                          <h3 className="font-medium text-foreground truncate">{item.name || 'Unknown Product'}</h3>
                          <p className="text-sm text-muted-foreground mt-1">
                            ${(item.price ?? 0).toFixed(2)} each
                          </p>
                        </div>
                      </div>

                      <div className="col-span-1 md:col-span-2 text-center py-2 md:py-0">
                        <span className="md:hidden text-xs text-muted-foreground mr-2">Price:</span>
                        <span className="text-foreground font-medium">
                          ${(item.price ?? 0).toFixed(2)}
                        </span>
                      </div>

                      <div className="col-span-1 md:col-span-2 py-2 md:py-0">
                        <div className="flex items-center justify-center md:justify-start gap-2">
                          <button
                            onClick={() => handleQuantityChange(item.productId, item.quantity, -1)}
                            disabled={item.quantity <= 1}
                            className="flex items-center justify-center w-8 h-8 rounded-md border border-border bg-muted hover:bg-muted/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-8 text-center font-medium text-foreground">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => handleQuantityChange(item.productId, item.quantity, 1)}
                            className="flex items-center justify-center w-8 h-8 rounded-md border border-border bg-muted hover:bg-muted/80 transition-colors"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="col-span-1 md:col-span-2 flex items-center justify-between md:justify-end gap-4 py-2 md:py-0">
                        <span className="font-bold text-foreground">
                          ${((item.price ?? 0) * item.quantity).toFixed(2)}
                        </span>
                        <button
                          onClick={() => handleRemoveItem(item.productId)}
                          className="flex items-center justify-center w-8 h-8 rounded-md text-destructive hover:bg-destructive/10 transition-colors"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-4 md:px-6 py-4 bg-muted/30 border-t border-border flex justify-end">
                <button
                  onClick={handleClearCart}
                  className="text-sm text-destructive hover:text-destructive/80 transition-colors"
                >
                  Clear Cart
                </button>
              </div>
            </div>
          </div>

          <div className="w-full lg:w-80 xl:w-96">
            <div className="bg-card rounded-xl border border-border p-6 sticky top-24">
              <h2 className="text-lg font-bold text-foreground mb-6">Order Summary</h2>

              <div className="space-y-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="text-foreground font-medium">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Estimated Tax (8%)</span>
                  <span className="text-foreground font-medium">${estimatedTax.toFixed(2)}</span>
                </div>
                <div className="border-t border-border pt-4 flex justify-between">
                  <span className="font-semibold text-foreground">Total</span>
                  <span className="text-xl font-bold text-foreground">${finalTotal.toFixed(2)}</span>
                </div>
              </div>

              <div className="mt-6">
                <Button
                  onClick={handleProceedToBuy}
                  disabled={isProcessing || items.length === 0}
                  className="w-full h-12 text-base font-bold bg-brand-accent hover:bg-brand-primary transition-colors"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Processing...
                    </>
                  ) : showSuccess ? (
                    <>
                      <CheckCircle2 className="mr-2 h-5 w-5" />
                      Success!
                    </>
                  ) : (
                    <>
                      Proceed to Buy
                    </>
                  )}
                </Button>
              </div>

              {!isAuthenticated && (
                <p className="mt-4 text-xs text-center text-muted-foreground">
                  You&apos;ll be redirected to sign in to complete your purchase
                </p>
              )}

              <div className="mt-6 pt-6 border-t border-border">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  <span>Secure checkout powered by Orchestrix</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-2">
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  <span>Free shipping on orders over $50</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Dialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
                <AlertTriangle className="h-5 w-5 text-destructive" />
              </div>
              <DialogTitle>Clear Cart</DialogTitle>
            </div>
            <DialogDescription>
              Are you sure you want to remove all {totalItems} item{totalItems !== 1 ? 's' : ''} from your cart? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setShowClearDialog(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmClearCart}
            >
              Clear Cart
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
