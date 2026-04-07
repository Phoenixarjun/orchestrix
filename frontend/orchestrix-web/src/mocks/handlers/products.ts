import { http, HttpResponse, delay } from 'msw';

const mockProducts = [
  {
    id: 'prod-001',
    name: 'iPhone 15 Pro',
    brand: 'Apple',
    category: 'Electronics',
    price: 999.99,
    inStock: true,
    imageUrl: 'https://example.com/iphone.jpg',
    description: 'Latest iPhone with A17 Pro chip',
  },
  {
    id: 'prod-002',
    name: 'Samsung Galaxy S24',
    brand: 'Samsung',
    category: 'Electronics',
    price: 899.99,
    inStock: true,
    imageUrl: 'https://example.com/samsung.jpg',
    description: 'Premium Android smartphone',
  },
];

export const productsHandlers = [
  http.get('/api/products', async () => {
    await delay(200);
    return HttpResponse.json({
      success: true,
      data: {
        content: mockProducts,
        pageNumber: 0,
        pageSize: 20,
        totalElements: 2,
        totalPages: 1,
      },
    });
  }),

  http.get('/api/products/:id', async ({ params }) => {
    await delay(150);
    const { id } = params;
    const product = mockProducts.find((p) => p.id === id);
    if (product) {
      return HttpResponse.json({
        success: true,
        data: product,
      });
    }
    return HttpResponse.json(
      { success: false, message: 'Product not found' },
      { status: 404 }
    );
  }),
];
