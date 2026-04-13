import React from 'react';
import { render, screen, waitFor, fireEvent } from '@/test-utils';
import { useCartStore, CartItem } from '@/features/cart/store/cartStore';
import { useAuthHydration } from '@/features/auth/store/authStore';

jest.mock('@/features/auth/store/authStore', () => ({
  useAuthHydration: () => ({
    token: 'test-token',
    isHydrated: true,
    isAuthenticated: true,
  }),
}));

jest.mock('@/components/toast/ToastProvider', () => ({
  useToast: () => ({
    showToast: jest.fn(),
  }),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

describe('CartPage Integration', () => {
  const mockItems: CartItem[] = [
    {
      productId: 'prod-001',
      name: 'iPhone 15 Pro',
      price: 999.99,
      quantity: 1,
      imageUrl: 'https://example.com/iphone.jpg',
    },
    {
      productId: 'prod-002',
      name: 'Samsung Galaxy S24',
      price: 899.99,
      quantity: 2,
      imageUrl: 'https://example.com/samsung.jpg',
    },
  ];

  beforeEach(() => {
    useCartStore.setState({ items: mockItems, guestId: 'guest-123' });
  });

  it('should pre-fill cart with mock items', async () => {
    render(<div />);
    
    const items = useCartStore.getState().items;
    expect(items.length).toBe(2);
    expect(items[0].name).toBe('iPhone 15 Pro');
    expect(items[1].name).toBe('Samsung Galaxy S24');
  });

  it('should calculate subtotal correctly', async () => {
    render(<div />);
    
    const subtotal = useCartStore.getState().getSubtotal();
    expect(subtotal).toBe(999.99 + (899.99 * 2));
  });

  it('should update quantity and recalculate subtotal', async () => {
    render(<div />);
    
    await useCartStore.getState().updateQuantity('prod-002', 3, null);
    
    const items = useCartStore.getState().items;
    const prod002 = items.find(i => i.productId === 'prod-002');
    expect(prod002?.quantity).toBe(3);
    
    const newSubtotal = useCartStore.getState().getSubtotal();
    expect(newSubtotal).toBe(999.99 + (899.99 * 3));
  });

  it('should remove item from cart', async () => {
    render(<div />);
    
    await useCartStore.getState().removeItem('prod-001', null);
    
    const items = useCartStore.getState().items;
    expect(items.length).toBe(1);
    expect(items[0].productId).toBe('prod-002');
  });
});
