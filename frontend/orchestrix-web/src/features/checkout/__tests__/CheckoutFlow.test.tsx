import { render, screen, waitFor } from '@testing-library/react';
import { useAuthStore } from '@/features/auth/store/authStore';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(() => ({
    push: jest.fn(),
  })),
}));

jest.mock('@/features/checkout/api/checkout.api', () => ({
  fetchUserAddresses: jest.fn().mockResolvedValue([
    {
      id: 'addr_12345',
      street: '123 Main Street',
      city: 'New York',
      state: 'NY',
      zipCode: '10001',
      country: 'USA',
      isDefault: true,
    },
  ]),
  fetchWalletBalance: jest.fn().mockResolvedValue({
    userId: '550e8400-e29b-41d4-a716-446655440000',
    balance: 500.0,
    currency: 'USD',
  }),
  submitCheckout: jest.fn().mockResolvedValue({
    success: true,
    order: { id: 'ord_12345', status: 'COMPLETED' },
  }),
  generateIdempotencyKey: jest.fn(() => 'test-key-123'),
  createFundRequest: jest.fn(),
}));

jest.mock('@/components/toast/ToastProvider', () => ({
  useToast: () => ({
    showToast: jest.fn(),
  }),
}));

jest.mock('@/features/cart/store/cartStore', () => ({
  useCartHydration: jest.fn(() => ({
    isHydrated: true,
    items: [
      {
        productId: 'prod_1',
        name: 'Test Product',
        price: 100,
        quantity: 1,
        imageUrl: null,
      },
    ],
    subtotal: 100,
    totalItems: 1,
    clearCart: jest.fn(),
    isAuthenticated: true,
    token: 'mock-token-123',
  })),
  useCartStore: {
    getState: jest.fn(() => ({
      items: [
        {
          productId: 'prod_1',
          name: 'Test Product',
          price: 100,
          quantity: 1,
        },
      ],
    })),
    setState: jest.fn(),
  },
}));

jest.mock('@/features/auth/store/authStore', () => ({
  ...jest.requireActual('@/features/auth/store/authStore'),
  useAuthHydration: jest.fn(() => ({
    isHydrated: true,
    isAuthenticated: true,
    token: 'mock-token-123',
    user: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      role: 'ROLE_CUSTOMER',
      email: 'test@example.com',
    },
  })),
}));

import CheckoutPage from '@/app/checkout/page';

describe('Checkout Flow Tests', () => {
  beforeEach(() => {
    useAuthStore.setState({
      token: 'mock-token-123',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        role: 'ROLE_CUSTOMER',
        email: 'test@example.com',
      },
      isAuthenticated: true,
      profileImageUrl: null,
    });
  });

  it('displays checkout page with cart items', async () => {
    render(<CheckoutPage />);

    await waitFor(() => {
      expect(screen.getByText('Checkout')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Test Product')).toBeInTheDocument();
    });
  });

  it('displays shipping address', async () => {
    render(<CheckoutPage />);

    await waitFor(
      () => {
        expect(screen.getByText('123 Main Street')).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
  });

  it('displays wallet balance', async () => {
    render(<CheckoutPage />);

    await waitFor(
      () => {
        expect(screen.getByText('$500.00')).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
  });
});