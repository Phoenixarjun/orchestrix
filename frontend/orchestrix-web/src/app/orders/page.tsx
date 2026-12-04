'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package, ShoppingBag, ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { secureFetch } from '@/lib/api/apiClient';
import { getApiGatewayUrl } from '@/lib/config/env';
import { Button } from '@/components/ui/Button';

interface OrderItemSummary {
  productId: string;
  quantity: number;
  priceAtPurchase: number;
}

interface OrderSummary {
  id: string;
  customerId: string;
  shippingAddressId?: string | null;
  totalAmount: number;
  status: string;
  createdAt: string;
  items: OrderItemSummary[];
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'CONFIRMED':
    case 'DELIVERED':
    case 'SHIPPED':
      return 'bg-green-500/10 text-green-600 dark:text-green-400';
    case 'CANCELLED':
    case 'INVENTORY_FAILED':
    case 'PAYMENT_FAILED':
      return 'bg-red-500/10 text-red-600 dark:text-red-400';
    default:
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400';
  }
}

export default function OrdersPage() {
  const { user, isHydrated } = useAuthHydration();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isHydrated) return;

    if (!user) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    async function fetchOrders() {
      try {
        setIsLoading(true);
        setError(null);
        const response = await secureFetch(`${getApiGatewayUrl()}/api/orders`);
        if (!response.ok) {
          throw new Error(`Failed to fetch orders (status ${response.status})`);
        }
        const data = (await response.json()) as OrderSummary[];
        if (isMounted) {
          setOrders(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Could not load your orders.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchOrders();

    return () => {
      isMounted = false;
    };
  }, [isHydrated, user]);

  if (!isHydrated || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading your orders...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl border border-border bg-card p-8 text-center">
          <Package className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold text-foreground mb-2">Sign in to view orders</h1>
          <p className="text-sm text-muted-foreground mb-6">
            Please log in to check your order history and tracking status.
          </p>
          <Button asChild className="w-full">
            <Link href="/login">Go to Login</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-10 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">My Orders</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Track your purchases and current order status.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Store
            </Link>
          </Button>
        </div>

        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!error && orders.length === 0 && (
          <div className="rounded-2xl border border-border bg-card p-12 text-center">
            <ShoppingBag className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">No orders yet</h2>
            <p className="text-sm text-muted-foreground mb-6">
              Once you place an order, it will appear here.
            </p>
            <Button asChild>
              <Link href="/">Browse Products</Link>
            </Button>
          </div>
        )}

        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-border bg-card p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4 mb-4">
                <div>
                  <p className="text-xs text-muted-foreground">Order ID</p>
                  <p className="font-mono text-sm font-semibold text-foreground">{order.id}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Placed On</p>
                  <p className="text-sm text-foreground">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="text-sm font-semibold text-foreground">
                    ${Number(order.totalAmount).toFixed(2)}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${getStatusBadgeClass(order.status)}`}
                >
                  {order.status}
                </span>
              </div>

              <div className="space-y-2">
                {order.items?.map((item, idx) => (
                  <div
                    key={`${order.id}-${item.productId}-${idx}`}
                    className="flex items-center justify-between text-sm text-muted-foreground"
                  >
                    <span>
                      Product <span className="font-mono text-foreground">{item.productId}</span> x{' '}
                      {item.quantity}
                    </span>
                    <span>${Number(item.priceAtPurchase).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
