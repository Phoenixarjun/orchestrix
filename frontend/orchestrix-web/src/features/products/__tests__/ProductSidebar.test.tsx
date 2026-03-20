import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProductSidebar } from '../../../components/filters/ProductSidebar';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';

const mockPush = jest.fn();

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(() => ({
    push: mockPush,
  })),
  useSearchParams: jest.fn(),
  usePathname: jest.fn(),
}));

// Mock Shadcn Checkbox to bypass Radix UI pointerdown limitations in JSDOM
jest.mock('../../../components/ui/checkbox', () => ({
  Checkbox: ({ id, onCheckedChange }: any) => (
    <button
      data-testid={`mock-${id}`}
      onClick={() => onCheckedChange(true)}
    >
      {id}
    </button>
  ),
}));

describe('ProductSidebar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (usePathname as jest.Mock).mockReturnValue('/products');
    // Default search params
    (useSearchParams as jest.Mock).mockReturnValue({
      toString: () => '',
      get: () => null,
      getAll: () => [],
      has: () => false,
      forEach: () => {},
      entries: () => [],
      keys: () => [],
      values: () => [],
    });
  });

  it('calls router.push with correct query when a category is checked', async () => {
    const { container } = render(<ProductSidebar />);

    const mobilesCheckbox = screen.getByTestId('mock-cat-Mobiles');
    fireEvent.click(mobilesCheckbox);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/products?category=Mobiles', { scroll: false });
    });
  });

  it('retains existing query params when a new filter is added', async () => {
    (useSearchParams as jest.Mock).mockReturnValue({
      toString: () => 'brand=Apple',
      get: (key: string) => key === 'brand' ? 'Apple' : null,
      getAll: () => [],
      has: () => true,
      forEach: () => {},
      entries: () => [],
      keys: () => [],
      values: () => [],
    });

    const { container } = render(<ProductSidebar />);

    const electronicsCheckbox = screen.getByTestId('mock-cat-Electronics');
    fireEvent.click(electronicsCheckbox);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/products?brand=Apple&category=Electronics', { scroll: false });
    });
  });
});
