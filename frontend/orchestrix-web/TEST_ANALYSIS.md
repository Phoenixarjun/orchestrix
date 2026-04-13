# Frontend Static Analysis & Test Matrix

## 1. Codebase & Stack Inventory

| Category | Technology |
|----------|------------|
| **Framework** | Next.js 16.1.6 (App Router) |
| **Language** | TypeScript |
| **Testing Framework** | Jest 30.2.0 |
| **Component Testing** | React Testing Library 16.3.2 |
| **State Management** | Zustand 5.0.11 (with persist middleware) |
| **API Client** | Axios 1.13.6 (with request/response interceptors) |
| **WebSocket** | STOMP over SockJS (`@stomp/stompjs`, `sockjs-client`) |
| **Data Fetching** | SWR 2.4.1 |
| **Forms** | React Hook Form + Zod + @hookform/resolvers |
| **Mock Service Worker** | **NOT INSTALLED** |

### Existing Test Files
- `src/features/auth/__tests__/LoginForm.test.tsx`
- `src/features/auth/__tests__/RegisterForm.test.tsx`
- `src/features/auth/__tests__/authStore.test.ts`
- `src/features/cart/store/cartStore.test.ts`
- `src/features/products/__tests__/ProductGrid.test.tsx`
- `src/features/products/__tests__/ProductSidebar.test.tsx`
- `src/app/profile/page.test.tsx`

---

## 2. Architecture & Mocking Strategy

### 2.1 API Gateway Mocking Strategy

**Recommendation: Install and configure MSW (Mock Service Worker)**

Current approach uses manual `jest.mock()` at module level—brittle and doesn't simulate network behavior.

| Approach | Pros | Cons |
|----------|------|------|
| **MSW (Recommended)** | Intercepts at network level, realistic, supports async | Setup overhead, browser-only |
| Manual `jest.mock()` | Zero config | Doesn't test interceptor logic, can't catch Axios-level bugs |
| Axios adapter mock | Tests full request flow | Complex to maintain |

**Action Required:** Add `msw` + `msw/node` to devDependencies and create `src/mocks/handlers/` with service handlers for Auth, Cart, Products, Checkout, BPO.

### 2.2 Global State Mocking Strategy

**Custom Render Function Required:**

```typescript
// src/test-utils/render.tsx
import { render as rtlRender } from '@testing-library/react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useCartStore } from '@/features/cart/store/cartStore';
// Add BpoSocketProvider wrapper

function render(ui: React.ReactNode, options?: Options) {
  // Reset stores before each test
  useAuthStore.setState({ token: null, user: null, isAuthenticated: false });
  useCartStore.setState({ items: [], guestId: 'test-guest' });
  
  return rtlRender(ui, { wrapper: AllProviders, ...options });
}
```

| Store | Mock Strategy |
|-------|----------------|
| `authStore` | Pre-populate via `setState()` or create hydrated mock |
| `cartStore` | Reset via `setState()` before each test |
| `BpoSocketProvider` | Mock context value with `jest.createMockFromModule` or provide minimal `{ isConnected: true, subscribeToTicket: jest.fn() }` |

---

## 3. Component Stratification

### 3.1 "Dumb" UI Components (Unit Tests)

| Component | Location | Test Priority |
|-----------|----------|----------------|
| `ProductCard` | `features/products/components/` | High |
| `ProductGrid` | `features/products/components/` | High |
| `TicketBadge` | `features/bpo/components/` | Medium |
| `CommentInput` | `features/engagement/components/` | Medium |
| `EngagementBar` | `features/engagement/components/` | Low |

**Testing approach:** Shallow render, test props → output, no API calls.

### 3.2 "Smart" Feature/Page Components (Integration Tests)

| Component | Location | Integration Target |
|-----------|----------|-------------------|
| `LoginForm` | `features/auth/components/` | Auth API → authStore |
| `RegisterForm` | `features/auth/components/` | Auth API → authStore |
| `ProductGridWithStock` | `features/products/components/` | Products API → SWR |
| `CheckoutPage` | `app/checkout/` | Cart + Payment API |
| `BpoDashboardPage` | `app/bpo-dashboard/` | BPO API + WebSocket |
| `ProfilePage` | `app/profile/` | Profile API |
| `AdminProductsView` | `features/admin/components/` | Admin API |

---

## 4. The Test Matrix

### 4.1 Auth Flow (Integration)

```
[LoginForm] → loginAction (mocked) → useAuthStore.setAuth(token)
                                            ↓
                                    isAuthenticated: true
                                            ↓
                                    useRouter.push('/')
```

| Step | Mock | Assertion |
|------|------|------------|
| 1 | `loginAction` returns `{ success: true, token: 'jwt-token' }` | Form submits without validation errors |
| 2 | Verify `useAuthStore` updated | `isAuthenticated === true`, `user.role === 'ROLE_CUSTOMER'` |
| 3 | Verify `useRouter.push` called | Called with `/` or `/products` |
| 4 | Logout flow | `authStore.logout()` clears state + token |

### 4.2 Order/Payment Flow (Integration)

```
[Products Page] → addItem(cart) → useCartStore
                                          ↓
[Checkout Page] → checkoutAction (mocked) → Payment API
                                          ↓
                                  Order Confirmation
```

| Step | Mock | Assertion |
|------|------|------------|
| 1 | Pre-populate cart via `useCartStore.setState()` | Cart shows 2 items, subtotal = $150 |
| 2 | Mock `checkoutAction` returns `{ orderId: 'ORD-123', success: true }` | Checkout submits |
| 3 | Navigate to `/order-confirmation/ORD-123` | Page renders with order details |
| 4 | Verify cart cleared | `useCartStore.getState().items.length === 0` |

### 4.3 BPO Agent Flow (Integration)

```
[BPO Dashboard] → BpoSocketProvider (mock) + tickets API → Ticket Queue
                                                                  ↓
[Resolve Ticket] → resolveTicket API → Ticket status: RESOLVED
```

| Step | Mock | Assertion |
|------|------|------------|
| 1 | Mock `BpoSocketProvider` context: `{ isConnected: true, subscribeToTicket: fn }` | Dashboard renders, shows "Connected" indicator |
| 2 | Mock tickets API: `GET /api/bpo/tickets` returns 3 tickets | `TicketQueueTable` displays 3 rows |
| 3 | User clicks "Resolve" on ticket-1 | `resolveTicket` API called with ticket-1 |
| 4 | Mock returns success | Optimistic update removes ticket from queue, toast shows "Resolved" |

---

## 5. Implementation Roadmap

1. **Install MSW**: Add `msw` to devDependencies, init handler
2. **Create Test Utils**: Build `src/test-utils/render.tsx` with providers
3. **Add Integration Tests**: Implement 3 critical paths above
4. **Refactor Existing Tests**: Migrate `jest.mock` calls to MSW handlers
5. **CI Integration**: Add `npm test` to pipeline

---

## 6. Risk Assessment

| Risk | Mitigation |
|------|------------|
| WebSocket mocking complexity | Mock `BpoSocketContext` directly, not STOMP client |
| Zustand persist hydration in tests | Use `useCartStore.setState()` directly, bypass `useEffect` |
| Next.js App Router server components | Use `jest-environment-jsdom`, test only client components |
| Axios interceptors untested | Add integration test that verifies Authorization header injected |