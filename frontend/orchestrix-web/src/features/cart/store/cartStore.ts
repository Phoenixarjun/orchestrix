import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useState, useEffect, useRef } from 'react';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { fetchProductsByIds } from '@/features/products/api/fetchProductsByIds';
import { updateItemQuantityBackend, removeItemBackend, clearCartBackend } from '@/features/cart/api/cart.api';

const API_URL = process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:8000';

export interface CartItem {
  productId: string;
  name?: string;
  price?: number;
  quantity: number;
  imageUrl?: string;
}

export interface CartState {
  items: CartItem[];
  guestId: string | null;
  addItem: (item: Omit<CartItem, 'quantity'>, quantity: number) => void;
  removeItem: (productId: string, token?: string | null) => Promise<boolean>;
  updateQuantity: (productId: string, quantity: number, token?: string | null) => Promise<boolean>;
  clearCart: (token?: string | null) => Promise<boolean>;
  getTotalItems: () => number;
  getSubtotal: () => number;
  syncWithBackend: (token: string) => Promise<boolean>;
  mergeGuestCart: (token: string, guestCart: CartItem[]) => Promise<boolean>;
  fetchCartFromBackend: (token: string) => Promise<boolean>;
}

function generateGuestId(): string {
  return 'guest_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      guestId: null,

      addItem: (item, quantity) => {
        set((state) => {
          const currentItems = Array.isArray(state.items) ? state.items : [];
          const existingIndex = currentItems.findIndex(
            (i) => i.productId === item.productId
          );

          if (existingIndex >= 0) {
            const updatedItems = [...currentItems];
            updatedItems[existingIndex] = {
              ...updatedItems[existingIndex],
              quantity: updatedItems[existingIndex].quantity + quantity,
            };
            return { items: updatedItems };
          }

          return {
            items: [...currentItems, { ...item, quantity }],
          };
        });
      },

      removeItem: async (productId, token) => {
        const previousItems = get().items;

        set((state) => {
          const currentItems = Array.isArray(state.items) ? state.items : [];
          return {
            items: currentItems.filter((i) => i.productId !== productId),
          };
        });

        if (token) {
          const success = await removeItemBackend(token, productId);
          if (!success) {
            set({ items: previousItems });
            return false;
          }
        }

        return true;
      },

      updateQuantity: async (productId, quantity, token) => {
        const previousItems = get().items;

        if (quantity <= 0) {
          set((state) => {
            const currentItems = Array.isArray(state.items) ? state.items : [];
            return {
              items: currentItems.filter((i) => i.productId !== productId),
            };
          });
        } else {
          set((state) => {
            const currentItems = Array.isArray(state.items) ? state.items : [];
            return {
              items: currentItems.map((item) =>
                item.productId === productId ? { ...item, quantity } : item
              ),
            };
          });
        }

        if (token) {
          const success = await updateItemQuantityBackend(token, productId, quantity);
          if (!success) {
            set({ items: previousItems });
            return false;
          }
        }

        return true;
      },

      clearCart: async (token) => {
        const previousItems = get().items;

        set({ items: [] });
        if (typeof window !== 'undefined') {
          localStorage.removeItem('orchestrix-cart');
        }

        if (token) {
          const success = await clearCartBackend(token);
          if (!success) {
            set({ items: previousItems });
            return false;
          }
        }

        return true;
      },

      getTotalItems: () => {
        const items = get().items;
        if (!Array.isArray(items)) return 0;
        return items.length;
      },

      getSubtotal: () => {
        const items = get().items;
        if (!Array.isArray(items)) return 0;
        return items.reduce((sum, item) => sum + ((item?.price ?? 0) * (item?.quantity ?? 0)), 0);
      },

      syncWithBackend: async (token) => {
        if (!token) return false;

        const currentItems = get().items;
        const items = Array.isArray(currentItems) ? currentItems : [];
        const { guestId } = get();

        try {
          const response = await fetch(
            `${API_URL}/api/cart`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
              },
              body: JSON.stringify({ items, guestId }),
            }
          );

          if (response.ok) {
            return true;
          }
          console.warn('[Cart] Sync failed with status:', response.status);
          return false;
        } catch (error) {
          console.warn('[Cart] Sync error:', error);
          return false;
        }
      },

      mergeGuestCart: async (token, guestCart) => {
        if (!token || !guestCart || guestCart.length === 0) return false;

        try {
          const response = await fetch(
            `${API_URL}/api/cart/merge`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
              },
              body: JSON.stringify({ items: guestCart }),
            }
          );

          if (response.ok) {
            set({ items: [] });
            return true;
          }
          return false;
        } catch (error) {
          console.warn('[Cart] Merge error:', error);
          return false;
        }
      },

      fetchCartFromBackend: async (token) => {
        if (!token) return false;

        try {
          const response = await fetch(
            `${API_URL}/api/cart`,
            {
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${token}`,
              },
            }
          );

          if (response.ok) {
            const data = await response.json();
            const backendItems = data.items || {};
            const rawItems: Array<{ productId: string; quantity: number }> = Object.entries(backendItems).map(([productId, quantity]) => ({
              productId,
              quantity: quantity as number,
            }));

            if (rawItems.length === 0) {
              set({ items: [] });
              return true;
            }

            const productIds = rawItems.map(item => item.productId);
            const productMap = await fetchProductsByIds(productIds);

            const enrichedItems: CartItem[] = [];
            for (const rawItem of rawItems) {
              const product = productMap.get(rawItem.productId);
              if (product) {
                enrichedItems.push({
                  productId: rawItem.productId,
                  name: product.name,
                  price: product.price,
                  quantity: rawItem.quantity,
                  imageUrl: product.imageUrl,
                });
              } else {
                console.warn(`[Cart] Product not found in catalog: ${rawItem.productId}`);
              }
            }

            set({ items: enrichedItems });
            return true;
          }
          console.warn('[Cart] Fetch failed with status:', response.status);
          return false;
        } catch (error) {
          console.warn('[Cart] Fetch error:', error);
          return false;
        }
      },
    }),
    {
      name: 'orchestrix-cart',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        items: state.items,
        guestId: state.guestId,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          if (!Array.isArray(state.items)) {
            state.items = [];
          }
          if (!state.guestId) {
            state.guestId = generateGuestId();
          }
        }
      },
    }
  )
);

export function useCartHydration() {
  const [isHydrated, setIsHydrated] = useState(false);
  const cartState = useCartStore();
  const authHydration = useAuthHydration();
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    tokenRef.current = authHydration.token;
  }, [authHydration.token]);

  const items = Array.isArray(cartState.items) ? cartState.items : [];

  const removeItem = async (productId: string): Promise<boolean> => {
    const token = tokenRef.current;
    const isAuthenticated = authHydration.isAuthenticated;
    
    if (isAuthenticated && token) {
      return await cartState.removeItem(productId, token);
    } else {
      return await cartState.removeItem(productId, null);
    }
  };

  const updateQuantity = async (productId: string, quantity: number): Promise<boolean> => {
    const token = tokenRef.current;
    const isAuthenticated = authHydration.isAuthenticated;
    
    if (isAuthenticated && token) {
      return await cartState.updateQuantity(productId, quantity, token);
    } else {
      return await cartState.updateQuantity(productId, quantity, null);
    }
  };

  const clearCart = async (): Promise<boolean> => {
    const token = tokenRef.current;
    const isAuthenticated = authHydration.isAuthenticated;
    
    if (isAuthenticated && token) {
      return await cartState.clearCart(token);
    } else {
      return await cartState.clearCart(null);
    }
  };

  return {
    isHydrated,
    items,
    totalItems: isHydrated ? cartState.getTotalItems() : 0,
    subtotal: isHydrated ? cartState.getSubtotal() : 0,
    addItem: cartState.addItem,
    removeItem,
    updateQuantity,
    clearCart,
    syncWithBackend: cartState.syncWithBackend,
    mergeGuestCart: cartState.mergeGuestCart,
    fetchCartFromBackend: cartState.fetchCartFromBackend,
    isAuthenticated: authHydration.isAuthenticated,
    token: authHydration.token,
    guestId: isHydrated ? cartState.guestId : null,
  };
}
