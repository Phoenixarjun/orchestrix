'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, ShoppingBag, Package, ArrowRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function OrderConfirmationPage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.orderId as string;

  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="max-w-lg w-full">
        <div 
          className={`bg-card rounded-2xl border border-border shadow-xl p-8 text-center transition-all duration-700 ease-out ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
          }`}
        >
          <div className="relative w-24 h-24 mx-auto mb-6">
            <div className="absolute inset-0 rounded-full bg-success/10 animate-ping" />
            <div className="relative flex items-center justify-center w-24 h-24 rounded-full bg-success/10">
              <CheckCircle2 className="h-12 w-12 text-success" />
            </div>
          </div>

          <h1 className="text-3xl font-bold text-foreground mb-2">
            Thank you for your order!
          </h1>
          
          <p className="text-muted-foreground mb-6">
            Your order has been placed successfully and is being processed.
          </p>

          <div className="bg-muted/50 rounded-xl p-4 mb-8">
            <p className="text-sm text-muted-foreground mb-1">Order ID</p>
            <p className="text-lg font-mono font-semibold text-foreground break-all">
              {orderId}
            </p>
          </div>

          <div className="space-y-3 mb-8">
            <div className="flex items-center gap-3 text-sm text-muted-foreground justify-center">
              <Package className="h-4 w-4" />
              <span>You will receive a confirmation email shortly</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground justify-center">
              <ShoppingBag className="h-4 w-4" />
              <span>Your order is being prepared for shipping</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button 
              asChild 
              variant="outline" 
              className="flex-1"
            >
              <Link href="/orders">
                View Orders
              </Link>
            </Button>
            <Button 
              asChild 
              className="flex-1 bg-brand-accent hover:bg-brand-primary"
            >
              <Link href="/">
                Continue Shopping
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>

        <div className="mt-6 text-center">
          <p className="text-xs text-muted-foreground">
            Need help?{' '}
            <Link href="/support" className="text-brand-accent hover:underline">
              Contact Support
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
