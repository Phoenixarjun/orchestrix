import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { ProductGrid } from '../components/ProductGrid';
import { getProducts } from '../api/getProducts';

jest.mock('../api/getProducts');
jest.mock('@/components/toast/ToastProvider', () => ({
  useToast: () => ({
    showToast: jest.fn(),
  }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
}));

const mockGetProducts = getProducts as jest.MockedFunction<typeof getProducts>;

const mockProducts = [
  {
    id: '1',
    name: 'Test Product 1',
    description: 'A great product',
    brand: 'TestBrand',
    category: 'Electronics',
    price: 99.99,
    imageUrl: 'https://example.com/image.jpg',
    inStock: true,
    availableQuantity: 10,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

describe('ProductGrid', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders product cards correctly when data is fetched', async () => {
    mockGetProducts.mockResolvedValue(mockProducts);
    const resolvedComponent = await ProductGrid({ params: {} });
    render(resolvedComponent as unknown as React.ReactElement);

    expect(screen.getByText('Test Product 1')).toBeInTheDocument();
    expect(screen.getByText('$99.99')).toBeInTheDocument();
  });

  it('renders Empty State UI when API returns empty array', async () => {
    mockGetProducts.mockResolvedValue([]);
    const resolvedComponent = await ProductGrid({ params: {} });
    render(resolvedComponent as unknown as React.ReactElement);

    expect(screen.getByText('No products found. The catalog is currently empty.')).toBeInTheDocument();
  });
});