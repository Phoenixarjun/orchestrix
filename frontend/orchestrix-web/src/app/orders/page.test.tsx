import { render, screen, waitFor } from '@testing-library/react';
import OrdersPage from './page';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { secureFetch } from '@/lib/api/apiClient';

jest.mock('@/features/auth/store/authStore', () => ({
  useAuthHydration: jest.fn(),
}));

jest.mock('@/lib/api/apiClient', () => ({
  secureFetch: jest.fn(),
}));

jest.mock('@/lib/config/env', () => ({
  getApiGatewayUrl: () => 'http://localhost:8000',
}));

describe('OrdersPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('prompts unauthenticated user to log in', () => {
    (useAuthHydration as jest.Mock).mockReturnValue({
      user: null,
      token: null,
      isHydrated: true,
    });

    render(<OrdersPage />);

    expect(screen.getByText('Sign in to view orders')).toBeInTheDocument();
  });

  it('renders fetched orders for authenticated user', async () => {
    (useAuthHydration as jest.Mock).mockReturnValue({
      user: { id: 'user-1', email: 'test@example.com', role: 'ROLE_CUSTOMER' },
      token: 'jwt-token',
      isHydrated: true,
    });

    (secureFetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => [
        {
          id: 'order-abc-123',
          customerId: 'user-1',
          totalAmount: 149.99,
          status: 'CONFIRMED',
          createdAt: '2026-12-01T10:00:00Z',
          items: [
            {
              productId: 'prod-1',
              quantity: 1,
              priceAtPurchase: 149.99,
            },
          ],
        },
      ],
    });

    render(<OrdersPage />);

    await waitFor(() => {
      expect(screen.getByText('order-abc-123')).toBeInTheDocument();
      expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
      expect(screen.getAllByText('$149.99')).toHaveLength(2);
    });
  });
});
