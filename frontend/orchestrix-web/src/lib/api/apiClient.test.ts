import { secureFetch } from './apiClient';
import { useAuthStore } from '@/features/auth/store/authStore';

// Mock authStore to capture `.logout()` trigger assertions
jest.mock('@/features/auth/store/authStore', () => {
  const mockLogout = jest.fn();
  return {
    useAuthStore: {
      getState: () => ({
        logout: mockLogout,
      }),
    },
  };
});

describe('apiClient secureFetch interceptors', () => {

  const originalWindowLocation = window.location;

  beforeAll(() => {
    // Mock window.location.href to avoid JSDOM navigation error crashes
    Object.defineProperty(window, 'location', {
      value: { href: '' },
      writable: true,
    });
  });

  afterAll(() => {
    Object.defineProperty(window, 'location', {
      value: originalWindowLocation,
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    window.location.href = '';
  });

  test('secureFetch - 200 OK proceeds normally', async () => {
    const mockResponse = new Response(JSON.stringify({ data: 'success' }), { status: 200 });
    global.fetch = jest.fn().mockResolvedValue(mockResponse);

    const res = await secureFetch('/api/test');

    expect(res.status).toBe(200);
    expect(useAuthStore.getState().logout).not.toHaveBeenCalled();
    expect(window.location.href).toBe('');
  });

  test('secureFetch - 401 status triggers logout and redirect', async () => {
    const mockResponse = new Response(null, { status: 401 });
    global.fetch = jest.fn().mockResolvedValue(mockResponse);

    const res = await secureFetch('/api/protected');

    expect(res.status).toBe(401);

    // 1. Clears Auth store
    expect(useAuthStore.getState().logout).toHaveBeenCalledTimes(1);

    // 2. Redirects user to login landing guards
    expect(window.location.href).toBe('/login');
  });
});
