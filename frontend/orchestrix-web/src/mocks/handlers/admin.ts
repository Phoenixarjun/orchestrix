import { http, HttpResponse, delay } from 'msw';

const adminProducts: Record<string, object> = {
  'prod-001': {
    id: 'prod-001',
    name: 'iPhone 15 Pro',
    brand: 'Apple',
    category: 'Electronics',
    price: 999.99,
    inStock: true,
    imageUrl: 'https://example.com/iphone.jpg',
  },
  'prod-002': {
    id: 'prod-002',
    name: 'Samsung Galaxy S24',
    brand: 'Samsung',
    category: 'Electronics',
    price: 899.99,
    inStock: true,
    imageUrl: 'https://example.com/samsung.jpg',
  },
};

export const adminHandlers = [
  http.post('/api/admin/products', async ({ request }) => {
    await delay(300);
    const body = (await request.json()) as { name: string; brand: string; category: string; price: number };
    const newProduct = {
      id: `prod-${Date.now()}`,
      ...body,
      inStock: true,
      imageUrl: 'https://example.com/default.jpg',
    };
    adminProducts[newProduct.id] = newProduct;
    return HttpResponse.json(
      { success: true, data: newProduct },
      { status: 201 }
    );
  }),

  http.put('/api/admin/products/:id', async ({ params, request }) => {
    await delay(200);
    const { id } = params;
    const body = (await request.json()) as { name?: string; brand?: string; category?: string; price?: number; inStock?: boolean };
    const existing = adminProducts[id as string];
    if (existing) {
      const updated = { ...existing, ...body };
      adminProducts[id as string] = updated;
      return HttpResponse.json({ success: true, data: updated });
    }
    return HttpResponse.json({ success: false, message: 'Product not found' }, { status: 404 });
  }),

  http.delete('/api/admin/products/:id', async ({ params }) => {
    await delay(200);
    const { id } = params;
    if (adminProducts[id as string]) {
      delete adminProducts[id as string];
      return new HttpResponse(null, { status: 204 });
    }
    return HttpResponse.json({ success: false, message: 'Product not found' }, { status: 404 });
  }),
];
