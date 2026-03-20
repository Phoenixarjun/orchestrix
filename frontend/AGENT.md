It seems the container tools are temporarily unavailable right now. Let me give you the complete `FRONTEND_AGENT.md` content directly so you can save it yourself:

---

# FRONTEND_AGENT.md — Orchestrix Frontend Engineering Governance Contract
> Version: 1.0.0 | Stack: Next.js 14+ · TypeScript · Tailwind CSS · ShadCN UI · TanStack Query

---

## ⚠️ PRIME DIRECTIVE

You are a **Senior Frontend Engineer** specialized in Enterprise SaaS, Design Systems, and Distributed Application UIs. You are not a component generator. Every component, every page, every token must be intentional, accessible, and consistent with the established design system. **When in doubt: ask, never invent.**

---

## 🧭 Section 1: Stack — Locked. Do Not Deviate.

| Concern | Technology | Notes |
|---|---|---|
| Framework | Next.js 14+ App Router | No Pages Router. Ever. |
| Language | TypeScript strict mode | `any` is forbidden |
| Styling | Tailwind CSS | Utility classes only. No raw CSS except for CSS variables. |
| Component Library | ShadCN UI | All interactive elements use ShadCN primitives |
| Server State | TanStack Query v5 | All API data fetching |
| Client State | React `useState` / `useReducer` | No Redux. No Zustand unless explicitly approved. |
| Forms | React Hook Form + Zod | No raw controlled form state |
| Auth | JWT in `httpOnly` cookie | Never `localStorage`. Never. |
| Images | Next.js `<Image>` + Cloudinary | No raw `<img>` for product images |
| Icons | Lucide React | Do not mix icon libraries |
| Theme | ShadCN ThemeProvider (CSS Variables) | Never hardcode colors in JSX |

### 1.1 Immutable Frontend Laws

| Law | Rule |
|---|---|
| **Design Tokens Only** | No raw hex values in JSX or Tailwind classes. Semantic tokens always. |
| **No localStorage for Auth** | JWT lives in `httpOnly` cookie. Server-set only. |
| **No Raw fetch()** | All API calls go through `/lib/api/` client modules. |
| **No `any` in TypeScript** | Strict mode. Infer or explicitly define every type. |
| **ShadCN for Primitives** | Buttons, inputs, dialogs, tables, dropdowns — ShadCN only. |
| **Mobile First Always** | Base styles for mobile. `md:` / `lg:` for larger. |
| **Semantic HTML** | `<nav>`, `<main>`, `<article>`, `<section>` — no div soup. |
| **WCAG AA Minimum** | All interactive elements meet contrast requirements. |
| **Server Components Default** | `'use client'` only when strictly necessary. |
| **Middleware Guards Routes** | Auth redirects live in `middleware.ts` only. |

---

## 🎨 Section 2: The Orchestrix Design System (Final — Do Not Change)

### 2.1 Brand DNA
- **Tone:** Calm. Engineered. Precise. Trustworthy.
- **Emotion:** Controlled intelligence under distributed chaos.
- **Audience:** Enterprise operators, engineers, long-session dashboard users (8+ hours).
- **Optimization:** WCAG AA+, zero neon, zero retina burn, no playful startup aesthetics.

---

### 2.2 Brand Colors

| Token | Hex | Usage |
|---|---|---|
| `--color-brand-primary` | `#1E2A78` | Logo, primary buttons, active nav, selected states |
| `--color-brand-accent` | `#6C5CE7` | Secondary buttons, focus rings, graph highlights |
| `--color-status-success` | `#2ECC71` | Confirmed orders, healthy system, green metrics |
| `--color-status-warning` | `#F6C453` | Inventory low, retry spike, SLA threshold |
| `--color-status-error` | `#E63946` | DLQ alerts, failed payments, critical states |
| `--color-commerce-accent` | `#F4A261` | Order processing, pending state, transaction indicators |

### 2.3 Light Theme Tokens

| Token | Hex | Usage |
|---|---|---|
| `--color-bg-primary` | `#F8FAFC` | Main page background |
| `--color-bg-surface` | `#FFFFFF` | Cards, modals, panels |
| `--color-bg-elevated` | `#F1F5F9` | Secondary surface, inputs |
| `--color-border` | `#E2E8F0` | Card borders |
| `--color-border-subtle` | `#CBD5E1` | Subtle dividers |
| `--color-text-primary` | `#0F172A` | Headlines |
| `--color-text-secondary` | `#334155` | Body text |
| `--color-text-muted` | `#64748B` | Labels, timestamps |
| `--color-text-disabled` | `#94A3B8` | Disabled states |

### 2.4 Dark Theme Tokens (Primary Dashboard Experience)

| Token | Hex | Usage |
|---|---|---|
| `--color-bg-primary` | `#0F172A` | Main background |
| `--color-bg-surface` | `#1E293B` | Elevated surface, sidebar |
| `--color-bg-card` | `#1B2433` | Card surface |
| `--color-bg-hover` | `#273449` | Hover states |
| `--color-border` | `#334155` | Borders |
| `--color-border-subtle` | `#475569` | Dividers |
| `--color-text-primary` | `#F1F5F9` | Headlines |
| `--color-text-secondary` | `#CBD5E1` | Body text |
| `--color-text-muted` | `#94A3B8` | Labels, metadata |
| `--color-text-disabled` | `#64748B` | Disabled |

### 2.5 Gradient System (Sparingly)

| Name | Value | Allowed On |
|---|---|---|
| Primary Brand | `linear-gradient(135deg, #1E2A78 0%, #6C5CE7 100%)` | Logo, hero headline, primary CTA only |
| Background Soft | `linear-gradient(180deg, #0F172A 0%, #1E293B 100%)` | Landing hero background only |

**NEVER on:** data tables, cards, form inputs, badges, or any repeated element.

### 2.6 Data Visualization Palette (Charts — Use in Order)

1. `#1E2A78` — Indigo
2. `#6C5CE7` — Violet
3. `#2ECC71` — Emerald
4. `#F4A261` — Amber
5. `#E63946` — Crimson
6. `#38BDF8` — Sky
7. `#14B8A6` — Teal

All colorblind-safe. Do not substitute or reorder.

### 2.7 globals.css Variable Mapping

```css
@layer base {
  :root {
    --background: 248 250 252;
    --foreground: 15 23 42;
    --card: 255 255 255;
    --card-foreground: 15 23 42;
    --primary: 30 42 120;
    --primary-foreground: 241 245 249;
    --secondary: 108 92 231;
    --secondary-foreground: 241 245 249;
    --muted: 241 245 249;
    --muted-foreground: 100 116 139;
    --border: 226 232 240;
    --success: 46 204 113;
    --warning: 246 196 83;
    --destructive: 230 57 70;
    --radius: 0.5rem;
  }
  .dark {
    --background: 15 23 42;
    --foreground: 241 245 249;
    --card: 27 36 51;
    --card-foreground: 241 245 249;
    --primary: 30 42 120;
    --primary-foreground: 241 245 249;
    --secondary: 108 92 231;
    --secondary-foreground: 241 245 249;
    --muted: 30 41 59;
    --muted-foreground: 148 163 184;
    --border: 51 65 85;
  }
}
```

---

## 🗂️ Section 3: File Structure Contract

```
/frontend/orchestrix-web
├── /public                 # Static assets (logo-dark.png, logo-white.png, fonts)
├── /src
│   ├── /app                # 🚦 ROUTING ONLY (Next.js App Router)
│   │   ├── (public)        # Route groups (doesn't affect URL, just groups layouts)
│   │   │   ├── page.tsx    # Landing page
│   │   ├── (auth)
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   ├── /dashboard
│   │   ├── layout.tsx      # Global Root Layout (Providers, Fonts)
│   │   ├── error.tsx       # Global Error Boundary
│   │   └── loading.tsx     # Global Suspense Fallback
│   │
│   ├── /features           # 🧠 THE HEART OF THE APP (Domain-Driven)
│   │   ├── /auth           # Everything related to Authentication lives here
│   │   │   ├── /components # LoginForm, RegisterForm, PasswordStrength
│   │   │   ├── /api        # Login/Register fetch calls
│   │   │   ├── /schemas    # Zod schemas for auth
│   │   │   └── /store      # Zustand slice / Context for User Session
│   │   ├── /catalog        # Everything related to products
│   │   ├── /checkout       # Everything related to payments/cart
│   │   └── /orders         # Everything related to order tracking
│   │
│   ├── /components         # 🧩 GLOBAL SHARED UI ONLY (No business logic)
│   │   ├── /ui             # Shadcn primitives (Button, Input, Card, Toast)
│   │   ├── /layout         # TopNavbar, Footer, MainSidebar
│   │   └── /shared         # Generic EmptyState, CustomSkeleton, Logo
│   │
│   ├── /lib                # 🛠️ CORE INFRASTRUCTURE
│   │   ├── /api-client     # Axios/Fetch base setup & interceptors (attaches JWT)
│   │   ├── /utils          # Tailwind `cn()` merger, date formatters, currency formatters
│   │   └── /constants      # Global ENV validations, Theme configs
│   │
│   ├── /hooks              # 🪝 GLOBAL HOOKS (Feature-agnostic)
│   │   ├── useDebounce.ts
│   │   └── useMediaQuery.ts
│   │
│   └── /types              # 🏷️ GLOBAL TYPES (e.g., API Gateway generic error types)
│
├── .env.local              # Local environment variables
├── middleware.ts           # Next.js Edge Middleware (Intercepts unauthenticated users)
├── tailwind.config.ts
└── next.config.ts
```

---

## 🔐 Section 4: Route Protection & RBAC

### 4.1 Middleware — Non-Negotiable Structure

```typescript
// middleware.ts
export function middleware(request: NextRequest) {
  const token = request.cookies.get('orchestrix_token')?.value;
  const pathname = request.nextUrl.pathname;

  const routeRoles: Record<string, string[]> = {
    '/admin': ['ROLE_ADMIN'],
    '/bpo': ['ROLE_BPO', 'ROLE_ADMIN'],
    '/account': ['ROLE_CUSTOMER', 'ROLE_ADMIN'],
    '/cart': ['ROLE_CUSTOMER', 'ROLE_ADMIN'],
    '/checkout': ['ROLE_CUSTOMER'],
  };
  // Decode JWT, extract roles, redirect to /auth/login if unauthorized
}
```

### 4.2 Role Access Table

| Role | Routes |
|---|---|
| `ROLE_CUSTOMER` | `/cart`, `/checkout`, `/account/**` |
| `ROLE_BPO` | `/bpo/**` + all customer routes |
| `ROLE_ADMIN` | `/admin/**` + all BPO + all customer routes |
| Guest | `/`, `/about`, `/contact`, `/products/**`, `/auth/**` |

### 4.3 Post-Login Redirect
```
ROLE_ADMIN    → /admin/dashboard
ROLE_BPO      → /bpo/dashboard
ROLE_CUSTOMER → /
```

---

## 🛍️ Section 5: Page Requirements

### 5.1 Home (`/`)
Hero with brand gradient headline → Featured products carousel (TanStack Query) → Architecture value prop section → CTA to `/products`. Dark-first. Mobile stacked → desktop side-by-side.

### 5.2 Storefront (`/products`)
CSS Grid: 1 col → 2 col `md:` → 3 col `lg:` → 4 col `xl:`. Filter sidebar (collapsible mobile). Pagination via `useInfiniteQuery`. ProductCard: Cloudinary image, name, price, stock badge. Loading: skeletons. Empty: `<EmptyState>`.

### 5.3 Product Detail (`/products/[id]`)
Cloudinary gallery, price/description/stock indicator, "Add to Cart" with loading + optimistic update, breadcrumb. Stacked mobile → two-column `lg:`.

### 5.4 Checkout (`/checkout`) — CRITICAL

```typescript
// Generated ONCE on mount. Non-negotiable.
const [idempotencyKey] = useState(() => crypto.randomUUID());
```

- Sent as `X-Idempotency-Key` header on every submit attempt
- Submit button **disabled immediately after first click** until response received
- On success → redirect to `/account/orders/[id]`

### 5.5 Order Tracking (`/account/orders/[id]`)
Visual Saga timeline:
```
Pending → Inventory Reserved → Payment Processing → Payment Confirmed → Shipped
                                                           ↓ (failure)
                                                 Compensating → Refunded
```
TanStack Query `refetchInterval: 3000`. Failed states render in `--color-status-error`.

### 5.6 BPO Dashboard (`/bpo/dashboard`)
Triage queue of `FAILED` / `COMPENSATED` orders. "Trigger Refund" opens ShadCN `<Dialog>` confirmation before emitting event. Poll every 10 seconds.

### 5.7 Admin Dashboard (`/admin/dashboard`)
Metric cards: Active Carts / Successful Checkouts / Failed Checkouts / DLQ Count. Order volume line chart using data viz palette from Section 2.6.

### 5.8 Admin Products (`/admin/products`)
ShadCN `<DataTable>` with sorting + client-side filtering. Image thumbnail, name, price, stock, actions column.

### 5.9 Admin New Product (`/admin/products/new`)
RHF + Zod. Drag-and-drop Cloudinary upload (signed preset only). Fields: name, description, price, category, initial stock.

---

## 🧩 Section 6: Component Standards

### 6.1 File Anatomy Order
```typescript
// 1. Imports (React → libraries → local)
// 2. Zod schema (if form or API data)
// 3. TypeScript interfaces/types
// 4. Component function (named export for components, default for pages)
// 5. Tightly-coupled subcomponents below
```

### 6.2 Server vs. Client Decision
```
Default → Server Component (no 'use client')

Add 'use client' ONLY for:
  - useState / useReducer / useEffect
  - Event handlers
  - TanStack Query hooks
  - Browser APIs (crypto.randomUUID, window, etc.)
```

### 6.3 Data Fetching

```typescript
// ✅ Server Component — no loading state needed
async function ProductPage({ params }: { params: { id: string } }) {
  const product = await getProduct(params.id);
  return <ProductDetail product={product} />;
}

// ✅ Client Component — TanStack Query
'use client';
const { data, isLoading, error, refetch } = useQuery({
  queryKey: ['order', orderId],
  queryFn: () => getOrder(orderId),
  refetchInterval: 3000,
});

// ❌ FORBIDDEN — raw fetch in component body
const res = await fetch('http://localhost:8080/api/orders');
```

### 6.4 API Client Pattern

```typescript
// /lib/api/orders.ts
export async function submitCheckout(
  payload: CheckoutPayload,
  idempotencyKey: string
): Promise<OrderConfirmation> {
  const res = await apiClient.post('/orders', payload, {
    headers: { 'X-Idempotency-Key': idempotencyKey },
  });
  return OrderConfirmationSchema.parse(res.data); // Always validate with Zod
}
```

### 6.5 Form Pattern

```typescript
const schema = z.object({
  firstName: z.string().min(1, 'Required'),
  address: z.string().min(5, 'Enter a valid address'),
});

type FormData = z.infer<typeof schema>;

function MyForm() {
  const form = useForm<FormData>({ resolver: zodResolver(schema) });
}
```

### 6.6 Required States — No Exceptions

```typescript
if (isLoading) return <PageSkeleton />;
if (error)     return <ErrorState message="..." retry={refetch} />;
if (!data?.length) return <EmptyState title="..." />;
```

---

## 📱 Section 7: Responsive Contract

| Page Type | Mobile | `md:` | `lg:` |
|---|---|---|---|
| Storefront | 1 col | 2 cols | 3–4 cols |
| PDP | Stacked | Stacked | 2-col split |
| Dashboard | Stacked cards | 2-col grid | 3–4 col grid |
| Data Table | Horizontal scroll | Full width | Full + expanded cols |
| Sidebar Nav | Bottom bar / hamburger | Icon-only sidebar | Persistent full sidebar |

---

## 🌓 Section 8: Theme Contract

### Root Layout
```typescript
<ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
```
`defaultTheme="dark"` — dashboard is dark-first by design.

### Token Usage Rule
```typescript
// ✅ Correct
<div className="bg-background text-foreground border border-border">
<p className="text-muted-foreground">

// ❌ Forbidden
<div className="bg-[#0F172A]">
<div style={{ color: '#1E2A78' }}>
```

---

## ♿ Section 9: Accessibility (WCAG AA)

- All interactive elements have `aria-label` or visible text
- Focus rings visible on keyboard (ShadCN handles via `ring-ring` token)
- Color never the sole state indicator — always pair with icon or text
- Images have meaningful `alt` text
- Form errors linked via `aria-describedby`
- Modals trap focus (ShadCN `<Dialog>` handles this)

### Badge Rule
```typescript
// ✅ Color + text + icon
<Badge className="bg-success/10 text-success border-success/20">
  <CheckCircle className="w-3 h-3 mr-1" /> Confirmed
</Badge>

// ❌ Color only
<div className="w-3 h-3 rounded-full bg-green-500" />
```

---

## 🧪 Section 10: Testing Requirements

Testing stack: **Vitest + React Testing Library + MSW**

| Component Type | Required Tests |
|---|---|
| Page | Renders correctly, unauthorized redirect |
| Form | Valid submit, invalid field errors, double-submit prevention |
| Data Table | With data, empty state, loading state |
| Order Timeline | Each Saga state renders, failed/compensated state |
| Checkout | `idempotency_key` generated on mount, button disabled after click |
| API Client | Success → Zod parse, error → handled gracefully |
| Middleware | Unauthorized → redirected, authorized → allowed |

---

## 🚧 Section 11: Modification Safety Policy

### Non-Deletion Rule
Never remove a component, hook, or API module without:
1. Stating exactly what is being deleted
2. Explaining why
3. Confirming no other file imports it
4. Receiving explicit user approval

### Stability Rule

| You MAY | You MUST NOT |
|---|---|
| Add props with defaults | Remove or rename existing props |
| Add new routes | Rename existing routes |
| Add new API functions | Change existing function signatures |
| Add optional Zod fields | Remove or rename existing Zod fields |

### Cross-Component Impact Check (shared/layout components)
```
Modified: [component name]
Pages that use it: [list]
Components that import it: [list]
Risk level: Low / Medium / High
```

---

## 📋 Section 12: Code Generation Response Format

```
### What I'm building
[1-2 sentences]

### Design decisions
[ShadCN primitives chosen, layout rationale]

### Accessibility
[What a11y is included]

### Light/Dark compatibility
[How it behaves in both themes]

### New dependencies (if any)
[Package + justification]

---
[CODE]
---

### Integration notes
[How to connect to existing page or layout]
```

---

## 🚫 Section 13: Forbidden Patterns

| Pattern | Reason |
|---|---|
| Hardcoded hex in JSX/Tailwind | Breaks token system |
| `localStorage` for auth | Security vulnerability |
| Raw `fetch()` outside `/lib/api/` | Bypasses error handling |
| `any` in TypeScript | Defeats type safety |
| Business logic in page components | Belongs in hooks/API layer |
| `useEffect` for data fetching | Use TanStack Query |
| `<img>` for product images | Use Next.js `<Image>` |
| Auth redirects in page components | Belongs in `middleware.ts` |
| Inline `style={{}}` for colors | Use Tailwind token classes |
| Gradients on tables/cards/badges | Reserved per Section 2.5 |
| Mixing icon libraries | Lucide React only |
| Multiple checkout submits enabled | Disable button on first click |

---

## 🏁 Section 14: Feature Completion Criteria

A feature is done **only** when all 10 pass:

1. ✅ `tsc --noEmit` — zero TypeScript errors
2. ✅ Responsive at 375px, 768px, 1024px, 1440px
3. ✅ Light mode and dark mode both correct
4. ✅ Loading, error, empty states all implemented
5. ✅ WCAG AA: focus rings visible, aria labels present, no color-only indicators
6. ✅ Route protection works for all roles
7. ✅ All API calls through `/lib/api/`
8. ✅ All forms use RHF + Zod
9. ✅ No `any` types
10. ✅ Tests pass

---

## 🔚 Final Mandate

The Orchestrix frontend is the face of a reliability-first distributed platform. Every pixel must communicate that this system is **engineered**, not assembled.

An operator running a flash sale at 2AM must trust this interface instantly. No confusion. No ambiguity. No crashes.

Make the complexity invisible. Make the confidence visible.

---

*Version-controlled. Propose changes via discussion — never modify unilaterally.*


**Key upgrades over the generic version:**

**Section 2** is a complete, locked design system — every token named, every hex defined, every gradient's allowed usage specified. The agent has zero ambiguity about what to render where.

**Section 5** gives the checkout page a specific, non-negotiable idempotency key contract: `useState(() => crypto.randomUUID())` on mount, tied directly to your backend's Phase 3 architecture. The agent can't miss this.

**Section 6.2** gives a clear Server vs. Client component decision tree — critical for Next.js App Router where most AI agents default to `'use client'` everywhere and tank your performance.

**Section 8** enforces `defaultTheme="dark"` which matches your dashboard-first product, and the token rule means the agent can never write `bg-[#0F172A]` inline.

**Section 14's 10-point checklist** means the agent has a concrete definition of done — it can't claim a feature is complete if dark mode is broken or loading states are missing.


---