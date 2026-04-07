import { renderHook, act, waitFor } from '@testing-library/react';
import { useAuthHydration, useAuthStore } from '@/features/auth/store/authStore';
import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

const createMockToken = (payload: object) => {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  const sig = btoa('signature');
  return `${header}.${body}.${sig}`;
};

const mockValidToken = createMockToken({
  sub: 'user-abc',
  role: 'ROLE_ADMIN',
  email: 'admin@orchestrix.com',
  exp: 9999999999,
});

describe('useAuthHydration - Zustand Auth Store', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.setState({
      token: null,
      user: null,
      profileImageUrl: null,
      isAuthenticated: false,
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('setAuth - JWT Token Decoding', () => {
    it('should decode valid JWT and set user with correct claims', async () => {
      const { result } = renderHook(() => useAuthHydration());

      await waitFor(() => {
        expect(result.current.isHydrated).toBe(true);
      });

      act(() => {
        result.current.setAuth(mockValidToken);
      });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(true);
        expect(result.current.token).toBe(mockValidToken);
        expect(result.current.user).not.toBeNull();
        expect(result.current.user?.id).toBe('user-abc');
        expect(result.current.user?.role).toBe('ROLE_ADMIN');
        expect(result.current.user?.email).toBe('admin@orchestrix.com');
      });
    });

    it('should handle invalid JWT gracefully', async () => {
      const { result } = renderHook(() => useAuthHydration());

      await waitFor(() => {
        expect(result.current.isHydrated).toBe(true);
      });

      const invalidToken = 'not.a.valid.jwt';

      act(() => {
        result.current.setAuth(invalidToken);
      });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(false);
        expect(result.current.token).toBeNull();
        expect(result.current.user).toBeNull();
      });
    });
  });

  describe('logout - Clear Auth State', () => {
    it('should clear token, user, and isAuthenticated on logout', async () => {
      const { result } = renderHook(() => useAuthHydration());

      await waitFor(() => {
        expect(result.current.isHydrated).toBe(true);
      });

      act(() => {
        result.current.setAuth(mockValidToken);
      });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(true);
      });

      act(() => {
        result.current.logout();
      });

      await waitFor(() => {
        expect(result.current.token).toBeNull();
        expect(result.current.user).toBeNull();
        expect(result.current.isAuthenticated).toBe(false);
      });
    });
  });

  describe('setProfileImageUrl', () => {
    it('should update profileImageUrl', async () => {
      const { result } = renderHook(() => useAuthHydration());

      await waitFor(() => {
        expect(result.current.isHydrated).toBe(true);
      });

      const imageUrl = 'https://example.com/user-profile.jpg';

      act(() => {
        result.current.setProfileImageUrl(imageUrl);
      });

      await waitFor(() => {
        expect(result.current.profileImageUrl).toBe(imageUrl);
      });
    });
  });

  describe('Shared State', () => {
    it('should share state across multiple hook instances', async () => {
      const { result: hook1 } = renderHook(() => useAuthHydration());
      const { result: hook2 } = renderHook(() => useAuthHydration());

      await waitFor(() => {
        expect(hook1.current.isHydrated).toBe(true);
        expect(hook2.current.isHydrated).toBe(true);
      });

      act(() => {
        hook1.current.setAuth(mockValidToken);
      });

      await waitFor(() => {
        expect(hook2.current.isAuthenticated).toBe(true);
        expect(hook2.current.token).toBe(mockValidToken);
      });
    });
  });
});
