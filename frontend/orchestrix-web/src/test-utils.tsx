import React, { ReactElement, ReactNode } from 'react';
import { render, RenderOptions, RenderResult } from '@testing-library/react';
import { useAuthStore, AuthUser } from '@/features/auth/store/authStore';
import { useCartStore, CartItem } from '@/features/cart/store/cartStore';

interface CustomProvidersProps {
  children: ReactNode;
}

function TestProviders({ children }: CustomProvidersProps) {
  return <>{children}</>;
}

interface PreloadedState {
  auth?: Partial<ReturnType<typeof useAuthStore.getState>>;
  cart?: Partial<ReturnType<typeof useCartStore.getState>>;
}

function preloadState(state: PreloadedState) {
  if (state.auth) {
    const authState = useAuthStore.getState();
    if (state.auth.token !== undefined) {
      useAuthStore.setState({ token: state.auth.token });
    }
    if (state.auth.user !== undefined) {
      useAuthStore.setState({ user: state.auth.user });
    }
    if (state.auth.isAuthenticated !== undefined) {
      useAuthStore.setState({ isAuthenticated: state.auth.isAuthenticated });
    }
    if (state.auth.profileImageUrl !== undefined) {
      useAuthStore.setState({ profileImageUrl: state.auth.profileImageUrl });
    }
  }
  if (state.cart) {
    const cartState = useCartStore.getState();
    if (state.cart.items !== undefined) {
      useCartStore.setState({ items: state.cart.items });
    }
    if (state.cart.guestId !== undefined) {
      useCartStore.setState({ guestId: state.cart.guestId });
    }
  }
}

interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  preloadedState?: PreloadedState;
}

function customRender(
  ui: ReactElement,
  options?: CustomRenderOptions
): RenderResult {
  const { preloadedState, ...restOptions } = options || {};

  if (preloadedState) {
    preloadState(preloadedState);
  }

  return render(ui, {
    wrapper: TestProviders,
    ...restOptions,
  });
}

export * from '@testing-library/react';
export { customRender as render };
export type { CustomRenderOptions, PreloadedState };