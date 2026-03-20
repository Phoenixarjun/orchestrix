import { useCartStore } from './cartStore';
import { updateItemQuantityBackend } from '@/features/cart/api/cart.api';

// Mock backend API utilities
jest.mock('@/features/cart/api/cart.api', () => ({
  updateItemQuantityBackend: jest.fn(),
}));

describe('cartStore Zustand Optimistic UI & Local Clears', () => {
  
  beforeEach(() => {
    // Clear Zustand state before each test run
    useCartStore.setState({ items: [], guestId: 'initial-guest-1' });
    jest.clearAllMocks();
    localStorage.clear();
  });

  test('updateQuantity - Rollbacks optimistically on failure', async () => {
    const previousItems = [{ productId: 'prod-1', quantity: 2, name: 'Prod' }];
    useCartStore.setState({ items: previousItems });

    // Mock Backend to fail
    (updateItemQuantityBackend as jest.Mock).mockResolvedValue(false);

    const success = await useCartStore.getState().updateQuantity('prod-1', 5, 'valid-token');

    // 1. Returns false correctly
    expect(success).toBe(false);

    // 2. Zustand state reverted back to historical buffer
    expect(useCartStore.getState().items[0].quantity).toBe(2);
    expect(updateItemQuantityBackend).toHaveBeenCalledWith('valid-token', 'prod-1', 5);
  });

  test('clearLocalState - Drains items array and rotates guest ID', () => {
    useCartStore.setState({ items: [{ productId: 'p1', quantity: 1 }], guestId: 'guest-old' });
    
    // Setup Spy on localStorage
    const spy = jest.spyOn(Storage.prototype, 'removeItem');

    useCartStore.getState().clearLocalState();

    const state = useCartStore.getState();

    // 1. Items array is empty
    expect(state.items).toEqual([]);

    // 2. GuestId has rotated/changed
    expect(state.guestId).not.toBe('guest-old');
    expect(state.guestId).toMatch(/^guest_/);

    // 3. Persisted structure purged
    expect(spy).toHaveBeenCalledWith('orchestrix-cart');
  });
});
