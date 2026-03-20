# Orchestrix Phase 6 Frontend: Distributed Checkout UI, State Hydration, and Enterprise Admin Portal

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Architecture Overview](#2-architecture-overview)
3. [Global State Management - Zustand](#3-global-state-management---zustand)
4. [API Layer & Security Interceptors](#4-api-layer--security-interceptors)
5. [Cart & Checkout Flow](#5-cart--checkout-flow)
6. [Enterprise Admin Portal](#6-enterprise-admin-portal)
7. [Toast Notification System](#7-toast-notification-system)
8. [Reusable Layout Components](#8-reusable-layout-components)
9. [User Journey Flows](#9-user-journey-flows)
10. [File Inventory](#10-file-inventory)
11. [Configuration Reference](#11-configuration-reference)

---

## 1. Executive Summary

### 1.1 Phase 6 Frontend Objectives

Phase 6 elevated the Orchestrix frontend from a basic catalog viewer into a fully secure, enterprise-grade e-commerce interface. Built on **Next.js 14 (App Router)**, the primary objectives were:

| Objective | Solution | Impact |
|-----------|----------|--------|
| Resilient checkout flow | Idempotent checkout with wallet integration | Prevents duplicate orders |
| Browser-backend state sync | Zustand with `persist` middleware + hydration hooks | Zero hydration mismatches |
| Session Bleed prevention | `clearLocalState()` method on logout | No cart data leakage |
| Silent auth failure handling | Global 401 interceptor with `secureFetch` | No dead buttons mid-session |
| Admin scalability | Modular RBAC dashboard with reusable Sidebar | Future-proof portal architecture |
| Enterprise B2B procurement | Fund request workflow with partial approval | Full audit trail |
| Optimistic UI | Immediate state updates with rollback | FAANG-level UX responsiveness |

### 1.2 Technology Stack

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         PHASE 6 FRONTEND STACK                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Framework        Next.js 14 (App Router)                                   │
│  Language         TypeScript (strict mode)                                   │
│  State Management Zustand with persist middleware                            │
│  Styling          Tailwind CSS + shadcn/ui components                       │
│  API Client       Native fetch + secureFetch wrapper                         │
│  Forms            React Hook Form + Zod validation                          │
│  Icons            Lucide React                                              │
│  HTTP Security    httpOnly cookies + JWT in memory                          │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1.3 Directory Structure

```
frontend/orchestrix-web/src/
├── app/                          # Next.js App Router pages
│   ├── cart/page.tsx             # Shopping cart
│   ├── checkout/page.tsx         # Checkout flow
│   ├── order-confirmation/       # Post-checkout success
│   │   └── [orderId]/page.tsx
│   ├── admin-dashboard/          # RBAC protected admin
│   │   ├── layout.tsx            # Admin shell with RBAC guard
│   │   ├── products/page.tsx      # Product management
│   │   └── wallet-requests/page.tsx # Fund request approval
│   └── layout.tsx                # Root layout with providers
│
├── components/
│   ├── layout/
│   │   ├── Navbar.tsx            # Global navigation
│   │   └── Sidebar.tsx           # Reusable navigation sidebar
│   ├── toast/
│   │   └── ToastProvider.tsx     # Global notification system
│   └── ui/                       # shadcn/ui component library
│
├── features/                     # Feature-based modules
│   ├── auth/
│   │   ├── store/authStore.ts    # Authentication state
│   │   └── __tests__/            # Comprehensive test suite
│   ├── cart/
│   │   ├── store/cartStore.ts    # Cart state + hydration
│   │   ├── api/cart.api.ts       # Cart API operations
│   │   └── api/mergeApi.ts       # Guest→user cart merge
│   ├── checkout/
│   │   └── api/checkout.api.ts  # Checkout, wallet, fund requests
│   ├── products/
│   │   └── api/fetchProductsByIds.ts  # Bulk product enrichment
│   ├── admin/
│   │   ├── api/adminProducts.ts  # Admin CRUD operations
│   │   ├── components/           # Admin UI components
│   │   └── __tests__/           # Admin component tests
│   └── inventory/
│       └── api/inventory.api.ts  # Real-time stock management
│
└── lib/
    ├── api/
    │   ├── apiClient.ts          # secureFetch wrapper
    │   ├── auth.ts               # Server-side auth actions
    │   └── client.ts             # Axios alternative
    ├── constants/env.ts          # Environment variable access
    └── utils.ts                  # Utility functions
```

---

## 2. Architecture Overview

### 2.1 Frontend-Backend Communication Pattern

```
┌────────────────────────────────────────────────────────────────────────────────┐
│                     FRONTEND-BACKEND COMMUNICATION FLOW                          │
│                                                                                │
│  Browser (Next.js)                    Spring Cloud Gateway                     │
│  ─────────────────                    ─────────────────────                     │
│      │                                       │                                 │
│      │  ┌─────────────────────────────────────┼─────────────────────────────┐   │
│      │  │                                     │                             │   │
│      │  │  secureFetch()                      │                             │   │
│      │  │    │                                │                             │   │
│      │  │    │  1. Extract JWT from Zustand  │                             │   │
│      │  │    │  2. Attach to Authorization   │                             │   │
│      │  │    │     Header                    │                             │   │
│      │  │    │                               │                             │   │
│      │  │    │  ─────────────────────────────┼────────────────────────►   │   │
│      │  │    │                               │  Gateway strips headers,    │   │
│      │  │    │                               │  verifies JWT, injects     │   │
│      │  │    │                               │  trusted X-User-Id         │   │
│      │  │    │                               │                             │   │
│      │  │    │  ◄───────────────────────────┼─────────────────────────   │   │
│      │  │    │  Response                      │                             │   │
│      │  │    │                               │                             │   │
│      │  │    │  ┌────────────────────────────┴──────────────┐              │   │
│      │  │    │  │                                               │              │   │
│      │  │    │  │  3. Check status code:                      │              │   │
│      │  │    │  │                                               │              │   │
│      │  │    │  │  • 200-299: Return response to caller        │              │   │
│      │  │    │  │                                               │              │   │
│      │  │    │  │  • 401: Intercept, logout(), redirect /login │              │   │
│      │  │    │  │                                               │              │   │
│      │  │    │  │  • 4xx/5xx: Return error for caller to handle│              │   │
│      │  │    │  │                                               │              │   │
│      │  │    │  └───────────────────────────────────────────────┘              │   │
│      │  │    │                                                                │   │
│      │  └────┘                                                                │   │
│      │                                                                        │   │
│      └────────────────────────────────────────────────────────────────────────┘   │
│                                                                                │
└────────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 State Persistence Architecture

```
┌────────────────────────────────────────────────────────────────────────────────┐
│                         STATE PERSISTENCE LAYERS                                │
│                                                                                │
│  ┌──────────────────────────────────────────────────────────────────────────┐  │
│  │                         Zustand Store (Memory)                            │  │
│  │  ┌─────────────────┐           ┌─────────────────┐                      │  │
│  │  │   authStore     │           │   cartStore     │                      │  │
│  │  ├─────────────────┤           ├─────────────────┤                      │  │
│  │  │ • token         │           │ • items[]       │                      │  │
│  │  │ • user          │           │ • guestId       │                      │  │
│  │  │ • profileImage  │           │ • addItem()     │                      │  │
│  │  │ • isAuthenticated│           │ • removeItem()  │                      │  │
│  │  │ • logout()      │           │ • updateQty()    │                      │  │
│  │  └─────────────────┘           │ • clearLocal()   │                      │  │
│  │                               └─────────────────┘                      │  │
│  └──────────────────────────────────────────────────────────────────────────┘  │
│                                        │                                       │
│                              Persisted via Zustand `persist`                    │
│                                        │                                       │
│                                        ▼                                       │
│  ┌──────────────────────────────────────────────────────────────────────────┐  │
│  │                         localStorage                                      │  │
│  │  ┌─────────────────────────────────┬────────────────────────────────┐   │  │
│  │  │  orchestrix-auth                │  orchestrix-cart               │   │  │
│  │  ├─────────────────────────────────┼────────────────────────────────┤   │  │
│  │  │  {                               │  {                             │   │  │
│  │  │    "state": {                   │    "state": {                   │   │  │
│  │  │      "token": "eyJ...",         │      "items": [...],            │   │  │
│  │  │      "user": {...},              │      "guestId": "guest_xyz"    │   │  │
│  │  │      "isAuthenticated": true      │    },                          │   │  │
│  │  │    },                            │    "version": 0                 │   │  │
│  │  │    "version": 0                  │  }                             │   │  │
│  │  │  }                               │                                │   │  │
│  │  └─────────────────────────────────┴────────────────────────────────┘   │  │
│  └──────────────────────────────────────────────────────────────────────────┘  │
│                                                                                │
│  SSR Hydration:                                                                │
│  ┌──────────────────────────────────────────────────────────────────────────┐  │
│  │  Server renders with default state (empty cart, not authenticated)        │  │
│  │                                                                              │  │
│  │  Client hydrates:                                                           │  │
│  │  • useAuthHydration() waits for localStorage to populate                   │  │
│  │  • useCartHydration() waits for localStorage to populate                   │  │
│  │  • Returns isHydrated: false until ready                                  │  │
│  │  • Components show loading state until hydration completes                 │  │
│  └──────────────────────────────────────────────────────────────────────────┘  │
│                                                                                │
└────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Global State Management - Zustand

### 3.1 Authentication Store (`authStore.ts`)

**File:** `src/features/auth/store/authStore.ts`

**Architecture:**

```typescript
export interface AuthState {
  token: string | null;
  user: AuthUser | null;
  profileImageUrl: string | null;
  isAuthenticated: boolean;
  setAuth: (token: string) => void;
  setProfileImageUrl: (url: string | null) => void;
  logout: () => void;
  checkAuth: () => void;
}

export interface AuthUser {
  id: string;      // UUID from JWT 'sub' claim
  role: string;    // 'ROLE_CUSTOMER', 'ROLE_ADMIN', etc.
  email: string;   // From JWT 'email' claim
}
```

**Key Implementation Details:**

1. **JWT Decoding:** Uses `jwtDecode` to extract claims without verification (verification done at Gateway)

2. **Persistence Configuration:**
```typescript
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      profileImageUrl: null,
      isAuthenticated: false,
      // ... methods
    }),
    {
      name: 'orchestrix-auth',           // localStorage key
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        profileImageUrl: state.profileImageUrl,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
```

3. **Hydration Hook - SSR Safety:**
```typescript
export function useAuthHydration() {
  const [isHydrated, setIsHydrated] = useState(false);
  const authState = useAuthStore();
  
  useEffect(() => {
    setIsHydrated(true);
    useAuthStore.getState().checkAuth();  // Verify token expiration
  }, []);
  
  return {
    isHydrated,
    token: isHydrated ? authState.token : null,
    user: isHydrated ? authState.user : null,
    isAuthenticated: isHydrated ? authState.isAuthenticated : false,
    // ...
  };
}
```

**Why This Matters:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                   SSR HYDRATION MISMATCH PREVENTION                          │
│                                                                             │
│  Without Hydration Hook:                                                    │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Server renders: isAuthenticated = false (default state)           │   │
│  │  Client hydrates: isAuthenticated = true (from localStorage)        │   │
│  │                                                                      │   │
│  │  Result: React Warning "Hydration failed because initial UI..."     │   │
│  │          Possible layout shift, incorrect UI flash                   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  With Hydration Hook:                                                       │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Server renders: isHydrated = false → Loading skeleton shown        │   │
│  │  Client hydrates: isHydrated = false → Same skeleton               │   │
│  │  Client mounts: useEffect fires → isHydrated = true → Real UI       │   │
│  │                                                                      │   │
│  │  Result: Perfect hydration match, no warnings!                       │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Cart Store (`cartStore.ts`)

**File:** `src/features/cart/store/cartStore.ts`

**Architecture:**

```typescript
export interface CartItem {
  productId: string;
  name?: string;
  price?: number;
  quantity: number;
  imageUrl?: string;
}

export interface CartState {
  items: CartItem[];
  guestId: string | null;
  addItem: (item: Omit<CartItem, 'quantity'>, quantity: number) => void;
  removeItem: (productId: string, token?: string | null) => Promise<boolean>;
  updateQuantity: (productId: string, quantity: number, token?: string | null) => Promise<boolean>;
  clearCart: (token?: string | null) => Promise<boolean>;
  clearLocalState: () => void;  // NEW in Phase 6 - Pure local wipe
  syncWithBackend: (token: string) => Promise<boolean>;
  mergeGuestCart: (token: string, guestCart: CartItem[]) => Promise<boolean>;
  fetchCartFromBackend: (token: string) => Promise<boolean>;
  getTotalItems: () => number;
  getSubtotal: () => number;
}
```

### 3.3 Session Bleed Prevention - `clearLocalState()`

**Critical Phase 6 Addition:**

```typescript
clearLocalState: () => {
  // 1. Clear in-memory state
  set({ items: [], guestId: generateGuestId() });
  
  // 2. Remove persisted state from localStorage
  if (typeof window !== 'undefined') {
    localStorage.removeItem('orchestrix-cart');
  }
},
```

**Why This Is Critical:**

| Scenario | Without `clearLocalState()` | With `clearLocalState()` |
|----------|----------------------------|-------------------------|
| User A logs out | Cart stays in localStorage | Cart wiped |
| User B uses same browser | User A's cart visible | Clean slate |
| User A logs back in | Stale cart shown | Fresh Redis cart loaded |
| Backend Redis | Cart preserved (no API call) | Cart preserved |

**Integration in Logout Flow:**

```typescript
// authStore.ts - logout method
logout: () => {
  // 1. Clear local cart state FIRST (preserves Redis backend cart)
  useCartStore.getState().clearLocalState();
  
  // 2. Then clear auth state
  set({ token: null, user: null, profileImageUrl: null, isAuthenticated: false });
},
```

### 3.4 Optimistic UI Pattern

**The Pattern:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        OPTIMISTIC UI UPDATE FLOW                             │
│                                                                             │
│  User clicks "Remove Item"                                                   │
│  ─────────────────────────                                                   │
│       │                                                                      │
│       │  1. Capture previous state                                          │
│       │     previousItems = [...items]                                       │
│       │                                                                      │
│       │  2. IMMEDIATELY update UI                                          │
│       │     set({ items: filtered })  ◄── Instant feedback                 │
│       │                                                                      │
│       │  3. Fire backend API request                                        │
│       │     removeItemBackend(token, productId)                             │
│       │                                                                      │
│       │  ┌──────────────────────────────────────────────────────────────┐   │
│       │  │                    SUCCESS PATH                             │   │
│       │  ├──────────────────────────────────────────────────────────────┤   │
│       │  │  Backend returns 200 OK                                     │   │
│       │  │  UI already shows correct state - no action needed!         │   │
│       │  └──────────────────────────────────────────────────────────────┘   │
│       │                                                                      │
│       │  ┌──────────────────────────────────────────────────────────────┐   │
│       │  │                    FAILURE PATH                              │   │
│       │  ├──────────────────────────────────────────────────────────────┤   │
│       │  │  Backend returns 400/500                                    │   │
│       │  │                                                              │   │
│       │  │  1. Revert to previous state                                │   │
│       │  │     set({ items: previousItems })  ◄── Rollback             │   │
│       │  │                                                              │   │
│       │  │  2. Show error toast                                        │   │
│       │  │     showToast('Failed to remove item', 'error')             │   │
│       │  │                                                              │   │
│       │  │  Result: User sees error but cart shows correct state       │   │
│       │  └──────────────────────────────────────────────────────────────┘   │
│       │                                                                      │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Implementation:**

```typescript
removeItem: async (productId, token) => {
  const previousItems = get().items;  // Capture state
  
  // Optimistic update - immediate UI feedback
  set((state) => ({
    items: currentItems.filter((i) => i.productId !== productId),
  }));
  
  // Backend API call
  if (token) {
    const success = await removeItemBackend(token, productId);
    if (!success) {
      // ROLLBACK on failure
      set({ items: previousItems });
      return false;
    }
  }
  
  return true;
},
```

### 3.5 Granular Selectors - Re-render Optimization

**The Problem:**

```typescript
// BAD: Consumes entire store - re-renders on ANY state change
const { token, user, profileImageUrl, isAuthenticated } = useAuthStore();

// GOOD: Each selector only re-renders when specific field changes
const token = useAuthStore((s) => s.token);
const user = useAuthStore((s) => s.user);
const profileImageUrl = useAuthStore((s) => s.profileImageUrl);
const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
```

**Impact:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    RE-RENDER COMPARISON (Navbar Profile Update)              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Monolithic Subscription (Before):                                          │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  useAuthStore() called                                                │   │
│  │      │                                                                 │   │
│  │      ▼                                                                 │   │
│  │  profileImageUrl updated                                              │   │
│  │      │                                                                 │   │
│  │      ▼                                                                 │   │
│  │  ENTIRE Navbar re-renders (including cart badge, theme toggle, etc.)   │   │
│  │                                                                      │   │
│  │  Result: 15 components re-evaluated unnecessarily                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  Granular Selectors (After):                                                │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);       │   │
│  │  const user = useAuthStore((s) => s.user);                           │   │
│  │  const profileImageUrl = useAuthStore((s) => s.profileImageUrl);     │   │
│  │      │                                                                 │   │
│  │      ▼                                                                 │   │
│  │  profileImageUrl updated                                              │   │
│  │      │                                                                 │   │
│  │      ▼                                                                 │   │
│  │  ONLY Avatar component re-renders (subscribed to profileImageUrl)    │   │
│  │                                                                      │   │
│  │  Result: 1 component re-evaluated                                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. API Layer & Security Interceptors

### 4.1 `secureFetch` - Global 401 Handler

**File:** `src/lib/api/apiClient.ts`

**Purpose:** Drop-in replacement for `fetch()` that handles token expiration globally.

```typescript
/**
 * Centralized Fetch Wrapper
 * 
 * All authenticated API calls should route through `secureFetch` so that:
 *   1. A mid-session 401 (expired JWT) automatically clears the auth store and
 *      redirects the user to /login — no silent stale-state, no app crash.
 *   2. A single place owns cross-cutting request concerns.
 * 
 * Public (unauthenticated) calls such as product catalog reads may still use
 * native `fetch()` directly because they carry no auth token and cannot expire.
 */
import { useAuthStore } from '@/features/auth/store/authStore';

export async function secureFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const response = await fetch(url, options);

  if (response.status === 401) {
    // Token has expired or was revoked mid-session.
    // Clear Zustand store AND persisted localStorage state atomically.
    useAuthStore.getState().logout();

    if (typeof window !== 'undefined') {
      // Hard redirect — clears any in-flight React state as well.
      window.location.href = '/login';
    }
  }

  return response;
}
```

**Flow Diagram:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    SECUREFETCH 401 INTERCEPTION FLOW                          │
│                                                                             │
│  1. API Call Sent                                                          │
│     fetch('/api/orders/checkout')                                          │
│                                                                             │
│  2. JWT Expired Mid-Session                                                │
│     ┌─────────────────────────────────────────────────────────────────────┐ │
│     │  Gateway returns 401 Unauthorized                                   │ │
│     │  (Token expired, user still clicking around)                       │ │
│     └─────────────────────────────────────────────────────────────────────┘ │
│                              │                                               │
│                              ▼                                               │
│  3. secureFetch Intercepts                                                 │
│     ┌─────────────────────────────────────────────────────────────────────┐ │
│     │  response.status === 401                                            │ │
│     │      │                                                              │ │
│     │      ▼                                                              │ │
│     │  useAuthStore.getState().logout()                                  │ │
│     │      │                                                              │ │
│     │      ├──► token = null                                             │ │
│     │      ├──► user = null                                              │ │
│     │      ├──► isAuthenticated = false                                  │ │
│     │      ├──► Cart wiped (via clearLocalState)                         │ │
│     │      └──► localStorage cleared                                     │ │
│     └─────────────────────────────────────────────────────────────────────┘ │
│                              │                                               │
│                              ▼                                               │
│  4. Hard Redirect                                                           │
│     window.location.href = '/login'                                         │
│                                                                             │
│  5. User lands on Login Page                                               │
│     No stuck UI state, no dead buttons                                     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Checkout API (`checkout.api.ts`)

**File:** `src/features/checkout/api/checkout.api.ts`

**Key Functions:**

| Function | Endpoint | Purpose |
|----------|----------|---------|
| `fetchUserAddresses()` | `GET /api/users/addresses` | Get saved addresses |
| `fetchWalletBalance()` | `GET /api/wallets/{userId}` | Get wallet balance |
| `submitCheckout()` | `POST /api/orders/checkout` | Place order |
| `createFundRequest()` | `POST /api/wallets/requests` | Request funds |
| `fetchPendingFundRequests()` | `GET /api/wallets/requests/pending` | Admin: get pending |
| `approveFundRequest()` | `PUT /api/wallets/requests/{id}/approve` | Admin: approve |
| `rejectFundRequest()` | `PUT /api/wallets/requests/{id}/reject` | Admin: reject |

**Payload Hardening - Security Critical:**

```typescript
// SECURITY: Frontend does NOT send items or prices to backend
// Backend fetches cart from Redis using X-User-Id header

export interface CheckoutPayload {
  addressId: string;  // Only the address - prices come from Redis
}

export async function submitCheckout(
  token: string,
  idempotencyKey: string,
  payload: CheckoutPayload
): Promise<CheckoutResult> {
  const res = await fetch(`${API_URL}/api/orders/checkout`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'X-Idempotency-Key': idempotencyKey,  // Prevent duplicate orders
    },
    body: JSON.stringify(payload),  // { addressId: "..." } only!
  });
  
  // ...
}
```

**Why This Matters:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                  PAYLOAD TAMPERING ATTACK PREVENTION                         │
│                                                                             │
│  Attack Scenario (Without Hardening):                                       │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  1. Attacker adds item to cart (Product: $1000)                    │   │
│  │  2. Attacker opens DevTools                                        │   │
│  │  3. Attacker modifies request body:                                │   │
│  │     { items: [{productId: "x", price: 0.01, qty: 1}] }             │   │
│  │  4. Order placed with $0.01 price!                                │   │
│  │  5. Profit!                                                        │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  Attack Scenario (With Hardening - Current):                                │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  1. Attacker adds item to cart (Product: $1000)                    │   │
│  │  2. Attacker opens DevTools                                        │   │
│  │  3. Attacker tries to modify request body:                         │   │
│  │     { addressId: "addr-123" }  ◄── Only field allowed!             │   │
│  │  4. Backend fetches cart from Redis using X-User-Id                │   │
│  │  5. Backend looks up product price from materialized view           │   │
│  │  6. Order total: $1000.00 - correct price charged                 │   │
│  │  7. Attacker fails!                                                │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4.3 Idempotency Key Pattern

**Implementation:**

```typescript
// Client generates unique key for each checkout attempt
export function generateIdempotencyKey(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
}

// Usage in checkout
const idempotencyKey = generateIdempotencyKey();
const result = await submitCheckout(token, idempotencyKey, payload);
```

**Why Idempotency Keys Matter:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      IDEMPOTENCY KEY FLOW                                   │
│                                                                             │
│  Without Idempotency Key:                                                  │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  User clicks "Place Order" (slow network)                           │   │
│  │       │                                                              │   │
│  │       ▼                                                              │   │
│  │  Request sent, server processes...                                  │   │
│  │       │                                                              │   │
│  │       ▼                                                              │   │
│  │  User impatient, clicks "Place Order" again                          │   │
│  │       │                                                              │   │
│  │       ▼                                                              │   │
│  │  DUPLICATE ORDER CREATED!                                           │   │
│  │  User charged twice!                                                 │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  With Idempotency Key:                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  User clicks "Place Order"                                          │   │
│  │  X-Idempotency-Key: "1700000000000-abc123"                         │   │
│  │       │                                                              │   │
│  │       ▼                                                              │   │
│  │  Request sent, server processes...                                  │   │
│  │       │                                                              │   │
│  │       ▼                                                              │   │
│  │  User impatient, clicks "Place Order" again                          │   │
│  │  X-Idempotency-Key: "1700000000001-xyz789"  ◄── Different key!      │   │
│  │       │                                                              │   │
│  │       ▼                                                              │   │
│  │  Backend: Different key, check idempotency...                      │   │
│  │  No existing order with this key - CREATE NEW ORDER?               │   │
│  │       │                                                              │   │
│  │       ▼                                                              │   │
│  │  [Race condition window - second order still created]                │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  With Idempotency Key (Rapid Double-Click):                                │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  User double-clicks "Place Order" (within 100ms)                   │   │
│  │  Key 1: "1700000000000-abc123"                                     │   │
│  │  Key 2: "1700000000000-abc123"  ◄── SAME KEY!                      │   │
│  │       │                                                              │   │
│  │       ▼                                                              │   │
│  │  Request 1 starts processing                                        │   │
│  │  Request 2 starts processing                                        │   │
│  │       │                                                              │   │
│  │       ▼                                                              │   │
│  │  Request 2 hits DB constraint: idempotency_key UNIQUE               │   │
│  │       │                                                              │   │
│  │       ▼                                                              │   │
│  │  Request 2: "Order already exists, returning existing order"        │   │
│  │  User sees success, but only ONE order created!                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Cart & Checkout Flow

### 5.1 Cart Page (`cart/page.tsx`)

**Features:**

| Feature | Implementation |
|---------|----------------|
| Quantity controls | +/- buttons with optimistic updates |
| Product enrichment | Fetches real-time names, prices, images |
| Unavailable products | Warning banner for removed items |
| Clear cart confirmation | Dialog with item count |
| Guest → Auth flow | Syncs cart on login, redirects if unauthenticated |
| Tax calculation | 8% tax rate applied to subtotal |

**Key State Management:**

```typescript
const {
  items,
  subtotal,
  totalItems,
  updateQuantity,
  removeItem,
  clearCart,
  syncWithBackend,
  isAuthenticated,
  token,
  isHydrated,
} = useCartHydration();
```

**Unavailable Product Detection:**

```typescript
const validItems = items.filter((item): item is CartItem => {
  if (!item.name || item.price === undefined || item.price === 0) {
    console.warn(`[Cart] Removing unavailable product: ${item.productId}`);
    return false;
  }
  return true;
});
```

### 5.2 Checkout Page (`checkout/page.tsx`)

**Layout:**

```
┌────────────────────────────────────────────────────────────────────────────────┐
│                              CHECKOUT PAGE LAYOUT                               │
│                                                                                │
│  ┌─────────────────────────────────────────┐  ┌────────────────────────────┐   │
│  │                                         │  │      ORDER SUMMARY        │   │
│  │  ┌─────────────────────────────────┐   │  │                            │   │
│  │  │  📍 Shipping Address            │   │  │  [Cart Items Preview]      │   │
│  │  │  ────────────────────────────   │   │  │                            │   │
│  │  │  ○ 123 Main St [Default]        │   │  │  Subtotal:      $100.00   │   │
│  │  │  ○ 456 Oak Ave                  │   │  │  Tax (8%):       $8.00   │   │
│  │  │  ○ 789 Pine Rd                  │   │  │  ─────────────────────   │   │
│  │  └─────────────────────────────────┘   │  │  Total:         $108.00   │   │
│  │                                         │  │                            │   │
│  │  ┌─────────────────────────────────┐   │  │  ┌──────────────────────┐ │   │
│  │  │  💳 Payment Method              │   │  │  │   PLACE ORDER      │ │   │
│  │  │  ────────────────────────────   │   │  │  │   (Disabled until   │ │   │
│  │  │  Wallet Balance: $500.00        │   │  │  │    all fields set) │ │   │
│  │  │  ✓ Sufficient balance          │   │  │  └──────────────────────┘ │   │
│  │  └─────────────────────────────────┘   │  │                            │   │
│  │                                         │  │  🔒 Secure checkout       │   │
│  └─────────────────────────────────────────┘  └────────────────────────────┘   │
│                                                                                │
└────────────────────────────────────────────────────────────────────────────────┘
```

**Wallet Integration Logic:**

```typescript
const TAX_RATE = 0.08;
const estimatedTax = subtotal * TAX_RATE;
const finalTotal = subtotal + estimatedTax;
const deficit = finalTotal - (wallet?.balance ?? 0);
const hasInsufficientFunds = wallet ? wallet.balance < finalTotal : true;

// Dynamic button states
const canPlaceOrder = selectedAddressId && !hasInsufficientFunds && items.length > 0 && !isProcessing;

// Button shows appropriate state
<Button disabled={!canPlaceOrder}>
  {!selectedAddressId ? (
    'Select Shipping Address'
  ) : hasInsufficientFunds ? (
    'Insufficient Funds'
  ) : (
    'Place Order'
  )}
</Button>
```

**Fund Request Modal (Insufficient Funds):**

```typescript
const openRequestFundsModal = () => {
  // Pre-fill with deficit amount
  setRequestAmount(deficit > 0 ? deficit.toFixed(2) : '');
  setShowRequestFundsModal(true);
};

const handleSubmitFundRequest = async () => {
  const result = await createFundRequest(token, parseFloat(requestAmount));
  if (result) {
    showToast('Fund request submitted successfully!', 'success');
    // Reload wallet to show new balance
    const walletData = await fetchWalletBalance(token, user.id);
    setWallet(walletData);
  }
};
```

### 5.3 Order Confirmation Page

**File:** `src/app/order-confirmation/[orderId]/page.tsx`

**Features:**

| Feature | Implementation |
|---------|----------------|
| Success animation | CheckCircle2 with ping effect |
| Order ID display | Monospace font, copyable |
| Navigation | View Orders, Continue Shopping |
| Cart cleanup | Cart already cleared by checkout flow |

**Animation Implementation:**

```typescript
const [isVisible, setIsVisible] = useState(false);

useEffect(() => {
  const timer = setTimeout(() => setIsVisible(true), 100);
  return () => clearTimeout(timer);
}, []);

// CSS transition
<div className={`transition-all duration-700 ease-out ${
  isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
}`}>
  {/* Content */}
</div>
```

---

## 6. Enterprise Admin Portal

### 6.1 Admin Dashboard Layout (`admin-dashboard/layout.tsx`)

**RBAC Guard Implementation:**

```typescript
export default function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isHydrated, isAuthenticated, user } = useAuthHydration();

  useEffect(() => {
    // Guard: Redirect non-admins
    if (isHydrated && (!isAuthenticated || user?.role !== 'ROLE_ADMIN')) {
      router.replace('/');
    }
  }, [isHydrated, isAuthenticated, user, router]);

  // Loading state while verifying auth
  if (!isHydrated || !isAuthenticated || user?.role !== 'ROLE_ADMIN') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <ShieldCheck className="h-16 w-16 animate-spin text-brand-accent" />
        <p>Verifying access...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar title="Admin Portal" links={adminLinks} />
      <main>{children}</main>
    </div>
  );
}
```

**Route Protection Flow:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        RBAC ROUTE PROTECTION FLOW                            │
│                                                                             │
│  User navigates to /admin-dashboard/products                                 │
│       │                                                                      │
│       ▼                                                                      │
│  Layout renders:                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  1. Check: isHydrated?                                               │   │
│  │     • No → Show loading spinner                                      │   │
│  │     • Yes → Continue                                                  │   │
│  │                                                                      │   │
│  │  2. Check: isAuthenticated?                                         │   │
│  │     • No → redirect('/')                                            │   │
│  │     • Yes → Continue                                                  │   │
│  │                                                                      │   │
│  │  3. Check: user.role === 'ROLE_ADMIN'?                             │   │
│  │     • No → redirect('/')                                            │   │
│  │     • Yes → Render admin dashboard                                  │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 6.2 Reusable Sidebar Component

**File:** `src/components/layout/Sidebar.tsx`

**Interface:**

```typescript
export interface SidebarLink {
  label: string;
  href: string;
  icon?: LucideIcon;
}

interface SidebarProps {
  title: string;
  links: SidebarLink[];
  className?: string;
}
```

**Active State Detection:**

```typescript
const pathname = usePathname();

const isActive = pathname === link.href || 
                 pathname.startsWith(link.href + '/');

// Renders differently for active/inactive links
<Link className={cn(
  'flex items-center gap-3 px-3 py-2 rounded-lg',
  isActive 
    ? 'bg-brand-accent/10 text-brand-accent'  // Active state
    : 'text-muted-foreground hover:bg-muted'     // Inactive state
)}>
  {Icon && <Icon className="h-4 w-4" />}
  {link.label}
</Link>
```

### 6.3 Product Management (`products/page.tsx`)

**Features:**

| Feature | Implementation |
|---------|----------------|
| Search with debounce | 500ms delay to reduce API calls |
| Category filter | Dropdown with hardcoded options |
| Brand filter | Dropdown with hardcoded options |
| Pagination | Smart page numbers with ellipsis |
| Real-time stock | Fetches from Inventory Service |
| Create/Edit/Delete | Dialog modals with forms |

**Debounced Search:**

```typescript
const [search, setSearch] = useState('');
const [debouncedSearch, setDebouncedSearch] = useState('');

useEffect(() => {
  const timer = setTimeout(() => setDebouncedSearch(search), 500);
  return () => clearTimeout(timer);
}, [search]);

// Fetch only when debounced value changes
useEffect(() => {
  fetchProducts();
}, [fetchProducts]);  // fetchProducts has debouncedSearch in deps
```

**Pagination with Ellipsis:**

```typescript
const getPageNumbers = () => {
  const delta = 2;
  const range = [];
  
  for (let i = Math.max(2, page - delta); i <= Math.min(totalPages - 1, page + delta); i++) {
    range.push(i);
  }
  
  if (page - delta > 2) range.unshift('...');
  if (page + delta < totalPages - 1) range.push('...');
  
  range.unshift(1);
  if (totalPages > 1) range.push(totalPages);
  
  return range;
};
```

### 6.4 Wallet Fund Requests (`wallet-requests/page.tsx`)

**B2B Enterprise Procurement Flow:**

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    B2B FUND REQUEST WORKFLOW                                  │
│                                                                             │
│  Customer                        Admin Portal                                │
│  ────────                        ────────────                                │
│      │                                │                                       │
│      │  1. Adds items to cart        │                                       │
│      │  2. Goes to checkout          │                                       │
│      │  3. Sees "Insufficient Funds" │                                       │
│      │  4. Clicks "Request Funds"    │                                       │
│      │      │                        │                                       │
│      │      ▼                        │                                       │
│      │  5. Enters amount             │                                       │
│      │      │                        │                                       │
│      │      ▼                        │                                       │
│      │  6. Submit request ──────────▶│  POST /api/wallets/requests          │
│      │                                │                                       │
│      │  Status: PENDING               │                                       │
│      │                                │                                       │
│      │                                │  7. Admin reviews request             │
│      │                                │  8. Clicks "Review"                   │
│      │                                │                                       │
│      │                                │  9. Modal shows:                       │
│      │                                │     • User ID                         │
│      │                                │     • Requested: $10,000              │
│      │                                │     • Input: Approved Amount          │
│      │                                │                                       │
│      │                                │  10. Admin enters $5,000 (partial)    │
│      │                                │  11. Clicks "Confirm"                 │
│      │                                │                                       │
│      │  ◀── Wallet updated! ──────────│  PUT /api/wallets/requests/{id}/     │
│      │                                │      approve?approvedAmount=5000      │
│      │  12. Balance increased         │                                       │
│      │  13. Can now checkout          │                                       │
│      │                                │                                       │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Partial Approval Implementation:**

```typescript
const handleOpenApprove = (request: FundRequestResponse) => {
  setSelectedRequest(request);
  setApprovedAmount(request.requestedAmount.toString());  // Default to requested
  setApproveModalOpen(true);
};

const handleApprove = async () => {
  const amount = parseFloat(approvedAmount);
  // Amount may differ from requested (partial approval)
  const result = await approveFundRequest(
    token, 
    selectedRequest.id, 
    isNaN(amount) ? undefined : amount
  );
  // ...
};
```

---

## 7. Toast Notification System

### 7.1 ToastProvider Implementation

**File:** `src/components/toast/ToastProvider.tsx`

**Architecture:**

```typescript
interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return context;
}
```

**Features:**

| Feature | Implementation |
|---------|----------------|
| Auto-dismiss | 3-second timeout |
| Manual dismiss | X button |
| Type variants | success, error, info |
| Stacking | Multiple toasts stack vertically |
| Animations | Slide-in from right |

**Visual Design:**

```typescript
const icons = {
  success: <CheckCircle2 className="h-5 w-5 text-success" />,
  error: <AlertCircle className="h-5 w-5 text-destructive" />,
  info: <Info className="h-5 w-5 text-brand-accent" />,
};

const bgColors = {
  success: 'border-success/20 bg-success/10',
  error: 'border-destructive/20 bg-destructive/10',
  info: 'border-brand-accent/20 bg-brand-accent/10',
};
```

---

## 8. Reusable Layout Components

### 8.1 Navbar Component

**File:** `src/components/layout/Navbar.tsx`

**Features:**

| Feature | Implementation |
|---------|----------------|
| Auth-aware UI | Different content for guest vs authenticated |
| Cart badge | Shows item count with 99+ overflow |
| Admin access | Link visible only for ROLE_ADMIN |
| Theme toggle | Light/dark mode switch |
| Mobile menu | Hamburger menu for small screens |
| Profile image | Fetches and caches on auth |

**Granular Selectors (Performance):**

```typescript
// Individual selectors prevent unnecessary re-renders
const isHydrated = useAuthHydration().isHydrated;
const token = useAuthStore((s) => s.token);
const user = useAuthStore((s) => s.user);
const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
const logout = useAuthStore((s) => s.logout);
const profileImageUrl = useAuthStore((s) => s.profileImageUrl);
```

### 8.2 Sidebar Component

**File:** `src/components/layout/Sidebar.tsx`

**Reusability:**

```typescript
// Admin Dashboard
<Sidebar 
  title="Admin Portal" 
  links={[
    { href: '/admin-dashboard/products', label: 'Products', icon: Package },
    { href: '/admin-dashboard/wallet-requests', label: 'Wallet Requests', icon: Wallet },
  ]} 
/>

// Future: User Dashboard (same component, different props)
<Sidebar 
  title="My Account" 
  links={[
    { href: '/profile', label: 'Profile', icon: User },
    { href: '/orders', label: 'Orders', icon: ShoppingBag },
    { href: '/settings', label: 'Settings', icon: Settings },
  ]} 
/>

// Future: Vendor Portal
<Sidebar 
  title="Vendor Portal" 
  links={[
    { href: '/vendor/products', label: 'My Products', icon: Package },
    { href: '/vendor/analytics', label: 'Analytics', icon: BarChart },
  ]} 
/>
```

---

## 9. User Journey Flows

### 9.1 Guest → Authenticated Cart Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    GUEST → AUTHENTICATED CART FLOW                           │
│                                                                             │
│  1. Guest Browsing                                                          │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  User adds items (no account)                                        │   │
│  │      │                                                                │   │
│  │      ▼                                                                │   │
│  │  Zustand: items = [...], guestId = "guest_abc123"                    │   │
│  │  localStorage: orchestrix-cart = { items, guestId }                 │   │
│  │                                                                      │   │
│  │  Redis: cart:guest:abc123 = { productId: qty }                      │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                                                                     │
│       │  2. User clicks "Proceed to Buy"                                   │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Redirect to /login?redirect=/cart                                  │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                                                                     │
│       │  3. User logs in                                                  │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Zustand: token set, isAuthenticated = true                         │   │
│  │      │                                                                │   │
│  │      ▼                                                                │   │
│  │  LoginForm calls: mergeGuestCart(token, guestCart)                  │   │
│  │      │                                                                │   │
│  │      ▼                                                                │   │
│  │  Backend: GET /api/cart/merge                                        │   │
│  │  • Fetches guest cart from Redis                                    │   │
│  │  • Merges into user's cart                                          │   │
│  │  • Deletes guest cart                                               │   │
│  │  • Returns merged cart                                              │   │
│  │                                                                      │   │
│  │  Frontend: Updates Zustand with merged cart                          │   │
│  │      │                                                                │   │
│  │      ▼                                                                │   │
│  │  User lands on /checkout with merged cart                            │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 9.2 Checkout Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          CHECKOUT FLOW                                       │
│                                                                             │
│  /checkout Page Load                                                        │
│       │                                                                      │
│       ▼                                                                      │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  1. Auth Guard                                                       │   │
│  │     if (!isAuthenticated) redirect('/login?redirect=/checkout')      │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                                                                     │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  2. Load Checkout Data (Parallel)                                   │   │
│  │     ┌─────────────────────┐  ┌─────────────────────┐                │   │
│  │     │ fetchUserAddresses()│  │ fetchWalletBalance()│                │   │
│  │     │ • GET /api/users/  │  │ • GET /api/wallets/ │                │   │
│  │     │     addresses       │  │     {userId}        │                │   │
│  │     └─────────────────────┘  └─────────────────────┘                │   │
│  │            │                        │                               │   │
│  │            ▼                        ▼                               │   │
│  │     ┌─────────────────────────────────────────┐                   │   │
│  │     │  Set selectedAddressId (default first) │                   │   │
│  │     │  Set wallet balance                     │                   │   │
│  │     └─────────────────────────────────────────┘                   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                                                                     │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  3. User Selects Address                                             │   │
│  │     setSelectedAddressId(address.id)                                 │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                                                                     │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  4. User Clicks "Place Order"                                        │   │
│  │     ┌─────────────────────────────────────────────────────────┐      │   │
│  │     │  idempotencyKey = generateIdempotencyKey()              │      │   │
│  │     │  result = await submitCheckout(token, idempotencyKey,   │      │   │
│  │     │                   { addressId })                        │      │   │
│  │     └─────────────────────────────────────────────────────────┘      │   │
│  │            │                                                        │   │
│  │            ▼                                                        │   │
│  │     ┌─────────────────────────────────────────────────────────┐      │   │
│  │     │  Backend Flow:                                          │      │   │
│  │     │  1. Validate idempotency key                           │      │   │
│  │     │  2. Fetch cart from Redis (X-User-Id header)           │      │   │
│  │     │  3. Validate items against product_reference table      │      │   │
│  │     │  4. Calculate total from server-side prices            │      │   │
│  │     │  5. Create Order in PostgreSQL                         │      │   │
│  │     │  6. Emit ORDER_CREATED event to Kafka                  │      │   │
│  │     │  7. Clear Redis cart (after commit)                     │      │   │
│  │     │  8. Saga orchestrator begins...                        │      │   │
│  │     └─────────────────────────────────────────────────────────┘      │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                                                                     │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  5. Frontend Success Handling                                       │   │
│  │     if (result.success) {                                            │   │
│  │       clearCart();  // Local wipe (Redis already cleared)            │   │
│  │       showToast('Order placed!', 'success');                        │   │
│  │       router.push(`/order-confirmation/${result.order.id}`);         │   │
│  │     }                                                                │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                                                                     │
│       ▼                                                                     │
│  Order Confirmation Page                                                    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 9.3 Session Logout Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SESSION LOGOUT FLOW                                  │
│                                                                             │
│  User clicks "Log out" in Navbar                                           │
│       │                                                                      │
│       ▼                                                                      │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Navbar.tsx - Logout Button                                          │   │
│  │  <DropdownMenuItem onClick={() => {                                  │   │
│  │    logout();                                                         │   │
│  │    window.location.href = '/login';                                  │   │
│  │  }}>                                                                 │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                                                                     │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  authStore.logout()                                                  │   │
│  │       │                                                                │   │
│  │       │  1. useCartStore.getState().clearLocalState()               │   │
│  │       │     • set({ items: [], guestId: generateGuestId() })        │   │
│  │       │     • localStorage.removeItem('orchestrix-cart')           │   │
│  │       │       │                                                       │   │
│  │       │       ▼                                                       │   │
│  │       │     Result: Cart wiped from browser memory & storage        │   │
│  │       │                                                               │   │
│  │       │  2. set({ token: null, user: null, ... })                 │   │
│  │       │     • Auth state cleared                                     │   │
│  │       │     • localStorage updated (persist middleware)             │   │
│  │       │                                                               │   │
│  │       │  3. Backend cookie cleared (httpOnly)                       │   │
│  │       │     • via Server Action or Route Handler                     │   │
│  │       │                                                               │   │
│  │       └──────────────────────────────────────────────────────────────│   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                                                                     │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Redirect: window.location.href = '/login'                          │   │
│  │       │                                                                │   │
│  │       ▼                                                                │   │
│  │  User lands on login page                                            │   │
│  │       │                                                                │   │
│  │       ▼                                                                │   │
│  │  Redis cart still exists for user (ready for next login)            │   │
│  │  localStorage is clean (no session bleed)                            │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 10. File Inventory

### 10.1 State Management

| File | Purpose | Key Exports |
|------|---------|-------------|
| `features/auth/store/authStore.ts` | JWT auth state | `useAuthStore`, `useAuthHydration` |
| `features/cart/store/cartStore.ts` | Cart state + sync | `useCartStore`, `useCartHydration`, `clearLocalState` |

### 10.2 API Layer

| File | Purpose | Key Functions |
|------|---------|---------------|
| `lib/api/apiClient.ts` | Secure fetch wrapper | `secureFetch` |
| `features/checkout/api/checkout.api.ts` | Checkout & wallet ops | `submitCheckout`, `fetchWalletBalance`, `approveFundRequest` |
| `features/cart/api/cart.api.ts` | Cart sync operations | `syncCartBackend`, `mergeCartBackend` |
| `features/products/api/fetchProductsByIds.ts` | Bulk product fetch | `fetchProductsByIds` |
| `features/admin/api/adminProducts.ts` | Admin CRUD | `getAdminProducts`, `createProduct`, `updateProduct` |
| `features/inventory/api/inventory.api.ts` | Stock management | `fetchBulkStock`, `updateInventoryStock` |
| `lib/api/auth.ts` | Server auth actions | `loginAction`, `registerAction` |

### 10.3 Components

| File | Purpose | Type |
|------|---------|------|
| `components/layout/Navbar.tsx` | Global navigation | Client Component |
| `components/layout/Sidebar.tsx` | Reusable navigation | Client Component |
| `components/toast/ToastProvider.tsx` | Global notifications | Client Component |
| `features/admin/components/AdminProductsView.tsx` | Product management UI | Client Component |
| `features/admin/components/ProductTable.tsx` | Product data table | Client Component |
| `features/admin/components/CreateProductDialog.tsx` | Create product modal | Client Component |
| `features/admin/components/EditProductDialog.tsx` | Edit product modal | Client Component |
| `features/admin/components/DeleteProductDialog.tsx` | Delete confirmation | Client Component |

### 10.4 Pages

| File | Purpose |
|------|---------|
| `app/cart/page.tsx` | Shopping cart with quantity controls |
| `app/checkout/page.tsx` | Checkout with address & wallet |
| `app/order-confirmation/[orderId]/page.tsx` | Post-checkout success |
| `app/admin-dashboard/layout.tsx` | Admin shell with RBAC |
| `app/admin-dashboard/products/page.tsx` | Admin product management |
| `app/admin-dashboard/wallet-requests/page.tsx` | Fund request approval |

### 10.5 Schemas & Types

| File | Purpose |
|------|---------|
| `lib/schema/admin.schema.ts` | Zod validation for admin forms |

---

## 11. Configuration Reference

### 11.1 Environment Variables

| Variable | Example | Purpose |
|----------|---------|---------|
| `NEXT_PUBLIC_API_GATEWAY_URL` | `http://localhost:8000` | Backend API base URL |

**Access Pattern:**

```typescript
// NEVER access process.env directly
const API_URL = process.env.NEXT_PUBLIC_API_GATEWAY_URL ?? 'http://localhost:8000';

// Use centralized access in env.ts
import { API_GATEWAY_URL } from '@/lib/constants/env';
```

### 11.2 localStorage Keys

| Key | Store | Contents |
|-----|-------|----------|
| `orchestrix-auth` | authStore | `{ state: { token, user, ... }, version: 0 }` |
| `orchestrix-cart` | cartStore | `{ state: { items, guestId }, version: 0 }` |

### 11.3 Tax & Fees Configuration

| Setting | Value | Location |
|---------|-------|----------|
| Tax Rate | 8% | `app/cart/page.tsx`, `app/checkout/page.tsx` |

---

## Appendix A: Error Handling Patterns

### A.1 API Error Handling

```typescript
// Pattern 1: Try-catch with fallback
try {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Request failed');
  return await res.json();
} catch (error) {
  console.error('[API]', error);
  return null; // or default value
}

// Pattern 2: Result type
interface ApiResult<T> {
  success: boolean;
  data?: T;
  message?: string;
}

// Pattern 3: Consistent error messages
return {
  success: false,
  message: 'Checkout failed. Please try again.',
};
```

### A.2 Toast Notifications

```typescript
// Success
showToast('Order placed successfully!', 'success');

// Error
showToast('Failed to remove item. Please try again.', 'error');

// Info
showToast('Fund request submitted for review.', 'info');
```

---

## Appendix B: Testing Coverage

### B.1 Auth Store Tests

**File:** `features/auth/__tests__/authStore.test.ts`

| Test Case | Coverage |
|-----------|----------|
| Hydration behavior | SSR safety |
| JWT decoding | Claim extraction |
| Invalid token handling | Error cases |
| Logout functionality | State clearing |
| Profile image caching | URL storage |
| Token expiration | Runtime validation |
| Multiple hook instances | Isolation |
| Edge cases | localStorage unavailable |

### B.2 Admin Products Tests

**File:** `features/admin/components/AdminProductsView.test.tsx`

| Test Case | Coverage |
|-----------|----------|
| Loading states | Skeleton rendering |
| Data rendering | Product list display |
| Search with debounce | Input handling |
| Category/brand filters | Filter reset |
| Pagination | Page navigation |
| Error handling | Error banner |
| CRUD operations | Dialog interactions |
| Accessibility | ARIA labels |

---

## Appendix C: Performance Optimizations

### C.1 Memoization

```typescript
// useCallback for stable function references
const fetchProducts = useCallback(async () => {
  // ... fetch logic
}, [dependencies]);

// useMemo for expensive calculations
const visiblePages = useMemo(() => {
  return getPageNumbers();
}, [page, totalPages]);
```

### C.2 Code Splitting

```typescript
// Dynamic imports for dialogs
const CreateProductDialog = dynamic(() => 
  import('@/features/admin/components/CreateProductDialog').then(mod => mod.CreateProductDialog)
);
```

### C.3 Image Optimization

```typescript
<Image
  src={item.imageUrl}
  alt={item.name || 'Product'}
  fill
  className="object-cover"
  sizes="80px"  // Hint for responsive loading
/>
```

---

*Document Version: 1.0*  
*Phase: 6 Frontend - Distributed Checkout UI, State Hydration, and Enterprise Admin Portal*  
*Last Updated: Phase 6 Implementation Complete*
