import { http, HttpResponse, delay } from 'msw';

const mockAddresses = [
  {
    id: 'addr_12345',
    street: '123 Main Street',
    city: 'New York',
    state: 'NY',
    zipCode: '10001',
    country: 'USA',
    isDefault: true,
  },
];

const mockWallet = {
  userId: '550e8400-e29b-41d4-a716-446655440000',
  balance: 500.0,
  currency: 'USD',
};

const mockOrder = {
  id: 'ord_12345',
  customerId: '550e8400-e29b-41d4-a716-446655440000',
  status: 'COMPLETED',
  totalAmount: 108.0,
  items: [
    {
      productId: 'prod_1',
      quantity: 1,
      priceAtPurchase: 100.0,
    },
  ],
  createdAt: new Date().toISOString(),
};

export const orderHandlers = [
  http.get('/api/users/addresses', ({ request }) => {
    const authHeader = request.headers.get('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
      return HttpResponse.json(mockAddresses, { status: 200 });
    }
    return HttpResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }),
  http.get('/api/wallets/:userId', ({ params }) => {
    if (params.userId === '550e8400-e29b-41d4-a716-446655440000') {
      return HttpResponse.json(mockWallet, { status: 200 });
    }
    return HttpResponse.json({ message: 'Wallet not found' }, { status: 404 });
  }),
  http.get('/api/orders', ({ request }) => {
    const authHeader = request.headers.get('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
      return HttpResponse.json([mockOrder], { status: 200 });
    }
    return HttpResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }),
  http.post('/api/orders/checkout', async ({ request }) => {
    await delay(200);
    const body = (await request.json()) as { addressId?: string };
    if (!body.addressId) {
      return HttpResponse.json(
        { message: 'Address is required' },
        { status: 400 }
      );
    }
    return HttpResponse.json(mockOrder, { status: 201 });
  }),
];