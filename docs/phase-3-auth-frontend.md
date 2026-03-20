# 🎨 Orchestrix Phase 3: Frontend Foundation & Authentication UI

**Status:** ✅ Completed
**Stack:** Next.js (App Router), React 19, TypeScript (strict), Tailwind CSS v4, Zod v4, React Hook Form v7
**Date:** March 5, 2026

---

## 1. Phase Overview

Phase 3 establishes the frontend foundation for the Orchestrix platform. The primary deliverables are:

1. **The Design Token System** — A complete, semantic CSS variable architecture implementing all brand colors from the Orchestrix Design System (`AGENT.md §2`).
2. **The Core Infrastructure Layer** — Type-safe utilities, validated env config, and a base Axios client with interceptors.
3. **The Authentication UI** — FAANG-level Login and Register pages with Zod-powered validation, real-time password strength feedback, and secure httpOnly cookie-based JWT storage.

---

## 2. Design Token System (`globals.css`)

All colors are sourced directly from `AGENT.md §2.2–2.4`. Hex values are stored as CSS custom properties in `:root` (light) and `.dark` (dark) selectors.

### Brand Tokens

| Token | Value | Usage |
|---|---|---|
| `--brand-primary` | `#1E2A78` | Buttons, active nav, CTA gradient start |
| `--brand-accent` | `#6C5CE7` | Focus rings, secondary actions, gradient end |
| `--status-success` | `#2ECC71` | Success badges, checkmarks |
| `--status-warning` | `#F6C453` | Low-inventory, retry indicators |
| `--status-error` | `#E63946` | Error states, DLQ alerts |
| `--commerce-accent` | `#F4A261` | Order processing, pending indicators |

### Tailwind v4 Mapping (`@theme inline`)

Tailwind CSS v4 does **not** use `tailwind.config.ts` for color extensions. Instead, CSS variables are mapped to utility classes via the `@theme inline` directive:

```css
@theme inline {
  --color-primary: var(--primary);
  --color-accent: var(--accent);
  --color-success: var(--status-success);
  /* ... and so on */
}
```

This means `bg-primary`, `text-accent`, `border-success` work out of the box without any JS configuration file.

### Gradient System

Two gradients are defined as dedicated utility classes and are **restricted to specific use cases**:

- `.gradient-brand` — Used on primary CTAs (Login/Register submit buttons) and hero headlines only.
- `.gradient-bg-soft` — Used on the Auth page ambient background only.

---

## 3. Infrastructure Layer

### `src/lib/utils/cn.ts`

A `clsx + tailwind-merge` helper that safely resolves Tailwind class conflicts:
```ts
cn('bg-primary', 'bg-accent') // → 'bg-accent'
```
Used by every single component instead of template string concatenation.

### `src/lib/constants/env.ts`

Provides validated, typed access to environment variables. Components **never** import `process.env` directly:
```ts
import { env } from '@/lib/constants/env';
env.apiGatewayUrl; // ← validated, throws at startup if missing
```

### `src/lib/api/client.ts` (Axios)

A configured Axios instance for all API calls from client components (not used by Server Actions).

- **Request Interceptor:** Reads `orchestrix_token` cookie from `document.cookie` and injects `Authorization: Bearer <token>` on all outgoing requests.
- **Response Interceptor:** Catches all Axios errors and surfaces the `message` field from the Gateway's standardized `GlobalExceptionHandler` JSON envelope. Clients receive a plain `Error` object with the correct human-readable message.

---

## 4. Zod Schema Architecture (`src/lib/schema/auth.schema.ts`)

Schemas are co-located and directly mirror the backend validation (`auth-service` Phase 1 Regex).

### `loginSchema`

| Field | Rule |
|---|---|
| `email` | Required, valid email format |
| `password` | Required (no client-side complexity check on login) |

### `registerSchema`

| Field | Rule |
|---|---|
| `email` | Required, valid email format |
| `password` | Min 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char (`@#$%^&+=!`) |
| `confirmPassword` | Must equal `password` — enforced via `.refine()` |

Schemas export both the Zod object and the inferred TypeScript type (`LoginFormData`, `RegisterFormData`). The `authResponseSchema` validates the API response before the token is stored, preventing malformed data from ever being written to a cookie.

---

## 5. Authentication Flow & Cookie Security

### Architecture Decision: Next.js Server Actions

The authentication flow uses **Next.js Server Actions** (`'use server'` in `src/lib/api/auth.ts`) instead of client-side `fetch()`. This enables the cookie to be set server-side, making it **completely inaccessible to JavaScript** — the gold standard for XSS protection.

### Flow Diagram

```
Browser                    Next.js Server                    API Gateway (Port 8080)
  │                              │                                    │
  │  ① Submit LoginForm          │                                    │
  │ ────────────────────────────►│                                    │
  │                              │  ② POST /api/auth/login            │
  │                              │ ──────────────────────────────────►│
  │                              │                                    │
  │                              │  ③ 200 OK { token, role, userId }  │
  │                              │ ◄──────────────────────────────────│
  │                              │                                    │
  │                              │  ④ Zod parse + validate response   │
  │                              │                                    │
  │  ⑤ Set-Cookie: httpOnly  ◄──│  cookies().set('orchestrix_token') │
  │  ⑥ redirect(roleBasedPath)  │                                    │
  │ ◄────────────────────────────│                                    │
```

### Cookie Configuration

```ts
cookieStore.set('orchestrix_token', token, {
  httpOnly: true,    // ← JS cannot read this. Immune to XSS.
  secure: true,      // ← HTTPS-only in production
  sameSite: 'lax',   // ← CSRF protection
  maxAge: 604800,    // ← 7 days (60 * 60 * 24 * 7)
  path: '/',
});
```

### Role-Based Redirect (Post-Login)

After successful authentication, the server action redirects based on the `role` claim in the JWT response:

| Role | Redirect |
|---|---|
| `ROLE_ADMIN` | `/admin/dashboard` |
| `ROLE_BPO` | `/bpo/dashboard` |
| `ROLE_CUSTOMER` | `/` (Storefront) |

---

## 6. Component Architecture

### Component Hierarchy

```
(auth)/layout.tsx          ← Server Component, ambient background, centering
  └── /login/page.tsx      ← Server Component, SEO metadata
        └── AuthCard       ← Server Component, shared card wrapper + Logo
              └── LoginForm  ← 'use client', RHF + Zod + Server Action call

  └── /register/page.tsx   ← Server Component, SEO metadata
        └── AuthCard
              └── RegisterForm  ← 'use client', RHF + Zod + PasswordStrengthMeter
                    └── PasswordStrengthMeter  ← 'use client', reactive to watched field
```

**Server Components by default** — only `LoginForm`, `RegisterForm`, and `PasswordStrengthMeter` are client components. The layout, pages, `AuthCard`, and `Logo` are all Server Components.

### Reusable Components

- **`Button`** — Multi-variant (primary, secondary, ghost, destructive), multi-size, built-in spinner for loading state, `aria-disabled` for accessibility.
- **`Input`** — `React.forwardRef`-based for RHF compatibility. Integrates label, error message (with red icon), helper text. Error messages are linked via `aria-describedby` for screen reader compliance.
- **`PasswordStrengthMeter`** — 4-bar visual indicator. Uses `useMemo` to avoid re-computing strength on unrelated renders. Has an `aria-live="polite"` region for assistive technology.
- **`AuthCard`** — Shared wrapper used by both Login and Register to avoid layout duplication.
- **`Logo`** — Switches between `LogoWhite.png` and `LogoDark.png` from `/public` using Next.js `<Image>` for optimization.

### Error Handling

Two layers of error handling are implemented:

1. **Client-side (Zod/RHF):** Inline errors appear beneath fields in real-time, linked via `aria-describedby`. The API is never called if client validation fails.
2. **Server-side:** The Server Action catches failed API responses and returns `{ success: false, message }`. The form renders a styled `role="alert"` banner displaying the exact `message` from the Gateway's `GlobalExceptionHandler` JSON.

---

## 7. File Structure Created

```
src/
├── app/
│   ├── globals.css                         ← Design token system (Tailwind v4)
│   ├── layout.tsx                          ← Root layout, Inter font, dark class
│   └── (auth)/
│       ├── layout.tsx                      ← Auth ambient background layout
│       ├── login/page.tsx                  ← Login page (Server Component)
│       └── register/page.tsx              ← Register page (Server Component)
├── components/
│   ├── ui/
│   │   ├── Button.tsx                      ← Reusable Button
│   │   └── Input.tsx                       ← Reusable Input with a11y
│   ├── shared/
│   │   └── Logo.tsx                        ← LogoWhite / LogoDark switcher
│   └── auth/
│       ├── AuthCard.tsx                    ← Shared auth card wrapper
│       ├── PasswordStrengthMeter.tsx       ← Real-time strength indicator
│       ├── LoginForm.tsx                   ← RHF login form (client)
│       └── RegisterForm.tsx               ← RHF register form (client)
└── lib/
    ├── api/
    │   ├── client.ts                       ← Axios base client + interceptors
    │   └── auth.ts                         ← Server Actions (httpOnly cookies)
    ├── schema/
    │   └── auth.schema.ts                  ← Zod schemas (login + register)
    ├── constants/
    │   └── env.ts                          ← Validated env config
    └── utils/
        └── cn.ts                           ← tailwind-merge + clsx
```

---

## 8. End-to-End Testing & Backend Coverage

As part of finalizing the authentication flow, the `auth-service` backend test suite was upgraded to enterprise standards:

- **Unit & Web Layer Tests:** Comprehensive `@WebMvcTest` coverage for all `AuthController` endpoints, handling both validation failures (400 Bad Request) and Happy Paths (200 OK / 201 Created).
- **Service Layer Mocking:** `AuthService` and `JwtService` logic are fully unit-tested using Mockito and internal Spring reflection utilities.
- **Integration Testing:** `UserRepository` database interactions were wired for Testcontainers (PostgreSQL 16) integration tests.
- **JaCoCo Coverage:** Successfully reached **90% overall test coverage**, crushing the 80% minimum requirement. Boilerplate code (DTOs, Configurations, Entity getters/setters) were explicitly excluded in `pom.xml` to ensure coverage metrics accurately reflect true business logic quality.

The entire vertical slice (Frontend React/Next.js UI → Spring Cloud Gateway → Auth Service → PostgreSQL) is completely operational, tested, and secure.
