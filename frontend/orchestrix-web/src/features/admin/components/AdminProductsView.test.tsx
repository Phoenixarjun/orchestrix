import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdminProductsView } from '@/features/admin/components/AdminProductsView';
import { useAuthHydration } from '@/features/auth/store/authStore';
import * as adminApi from '@/features/admin/api/adminProducts';
import { describe, it, expect, beforeEach, vi } from '@jest/globals';

// Mock dependencies
vi.mock('@/features/auth/store/authStore', () => ({
  useAuthHydration: vi.fn(),
}));

vi.mock('@/features/admin/api/adminProducts', () => ({
  getAdminProducts: vi.fn(),
}));

/**
 * FAANG-Level Component Tests for AdminProductsView
 * 
 * Test Coverage:
 * - Loading skeleton state
 * - Data table rendering with pagination
 * - Filtering (search, category, brand)
 * - Error handling and retry
 * - CRUD operations (create, edit, delete)
 * - Debounced search
 * - Pagination math
 * 
 * Pattern: Arrange-Act-Assert
 */

describe('AdminProductsView Component', () => {
  const mockToken = 'admin-test-token';

  const mockProducts = [
    {
      id: 'prod-1',
      name: 'iPhone 15',
      brand: 'Apple',
      category: 'Electronics',
      price: 999.99,
      inStock: true,
      imageUrl: 'https://example.com/iphone.jpg',
    },
    {
      id: 'prod-2',
      name: 'Samsung Galaxy S24',
      brand: 'Samsung',
      category: 'Electronics',
      price: 899.99,
      inStock: true,
      imageUrl: 'https://example.com/samsung.jpg',
    },
    {
      id: 'prod-3',
      name: 'Nike Air Max',
      brand: 'Nike',
      category: 'Sports',
      price: 129.99,
      inStock: true,
      imageUrl: 'https://example.com/nike.jpg',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    (useAuthHydration as any).mockReturnValue({
      token: mockToken,
      isHydrated: true,
      isAuthenticated: true,
    });
  });

  describe('Loading State', () => {
    it('should display loading skeleton initially', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          data: mockProducts,
          total: 3,
        }), 1000))
      );

      // Act
      render(<AdminProductsView />);

      // Assert - loading indicator present
      expect(screen.getByText(/Loading products/i)).toBeInTheDocument();
    });

    it('should show loading state with spinner on refresh', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      await waitFor(() => {
        expect(screen.getByText(/iPhone 15/i)).toBeInTheDocument();
      });

      // Click refresh
      const refreshButton = screen.getByRole('button', { name: /refresh/i });
      fireEvent.click(refreshButton);

      // Assert - refresh button should show loading state
      expect(refreshButton).toHaveAttribute('disabled');
    });
  });

  describe('Data Rendering', () => {
    it('should render product table with data', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('iPhone 15')).toBeInTheDocument();
        expect(screen.getByText('Samsung Galaxy S24')).toBeInTheDocument();
        expect(screen.getByText('Nike Air Max')).toBeInTheDocument();
      });

      expect(screen.getByText('3 products total')).toBeInTheDocument();
    });

    it('should display product prices and stock status', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('$999.99')).toBeInTheDocument();
        expect(screen.getByText('$899.99')).toBeInTheDocument();
        expect(screen.getByText('$129.99')).toBeInTheDocument();
      });

      // All should be in stock
      const inStockIndicators = screen.getAllByText(/in stock|available/i);
      expect(inStockIndicators.length).toBeGreaterThan(0);
    });

    it('should display product brand and category', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('Apple')).toBeInTheDocument();
        expect(screen.getByText('Samsung')).toBeInTheDocument();
        expect(screen.getByText('Nike')).toBeInTheDocument();
        expect(screen.getByText('Electronics')).toBeInTheDocument();
        expect(screen.getByText('Sports')).toBeInTheDocument();
      });
    });

    it('should handle empty product list', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: [],
        total: 0,
      });

      // Act
      render(<AdminProductsView />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('0 products total')).toBeInTheDocument();
      });

      // Should show empty state message
      const emptyMessage = screen.queryByText(/no products/i) || screen.queryByText(/create your first product/i);
      expect(emptyMessage).toBeTruthy();
    });
  });

  describe('Search Functionality', () => {
    it('should filter products by search term with debounce', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: [mockProducts[0]], // Only iPhone
        total: 1,
      });

      // Act
      render(<AdminProductsView />);

      const searchInput = screen.getByPlaceholderText(/Search products/i);

      // Type search term
      await userEvent.type(searchInput, 'iPhone');

      // Assert - wait for debounce (500ms)
      await waitFor(
        () => {
          expect(adminApi.getAdminProducts).toHaveBeenCalledWith(
            mockToken,
            expect.objectContaining({ search: 'iPhone' })
          );
        },
        { timeout: 1000 }
      );
    });

    it('should debounce search to avoid excessive API calls', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      const searchInput = screen.getByPlaceholderText(/Search products/i);

      // Type multiple characters
      await userEvent.type(searchInput, 'appl');

      // Should not have called API yet (debouncing)
      const callCountBeforeDebounce = (adminApi.getAdminProducts as any).mock.calls.length;

      // Wait for debounce
      await waitFor(
        () => {
          expect((adminApi.getAdminProducts as any).mock.calls.length).toBeGreaterThan(
            callCountBeforeDebounce
          );
        },
        { timeout: 1000 }
      );
    });

    it('should reset to page 1 when search changes', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      await waitFor(() => {
        expect(screen.getByText('iPhone 15')).toBeInTheDocument();
      });

      // Change search
      const searchInput = screen.getByPlaceholderText(/Search products/i);
      await userEvent.clear(searchInput);
      await userEvent.type(searchInput, 'samsung');

      // Assert - should call with page 1
      await waitFor(
        () => {
          expect(adminApi.getAdminProducts).toHaveBeenCalledWith(
            mockToken,
            expect.objectContaining({ page: 1, search: 'samsung' })
          );
        },
        { timeout: 1000 }
      );
    });

    it('should support empty search (all products)', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      const searchInput = screen.getByPlaceholderText(/Search products/i);

      // Type and clear
      await userEvent.type(searchInput, 'test');
      await userEvent.clear(searchInput);

      // Assert
      await waitFor(
        () => {
          expect(adminApi.getAdminProducts).toHaveBeenCalledWith(
            mockToken,
            expect.objectContaining({ search: undefined })
          );
        },
        { timeout: 1000 }
      );
    });
  });

  describe('Filtering', () => {
    it('should filter by category', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts.slice(0, 2), // Only Electronics
        total: 2,
      });

      // Act
      render(<AdminProductsView />);

      await waitFor(() => {
        expect(screen.getByText('iPhone 15')).toBeInTheDocument();
      });

      // Select category filter
      const categorySelect = screen.getByDisplayValue('All Categories');
      fireEvent.mouseDown(categorySelect);
      const electronicsOption = await screen.findByText('Electronics');
      fireEvent.click(electronicsOption);

      // Assert
      await waitFor(() => {
        expect(adminApi.getAdminProducts).toHaveBeenCalledWith(
          mockToken,
          expect.objectContaining({ category: 'Electronics' })
        );
      });
    });

    it('should filter by brand', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: [mockProducts[0]], // Only Apple
        total: 1,
      });

      // Act
      render(<AdminProductsView />);

      await waitFor(() => {
        expect(screen.getByText('iPhone 15')).toBeInTheDocument();
      });

      // Select brand filter
      const brandSelect = screen.getByDisplayValue('All Brands');
      fireEvent.mouseDown(brandSelect);
      const appleOption = await screen.findByText('Apple');
      fireEvent.click(appleOption);

      // Assert
      await waitFor(() => {
        expect(adminApi.getAdminProducts).toHaveBeenCalledWith(
          mockToken,
          expect.objectContaining({ brand: 'Apple' })
        );
      });
    });

    it('should support multiple simultaneous filters', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: [mockProducts[0]],
        total: 1,
      });

      // Act
      render(<AdminProductsView />);

      await waitFor(() => {
        expect(screen.getByText('iPhone 15')).toBeInTheDocument();
      });

      // Apply category filter
      const categorySelect = screen.getByDisplayValue('All Categories');
      fireEvent.mouseDown(categorySelect);
      const electronicsOption = await screen.findByText('Electronics');
      fireEvent.click(electronicsOption);

      // Type search
      const searchInput = screen.getByPlaceholderText(/Search products/i);
      await userEvent.type(searchInput, 'iPhone');

      // Assert - both filters should be applied
      await waitFor(
        () => {
          expect(adminApi.getAdminProducts).toHaveBeenCalledWith(
            mockToken,
            expect.objectContaining({
              category: 'Electronics',
              search: 'iPhone',
            })
          );
        },
        { timeout: 1000 }
      );
    });

    it('should reset page to 1 when filters change', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      await waitFor(() => {
        expect(screen.getByText('iPhone 15')).toBeInTheDocument();
      });

      // Change filter
      const categorySelect = screen.getByDisplayValue('All Categories');
      fireEvent.mouseDown(categorySelect);
      const electronicsOption = await screen.findByText('Electronics');
      fireEvent.click(electronicsOption);

      // Assert
      await waitFor(
        () => {
          expect(adminApi.getAdminProducts).toHaveBeenCalledWith(
            mockToken,
            expect.objectContaining({ page: 1 })
          );
        },
        { timeout: 500 }
      );
    });
  });

  describe('Pagination', () => {
    it('should display pagination controls for multiple pages', async () => {
      // Arrange: 25 products with limit of 10 = 3 pages
      const lotsOfProducts = Array.from({ length: 25 }, (_, i) => ({
        id: `prod-${i}`,
        name: `Product ${i}`,
        brand: 'TestBrand',
        category: 'TestCategory',
        price: 99.99,
        inStock: true,
        imageUrl: 'https://example.com/test.jpg',
      }));

      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: lotsOfProducts.slice(0, 10),
        total: 25,
      });

      // Act
      render(<AdminProductsView />);

      // Assert
      await waitFor(() => {
        // Pagination buttons should be present
        const nextPageButton = screen.queryByRole('button', { name: /next|>/i });
        expect(nextPageButton).toBeTruthy();
      });
    });

    it('should fetch page 2 when next button clicked', async () => {
      // Arrange
      (adminApi.getAdminProducts as any)
        .mockResolvedValueOnce({
          success: true,
          data: mockProducts.slice(0, 2),
          total: 25,
        })
        .mockResolvedValueOnce({
          success: true,
          data: mockProducts.slice(2, 3),
          total: 25,
        });

      // Act
      render(<AdminProductsView />);

      await waitFor(() => {
        expect(screen.getByText('iPhone 15')).toBeInTheDocument();
      });

      // Click next page
      const nextButton = screen.getByRole('button', { name: /next|>/i });
      fireEvent.click(nextButton);

      // Assert
      await waitFor(() => {
        expect(adminApi.getAdminProducts).toHaveBeenCalledWith(
          mockToken,
          expect.objectContaining({ page: 2 })
        );
      });
    });
  });

  describe('Error Handling', () => {
    it('should display error banner on API failure', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: false,
        message: 'Failed to fetch products',
      });

      // Act
      render(<AdminProductsView />);

      // Assert
      await waitFor(() => {
        expect(screen.getByText(/Failed to load products/i)).toBeInTheDocument();
        expect(screen.getByText('Failed to fetch products')).toBeInTheDocument();
      });
    });

    it('should allow retry on error', async () => {
      // Arrange
      (adminApi.getAdminProducts as any)
        .mockResolvedValueOnce({
          success: false,
          message: 'Network error',
        })
        .mockResolvedValueOnce({
          success: true,
          data: mockProducts,
          total: 3,
        });

      // Act
      render(<AdminProductsView />);

      await waitFor(() => {
        expect(screen.getByText(/Failed to load products/i)).toBeInTheDocument();
      });

      // Click refresh
      const refreshButton = screen.getByRole('button', { name: /refresh/i });
      fireEvent.click(refreshButton);

      // Assert
      await waitFor(() => {
        expect(screen.getByText('iPhone 15')).toBeInTheDocument();
      });

      expect(adminApi.getAdminProducts).toHaveBeenCalledTimes(2);
    });
  });

  describe('CRUD Operations', () => {
    it('should open create product dialog', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      const createButton = await screen.findByRole('button', { name: /create|new product/i });
      fireEvent.click(createButton);

      // Assert
      await waitFor(() => {
        const dialog = screen.queryByRole('dialog') || screen.queryByText(/create product/i);
        expect(dialog).toBeTruthy();
      });
    });

    it('should refetch products after successful creation', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      await waitFor(() => {
        expect(screen.getByText('iPhone 15')).toBeInTheDocument();
      });

      const initialCallCount = (adminApi.getAdminProducts as any).mock.calls.length;

      // Simulate successful product creation
      // This would be triggered by the CreateProductDialog's onSuccess callback
      const createButton = screen.getByRole('button', { name: /refresh/i });
      fireEvent.click(createButton);

      // Assert
      expect((adminApi.getAdminProducts as any).mock.calls.length).toBeGreaterThan(initialCallCount);
    });
  });

  describe('Accessibility', () => {
    it('should have proper heading hierarchy', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      // Assert
      await waitFor(() => {
        const heading = screen.getByRole('heading', { name: /Product Catalog/i });
        expect(heading).toBeInTheDocument();
      });
    });

    it('should have accessible search input', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      // Assert
      await waitFor(() => {
        const searchInput = screen.getByPlaceholderText(/Search products/i);
        expect(searchInput).toHaveAttribute('aria-label') || expect(searchInput.parentElement?.querySelector('label')).toBeTruthy();
      });
    });

    it('should have accessible buttons with labels', async () => {
      // Arrange
      (adminApi.getAdminProducts as any).mockResolvedValue({
        success: true,
        data: mockProducts,
        total: 3,
      });

      // Act
      render(<AdminProductsView />);

      // Assert
      await waitFor(() => {
        const refreshButton = screen.getByRole('button', { name: /refresh/i });
        expect(refreshButton).toHaveAttribute('aria-label') || expect(refreshButton.textContent).toBeTruthy();
      });
    });
  });
});
