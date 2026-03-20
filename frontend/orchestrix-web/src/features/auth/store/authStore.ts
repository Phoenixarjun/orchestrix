import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { jwtDecode } from 'jwt-decode';
import { useState, useEffect } from 'react';
import { useCartStore } from '@/features/cart/store/cartStore';

// ==========================================
// TYPESCRIPT INTERFACES
// ==========================================

export interface AuthUser {
  id: string; // The UUID from the token's 'sub' claim
  role: string; // e.g., 'ROLE_CUSTOMER', 'ROLE_BPO', 'ROLE_ADMIN'
  email: string; // Email from the token's 'email' claim
}

export interface AuthState {
  token: string | null;
  user: AuthUser | null;
  profileImageUrl: string | null; // Cached profile image from API
  isAuthenticated: boolean;
  setAuth: (token: string) => void;
  setProfileImageUrl: (url: string | null) => void;
  logout: () => void;
  checkAuth: () => void;
}

// Interface for the JWT Payload structure
interface JwtPayload {
  sub: string;
  role: string;
  email: string;
  exp: number;
}

// ==========================================
// ZUSTAND STORE
// ==========================================

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // INITIAL STATE
      token: null,
      user: null,
      profileImageUrl: null,
      isAuthenticated: false,

      // ACTIONS
      setAuth: (token: string) => {
        try {
          // 1. Decode the token to extract user claims
          const decoded = jwtDecode<JwtPayload>(token);

          // 2. Map claims to our AuthUser interface
          const user: AuthUser = {
            id: decoded.sub,
            role: decoded.role,
            email: decoded.email,
          };

          // 3. Update the global state
          set({
            token,
            user,
            isAuthenticated: true,
          });
        } catch (error) {
          console.error('Failed to decode JWT token:', error);
          set({ token: null, user: null, isAuthenticated: false });
        }
      },

      setProfileImageUrl: (url: string | null) => {
        set({ profileImageUrl: url });
      },

      logout: () => {
        // Clear local cart state FIRST (preserves Redis backend cart)
        useCartStore.getState().clearLocalState();
        // Then clear auth state
        set({ token: null, user: null, profileImageUrl: null, isAuthenticated: false });
        // NOTE: In Next.js App Router, true logout also requires clearing the httpOnly cookie via a Server Action or Route Handler!
      },

      checkAuth: () => {
        // Optional utility to verify token expiration manually if needed.
        // Zustand persist handles hydration, this is for runtime checks.
        const currentToken = get().token;
        if (currentToken) {
          try {
            const decoded = jwtDecode<JwtPayload>(currentToken);
            // Check if token is expired (exp is in seconds, Date.now() is ms)
            if (decoded.exp * 1000 < Date.now()) {
              get().logout();
            }
          } catch {
            get().logout();
          }
        }
      },
    }),
    {
      name: 'orchestrix-auth', // localStorage key
      storage: createJSONStorage(() => localStorage),
      // Only persist the token, user, and isAuthenticated state
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        profileImageUrl: state.profileImageUrl,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

// ==========================================
// HYDRATION HOOK (SSR SAFETY)
// ==========================================
// Because Next.js SSR executes on the server where localStorage doesn't exist,
// calling `useAuthStore` directly in a component can cause a hydration mismatch error:
// (Server renders default state, Client sees localStorage state).
// This hook ensures we only consume the *actual* persisted state *after* the client mounts.

export function useAuthHydration() {
  const [isHydrated, setIsHydrated] = useState(false);
  const authState = useAuthStore();

  useEffect(() => {
    setIsHydrated(true);
    // Optionally check if token is expired on mount
    useAuthStore.getState().checkAuth();
  }, []);

  // Return a safe default to the server, and the actual state to the client
  return {
    isHydrated,
    token: isHydrated ? authState.token : null,
    user: isHydrated ? authState.user : null,
    profileImageUrl: isHydrated ? authState.profileImageUrl : null,
    isAuthenticated: isHydrated ? authState.isAuthenticated : false,
    setAuth: authState.setAuth,
    setProfileImageUrl: authState.setProfileImageUrl,
    logout: authState.logout,
  };
}
