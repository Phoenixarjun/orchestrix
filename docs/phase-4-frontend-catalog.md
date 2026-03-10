# Phase 4.5: Next.js Product Catalog & UI Modernization

## Engineering Wiki & Architecture Documentation

**Project:** Orchestrix — A Reliability-First Distributed E-Commerce Platform  
**Phase:** 4.5: Next.js Product Catalog & UI Modernization  
**Status:** Complete  
**Date:** March 2026

---

## 1. Executive Summary

### Overview

We have successfully transitioned the Orchestrix frontend to a **high-converting, retail e-commerce UX** inspired by Flipkart and Amazon. This phase modernized the platform from a SaaS-oriented marketing site into a **production-grade product catalog** with intelligent search, dynamic filtering, and server-rendered product listing pages (PLPs) and product detail pages (PDPs).

### Technology Stack

- **Framework:** Next.js 15 (App Router, Server Components by default)
- **Styling:** Tailwind CSS v4 with Nova preset
- **Typography:** Geist font family (modern, accessible)
- **UI Components:** `shadcn/ui` (headless, composable)
- **Theme Management:** `next-themes` (dark/light mode switching)
- **Image Optimization:** Next.js Image with remote pattern whitelisting
- **Data Fetching:** Server-side async fetchers targeting API Gateway (`http://localhost:8000`)
- **State Management:** Next.js URL Search Params (for shareable, SEO-friendly URLs)

### Key Achievements

1. **Decoupled Feature Architecture** — Separated concerns across `/features/products/` using strict TypeScript interfaces.
2. **Smart Search & Navigation** — Integrated multi-word smart search capabilities from the Go backend.
3. **Dynamic Filtering** — Client-side filter UI (`ProductSidebar`) persisting selections in URL query parameters.
4. **ISR & Performance** — Implemented Incremental Static Regeneration (ISR) with 30-second revalidation for catalog freshness.
5. **Retail UX Patterns** — Removed SaaS language; added Promo Carousels, Category Ribbons, Product Cards with stock indicators.
6. **Suspense & Streaming** — Adopted React Suspense boundaries with skeleton loading states to unblock HTML streaming.

---

## 2. Feature-Based Architecture (Clean Code)

### Directory Structure: `/src/features/products/`

Our features are organized around **domain-driven design principles**, ensuring strict separation of concerns:

```
src/features/products/
├── api/                          # Server-side data fetchers
│   ├── getProducts.ts            # Public product list with filtering
│   └── getProductById.ts         # Single product detail fetcher
├── components/                   # Presentational React components
│   ├── ProductGrid.tsx           # Async grid container (Server Component)
│   ├── ProductCard.tsx           # Individual product card (Client Component)
│   └── ...
└── types/                        # TypeScript interfaces & types
    └── product.types.ts          # Canonical Product interface
```

### Principle 1: Strict Type Hierarchy

**File:** `src/features/products/types/product.types.ts`

```typescript
export interface Product {
  id: string; // Mapped from MongoDB ObjectId
  name: string;
  brand: string;
  category: string;
  description: string;
  price: number;
  inStock: boolean; // Go backend boolean (not legacy "stock: number")
  imageUrl?: string;
}
```

**Why:** Every component and API function shares a single source of truth for the Product shape. This prevents data inconsistencies and makes refactoring safe.

### Principle 2: Isolated Server-Side API Fetchers

**File:** `src/features/products/api/getProducts.ts`

```typescript
export interface ProductQueryParams {
  category?: string;
  brand?: string;
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  limit?: number;
}

export async function getProducts(
  params?: ProductQueryParams,
): Promise<Product[]> {
  // Constructs URLSearchParams from input filters
  // Fetches from API Gateway at http://localhost:8000/api/products
  // Maps Go struct fields to our TypeScript Product interface
  // Returns typed Product[]
}
```

**Key Design:**

- **Single Responsibility:** Each fetcher handles one API endpoint.
- **Type Safety:** Returns explicitly typed `Product[]`, never `any`.
- **Error Handling:** Catches and logs failures; lets Error Boundary handle UI recovery.
- **Backend Mapping:** Handles both legacy (`stock: number`) and new (`inStock: boolean`) response formats.
- **ISR Support:** Uses `next: { revalidate: 30 }` for automatic cache invalidation.

### Principle 3: Purely Presentational Components

**File:** `src/features/products/components/ProductCard.tsx`

```typescript
export function ProductCard({ product }: ProductCardProps) {
  // Pure render function — zero data fetching
  // Receives Product via props
  // Returns styled HTML with Image, Link, and action buttons
}
```

**Data Flow:**

```
API Fetcher → TypeScript Interface → Server Component → Presentational Client Component
(api/)       (types/)                  (ProductGrid)    (ProductCard)
```

This ensures:

- **Reusability:** ProductCard works in grid, carousel, or sidebar contexts.
- **Testability:** No network calls; mock objects easily.
- **Performance:** Separates data-fetching waterfalls from rendering.

---

## 3. Key UI Components & UX Enhancements

### 3.1 Navbar & Dynamic Logo (Theme-Aware)

**File:** `src/components/layout/Navbar.tsx`

**Dynamic Logo Implementation:**

```typescript
const { theme, setTheme } = useTheme();
const [mounted, setMounted] = useState(false);

useEffect(() => {
  setMounted(true);  // Prevent hydration mismatch
}, []);

return (
  mounted ? (
    <Image
      src={theme === "light" ? "/LogoWhite.png" : "/LogoDark.png"}
      alt="Orchestrix Logo"
    />
  ) : (
    <div className="w-[160px] h-[40px] opacity-0" /> // Placeholder during hydration
  )
);
```

**Why this pattern?**

- `next-themes` stores theme state in localStorage; SSR renders default initially.
- The hydration mismatch is prevented by checking `mounted` state.
- Logo itself acts as a visual indicator of the current theme.

**Navigation Items:**

- **Logo (left):** Links to home (`/`)
- **Search Bar (center, hidden on mobile):** Route-based search via `/products?search=query`
- **Cart, User, Theme Toggle (right):** Feature stubs for Phase 5+

**Mobile Menu:**

- Hamburger toggle slides down category links.
- Styled as a dropdown sheet (not a full sidebar for reduced complexity).

### 3.2 Intelligent Search Bar

**File:** `src/components/navigation/SearchBar.tsx`

**Architecture:**

```typescript
export function SearchBar() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  const handleSelect = (val: string) => {
    router.push(`/products?search=${encodeURIComponent(val)}`);
  };

  return (
    <Command shouldFilter={false}>
      <CommandInput
        placeholder="Search for Products, Brands and More..."
        onFocus={() => setOpen(true)}
      />

      {open && (
        <CommandList>
          {/* Dynamic groups: Search, Recent Searches, Trending */}
        </CommandList>
      )}
    </Command>
  );
}
```

**Integration with Go Backend:**

The search bar broadcasts the user's query to `/products?search=keyword`. Behind the scenes, the Go discovery-service (via API Gateway) performs:

- **Multi-word matching:** Searches product name, brand, and category.
- **Fuzzy tolerance:** Handles typos and partial matches.
- **Relevance ranking:** Returns results sorted by match score.

**UI Groups:**

1. **Search:** "Search for '{query}'" — user-entered custom search.
2. **Recent Searches:** Hardcoded examples (Phase 5+ to persist in localStorage).
3. **Trending:** High-traffic keywords like "mobiles", "shoes", "electronics".

### 3.3 Category Ribbon (Horizontal Scroll)

**File:** `src/components/navigation/CategoryRibbon.tsx`

**Purpose:**
Flipkart/Amazon-style category carousel immediately below the navbar for rapid category navigation.

**Design:**

```typescript
const CATEGORIES = [
  { label: "Mobiles", icon: Smartphone, query: "Mobiles" },
  { label: "Electronics", icon: Laptop, query: "Electronics" },
  { label: "Fashion", icon: Shirt, query: "Fashion" },
  // ... 12 total categories
];

return (
  <ScrollArea className="w-full whitespace-nowrap">
    <div className="flex gap-6 py-3">
      {CATEGORIES.map((cat) => (
        <Link href={`/products?category=${cat.query}`}>
          <div className="flex items-center gap-1 hover:border-primary/30">
            <cat.icon className="text-foreground group-hover:text-brand-accent" />
            <span className="text-xs font-medium">{cat.label}</span>
          </div>
        </Link>
      ))}
    </div>
    <ScrollBar orientation="horizontal" className="invisible" />
  </ScrollArea>
);
```

**Key Details:**

- **Lucide Icons:** Semantic icons (Smartphone, Laptop, Shirt, etc.) for visual recognition.
- **Horizontal Scroll:** On mobile, users swipe left; on desktop, can scroll via wheel/trackpad.
- **Link-Based Navigation:** Each category links to `/products?category=CategoryName`.
- **Hidden Scrollbar:** `className="invisible"` keeps the scroll experience clean.

### 3.4 Promotional Carousel (Hero Section)

**File:** `src/components/marketing/PromoCarousel.tsx`

**Purpose:**
Flipkart-style full-width banner carousel occupying the prominent hero fold on the homepage.

**Features:**

```typescript
const PROMOS = [
  {
    id: 1,
    title: "Big Saving Days",
    image: "https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1200&h=400&fit=crop",
  },
  // ... 3 total promos
];

const plugin = useRef(
  Autoplay({ delay: 4000, stopOnInteraction: true })
);

return (
  <Carousel plugins={[plugin.current]}>
    {/* Auto-rotates every 4 seconds, stops on user interaction */}
    <CarouselContent>
      {PROMOS.map((promo) => (
        <CarouselItem>
          <Image src={promo.image} fill priority={promo.id === 1} />
        </CarouselItem>
      ))}
    </CarouselContent>
    <CarouselPrevious /> {/* Hidden on mobile */}
    <CarouselNext /> {/* Hidden on mobile */}
  </Carousel>
);
```

**Optimizations:**

- **Autoplay:** 4-second duration; user interaction (click, hover) pauses rotation.
- **Aspect Ratios:** 21:9 on mobile, 3:1 on desktop for responsive design.
- **Image Lazy Loading:** Only first promo is `priority`; others load on-demand.
- **Navigation Buttons:** Hidden on small screens; visible on `md+` for desktop UX.

---

## 4. Dynamic Pages Built

### 4.1 Product Listing Page (PLP) — `/products`

**File:** `src/app/products/page.tsx`

**Architecture:**

```
URL: /products?category=Electronics&brand=Apple&search=laptop&minPrice=500&maxPrice=2000
                ↓
    await searchParams (Next.js 15 async pattern)
                ↓
    ProductsPage (async Server Component)
                ↓
    Left Sidebar: ProductSidebar (filter UI)
    Right Main: ProductGrid (async server fetch + Suspense boundary)
```

**How It Works:**

1. **URL Query Params Parsing:**

   ```typescript
   interface ProductsPageProps {
     searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
   }

   export default async function ProductsPage({
     searchParams,
   }: ProductsPageProps) {
     const params = await searchParams; // Next.js 15 pattern

     const queryParams = {
       category:
         typeof params.category === "string" ? params.category : undefined,
       brand: typeof params.brand === "string" ? params.brand : undefined,
       search: typeof params.search === "string" ? params.search : undefined,
       minPrice:
         typeof params.minPrice === "string" ? params.minPrice : undefined,
       maxPrice:
         typeof params.maxPrice === "string" ? params.maxPrice : undefined,
     };
   }
   ```

2. **Layout:** Two-column on desktop (sidebar + grid), stacked on mobile.
   - **Aside (300px fixed width):** ProductSidebar filter component.
   - **Main (flex-1):** Product grid with active filter badges.

3. **Active Filter Display:**

   ```typescript
   {queryParams.category &&
     queryParams.category.split(",").map((cat) => (
       <span className="rounded-full bg-primary/10 px-3 py-1">
         {cat}
       </span>
     ))}
   ```

   Shows users which category/brand filters are active.

4. **Suspense with Skeleton:**
   ```typescript
   <Suspense fallback={<ProductGridSkeleton />}>
     <ProductGrid params={queryParams} />
   </Suspense>
   ```
   Skeleton loader shows while data fetches; doesn't block HTML stream.

#### ProductSidebar: Client-Side Filter Manager

**File:** `src/components/filters/ProductSidebar.tsx`

**State Management Strategy:**
We use **Next.js URL Search Params instead of `useState`** for filters. This ensures:

- ✅ URLs are shareable (copy link to friend includes filters).
- ✅ Browser back/forward works natively.
- ✅ Searchable by users (Ctrl+K to find filtered products).
- ✅ SEO-friendly (Google crawls parameterized URLs).

**Filter Structure:**

```typescript
const CATEGORIES = [
  "Electronics",
  "Fashion",
  "Home & Kitchen",
  // ... 9 total
];

const CATEGORY_BRANDS: Record<string, string[]> = {
  "Electronics": ["Apple", "Samsung", "Google", "OnePlus", ...],
  "Fashion": ["Levi's", "Ralph Lauren", "Nike", ...],
  // ... context-sensitive brands per category
};

const DEFAULT_BRANDS = ["Apple", "Samsung", "Sony", "Nike", "Dyson", ...];

export function ProductSidebar() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const createQueryString = useCallback(
    (name: string, value: string) => {
      // Toggle: if value exists in ?category=X,Y,Z, remove it; else add it
      const params = new URLSearchParams(searchParams.toString());
      const currentValues = params.get(name)?.split(",") || [];

      if (currentValues.includes(value)) {
        // Remove
        params.set(name, currentValues.filter(v => v !== value).join(","));
      } else {
        // Add
        params.set(name, [...currentValues, value].join(","));
      }
      return params.toString();
    },
    [searchParams]
  );

  const toggleFilter = (type: "category" | "brand", value: string) => {
    router.push(`${pathname}?${createQueryString(type, value)}`, {
      scroll: false, // No jarring page jumps
    });
  };
}
```

**Brand Filtering Logic:**

```typescript
const selectedCategories =
  searchParams.get("category")?.split(",").filter(Boolean) || [];

let brandsToShow: string[] = [];
if (selectedCategories.length > 0) {
  // Show only brands from selected categories
  const brandSet = new Set<string>();
  selectedCategories.forEach((cat) => {
    const brands = CATEGORY_BRANDS[cat];
    if (brands) brands.forEach((b) => brandSet.add(b));
  });
  brandsToShow = Array.from(brandSet).sort();
} else {
  // Default: show top brands across all categories
  brandsToShow = DEFAULT_BRANDS;
}
```

**UI:**

- **Checkbox for each category/brand** — controlled by `checked={selectedCategories.includes(category)}`.
- **Dynamic brand list** — adapts based on selected categories (UX best practice).
- **Divider line** — separates categories from brands visually.

### 4.2 Product Detail Page (PDP) — `/products/[id]`

**File:** `src/app/products/[id]/page.tsx`

**Purpose:**
Deep-dive product view with high-resolution images, detailed descriptions, pricing, and purchase CTAs.

### 4.3 Admin Catalog (Pagination Engine)

**File:** `src/features/admin/components/AdminProductsView.tsx`

**Purpose:**
A high-density administrative table capable of iterating safely over thousands of items using discrete numeric navigation rather than infinite scroll. 

**Pagination Architecture:**
- **Ellipsis Pre-computation:** Implemented intelligent `O(1)` page range calculation showing adjacent pages (`1, ... 4, 5, 6, ... 16`) to minimize screen real estate.
- **Header Metadata Parsing:** Typescript API extractors intelligently grab `res.headers.get("X-Total-Count")` sent by the API Gateway to calculate absolute maximum pages without eagerly buffering all data.
- **Relative Routing Hardening:** Solved router namespace collisions where row-click paths resolved to implicit relative URLs (e.g. `/admin/products/undefined -> 404`). Fixed to resolve correctly to the standard public PDP using absolute pathing (`/products/[id]`).

**Architecture:**

```
URL: /products/65a4f2e8c1d0b3a4e5f6g7h8
           ↓
params.id (dynamic route segment)
           ↓
getProductById(id) [server-side API call]
           ↓
Product object (or null if 404)
           ↓
ProductDetailPage renders image, specs, actions
```

**Key Code:**

```typescript
interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { id } = await params;
  const product = await getProductById(id);

  if (!product) {
    notFound(); // Triggers app/not-found.tsx
  }

  const displayImage = product.imageUrl || FALLBACK_IMAGE;

  return (
    <main className="max-w-screen-xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row gap-8 lg:gap-16">

        {/* Left: Product Image with hover zoom effect */}
        <div className="w-full md:w-1/2">
          <div className="relative aspect-square rounded-2xl overflow-hidden">
            <Image
              src={displayImage}
              alt={product.name}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover group-hover:scale-105 transition-transform"
            />
          </div>
        </div>

        {/* Right: Details column */}
        <div className="w-full md:w-1/2 space-y-8">
          <div className="space-y-4">
            <span className="text-brand-primary font-bold uppercase">
              {product.brand}
            </span>
            <h1 className="text-4xl font-extrabold">
              {product.name}
            </h1>

            {/* Stock status badge */}
            {product.inStock ? (
              <span className="bg-success/15 text-success px-3 py-1">In Stock</span>
            ) : (
              <span className="bg-destructive/15 text-destructive px-3 py-1">Out of Stock</span>
            )}
          </div>

          {/* Pricing */}
          <div className="space-y-2">
            <div className="flex items-baseline gap-4">
              <span className="text-4xl font-black">
                ${product.price.toFixed(2)}
              </span>
              <span className="text-lg text-muted-foreground line-through">
                ${(product.price * 1.2).toFixed(2)}
              </span>
            </div>
            <p className="text-sm text-brand-accent">
              Inclusive of all taxes
            </p>
          </div>

          {/* Description */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg">Description</h3>
            <p className="text-muted-foreground leading-relaxed">
              {product.description}
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex gap-4 pt-6 border-t">
            <Button size="lg" disabled={!product.inStock}>
              <ShoppingCart /> Add to Cart
            </Button>
            <Button size="lg" variant="primary" disabled={!product.inStock}>
              <Zap /> Buy Now
            </Button>
          </div>

          {/* Trust badges */}
          <div className="grid grid-cols-2 gap-4 pt-6">
            <div className="flex items-center gap-3 text-sm">
              <ShieldCheck /> 1 Year Warranty
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Truck /> Free Delivery
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
```

**UX Patterns:**

- **Product Images:** Full-width on mobile, 50vw on desktop for balanced layout.
- **Pricing Clearly Shown:** Original price struck; discount percentage implied.
- **Stock Status:** Dominant badge at top; buttons disabled if out of stock.
- **Trust Indicators:** Warranty, delivery, returns displayed below fold.
- **Responsive Buttons:** Stack on mobile (100% width), side-by-side on desktop.

**Fallback Handling:**

```typescript
const fallbackImage = `https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&h=800&fit=crop`;
const displayImage = product.imageUrl || fallbackImage;
```

If the Go backend doesn't return an image URL, we gracefully fall back to a generic product image.

---

## 5. Performance & Resilience Optimizations

### 5.1 Image Optimization

**File:** `next.config.ts`

```typescript
const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com", // CDN-served images (Phase 5+)
      },
      {
        protocol: "https",
        hostname: "source.unsplash.com", // Unsplash direct URLs
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com", // Unsplash API URLs
      },
      {
        protocol: "https",
        hostname: "loremflickr.com", // Fallback placeholder service
      },
    ],
  },
};
```

**Why whitelisting?**

- Security: Next.js Image component only optimizes whitelisted domains by default.
- Performance: Can leverage CDN caching and Next.js image transformation (resize, format).
- Predictability: External image domains are explicit; easier to audit and manage.

**Image Component Usage:**

```typescript
<Image
  src={product.imageUrl}
  alt={product.name}
  fill                          // Responsive sizing
  sizes="(max-width: 768px) 100vw, 50vw"  // Mobile: full, desktop: half-width
  className="object-cover"      // Preserve aspect ratio
  priority                      // LCP image on PDP
/>
```

**Optimizations:**

- `fill + sizes` → Automatically generates srcset; browser picks best resolution.
- `priority` → Preloads critical images; improves Largest Contentful Paint (LCP).
- `object-cover` → Prevents distortion; crops gracefully if aspect ratio differs.

### 5.2 Data Mapping & Type Safety

**Problem:** Go backend returns MongoDB ObjectId and sometimes uses `stock: number` (legacy).

**Solution:** Central mapping in API fetchers.

```typescript
// src/features/products/api/getProducts.ts
return data.map((p: any) => ({
  id: p.id || p._id?.$oid || p._id || "", // Handle multiple ID shapes
  name: p.name || "",
  brand: p.brand || "",
  category: p.category || "",
  description: p.description || "",
  price: p.price || 0,
  inStock: p.inStock ?? true, // New boolean; defaults to true
  imageUrl: p.imageUrl || p.image_url || p.ImageURL || "", // Handle naming variations
}));
```

**Benefits:**

- ✅ Frontend types are stable; backend changes don't cascade.
- ✅ Defensive coding: handles both camelCase and snake_case.
- ✅ Single source of truth: Product interface is defined in `/types`.

### 5.3 Suspense & Streaming for Fast Perceived Performance

**File:** `src/app/page.tsx` (homepage)

```typescript
export default function Home() {
  return (
    <main className="space-y-12">
      <section>
        <h2>Suggested for You</h2>

        {/* Suspense boundary prevents blocking the entire page */}
        <Suspense fallback={<ProductGridSkeleton />}>
          <ProductGrid /> {/* Server Component: fetches data */}
        </Suspense>
      </section>
    </main>
  );
}

function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-[360px] bg-card border border-border animate-pulse rounded-xl" />
      ))}
    </div>
  );
}
```

**How It Works:**

1. **HTML Streaming:** Next.js sends:
   - Navbar (synchronous, fast)
   - CategoryRibbon (synchronous, fast)
   - PromoCarousel (synchronous, fast)
   - ProductGridSkeleton (fallback UI)
   - → All in initial HTML response

2. **Then, in parallel:**
   - ProductGrid fetches from API Gateway
   - Once data arrives, React streams the real grid to the client
   - Client replaces skeleton with real products

3. **User Experience:**
   - Page appears interactive in ~0.5s (skeleton version)
   - Real products load in background (~1-2s)
   - No blank page or loading spinner

**Suspense in PLP:**

```typescript
// src/app/products/page.tsx
<Suspense fallback={<ProductGridSkeleton />}>
  <ProductGrid params={queryParams} />
</Suspense>
```

Same pattern: skeleton renders immediately; grid fetches and streams in.

### 5.4 Incremental Static Regeneration (ISR)

**File:** `src/features/products/api/getProducts.ts`

```typescript
const res = await fetch(url, {
  next: { revalidate: 30 }, // Cache for 30 seconds, then revalidate on next request
});
```

**What is ISR?**

- Page is **generated once** and cached in CDN.
- After 30 seconds of no requests, the next request triggers a **background rebuild**.
- Old cached version is served while rebuild happens.
- **Result:** Fresh data every 30s, without blocking users.

**Impact:**

- **Users:** Fast page loads (cached), fresh products (30s SLA).
- **Backend:** Reduced API load (requests throttled by revalidation interval).
- **Operations:** No explicit cache invalidation needed; automatic.

**Alternative: On-Demand Revalidation (Phase 5+)**

```typescript
// When a new product is added, invalidate cache:
revalidateTag("products");
```

### 5.5 Error Boundaries & Graceful Degradation

**File:** `src/app/error.tsx`

```typescript
"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center p-8">
      <h2 className="text-2xl font-bold">Something went wrong!</h2>
      <p className="text-muted-foreground">{error.message}</p>
      <button
        onClick={() => reset()}
        className="mt-6 px-4 py-2 bg-primary text-white rounded"
      >
        Try again
      </button>
    </div>
  );
}
```

**When Triggered:**

- ProductGrid fails to fetch? Error Boundary catches it.
- User sees recoverable error message, not blank page.
- "Try again" button retries; useful for transient network failures.

### 5.6 Loading States & Skeleton Patterns

**File:** `src/app/products/loading.tsx`

```typescript
export default function Loading() {
  return (
    <div className="space-y-8 p-8">
      {/* Skeleton matching page layout */}
      <div className="flex gap-8">
        <div className="w-64 h-96 bg-muted border border-border rounded-xl animate-pulse" />
        <div className="flex-1 space-y-4">
          <div className="h-10 bg-muted rounded w-2/3 animate-pulse" />
          <div className="grid grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="h-64 bg-muted rounded animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
```

**Usage:**

- Shown while page data loads.
- Matches expected layout (2-col grid with sidebar).
- `animate-pulse` visual cue that content is loading.

---

## 6. Theming & Design System

### 6.1 Design Tokens (Tailwind Nova Preset)

**Geist Font Stack:**

- Modern, accessible, optimized for e-commerce.
- Configured in `layout.tsx`:
  ```typescript
  const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });
  ```

**Color Palette Example:**

```
bg-background      // Primary surface (dark: #0a0a0a, light: #ffffff)
text-foreground    // Primary text
bg-card            // Secondary surface (product cards)
border-border      // Divider lines
bg-elevated        // Tertiary surface (modals, sidebars)
bg-hover           // Hover state background

brand-primary      // CTA primary (accent color)
brand-accent       // Secondary CTA, badges
success/destructive // Stock status, validation
```

### 6.2 Dark/Light Mode Switching

**Implementation:**

```typescript
// Navbar.tsx
const { theme, setTheme } = useTheme();

<button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
  {theme === "dark" ? <Sun /> : <Moon />}
</button>
```

**How `next-themes` works:**

1. Reads user preference from localStorage or system.
2. Applies `dark` class to `<html>` tag.
3. Tailwind's `dark:` selector applies dark styles.
4. Hydration-safe (avoids FOUC — Flash of Unstyled Content).

---

## 7. Deployment & Operations

### 7.1 Build & Deployment Checklist

```bash
# 1. Verify image domains are whitelisted in next.config.ts
# 2. Ensure API Gateway URL is correct (http://localhost:8000 dev, production URL for prod)
# 3. Build and test locally:
npm run build
npm run start

# 4. Run Lighthouse audit for performance
# 5. Deploy to Vercel or self-hosted Next.js server
```

### 7.2 Environment Variables

**Create `.env.local`:**

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

**Update API calls if needed:**

```typescript
const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
const url = `${API_BASE}/api/products`;
```

### 7.3 Monitoring & Observability

**Key Metrics to Track:**

- **FCP (First Contentful Paint):** Skeleton appears.
- **LCP (Largest Contentful Paint):** Product image fully renders.
- **CLS (Cumulative Layout Shift):** Ensure no jumps when real data replaces skeleton.
- **Time to Interactive (TTI):** Page is responsive.

**Tools:**

- Next.js Analytics (built-in on Vercel).
- Google PageSpeed Insights.
- Sentry for error tracking.

---

## 8. Future Phases (Roadmap)

### Phase 5: Cart & Checkout

- Integrate cart state management (Redux/Zustand).
- Build checkout flow with address, payment integration.
- Order confirmation page.

### Phase 6: User Accounts & Recommendations

- Auth service integration (JWT tokens).
- User profile, order history.
- ML-based product recommendations (collaborative filtering).

### Phase 7: Admin Dashboard

- Product management (CRUD operations).
- Inventory sync with backend.
- Analytics dashboard (popular categories, sales trends).

### Phase 8: Advanced Features

- Wishlist / Save for Later.
- Product reviews & ratings.
- Real-time inventory updates via WebSockets.
- Video product previews.

---

## 9. Troubleshooting & FAQs

### Q: Why are images not loading?

**A:** Check `next.config.ts` for the remote domain:

```typescript
remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }];
```

### Q: Search is not returning results.

**A:** Verify Go backend is running:

```bash
curl http://localhost:8000/api/products?search=mobile
```

### Q: Filters don't persist after browser refresh.

**A:** By design, filters are stored in URL params, not localStorage. Browser back/forward work; hard refresh starts fresh.

### Q: ProductGrid skeleton shows but data never loads.

**A:** Check browser DevTools Console for API errors:

```javascript
// Should see log:
// [getProducts] Successfully returned 12 products (Filters: Category=Electronics|Brand=ALL)
```

---

## 10. Automated Testing Strategy (Jest & RTL)

### 10.1 Next.js App Router Mocking
We implemented strict mocks for `next/navigation` to simulate client-side routing within the JSDOM environment.
- **`useRouter`**: Mocked with a `jest.fn()` tracking `push()` calls, verifying that filters (like `?category=Mobiles`) correctly update the URL natively without causing page reloads.
- **`useSearchParams` and `usePathname`**: Mocked to supply initial route states and simulated `URLSearchParams` instances.

### 10.2 React Testing Library (RTL) vs. Radix UI
Radix UI (which underpins ShadCN) relies on pointer events (`onPointerDown`) and complex accessibility nodes that standard JSDOM click events often miss.
- **The Solution:** We explicitly mocked the internal `Checkbox` component using a `<button>` wrapper. This guarantees that `onCheckedChange` is intercepted reliably when `fireEvent.click()` is fired.
- **Assertions:** All DOM queries use `getByTestId` or native label accessors for strict AAA testing practices.

### 10.3 Form Validation & Server Actions
- Tested `LoginForm` and `RegisterForm` components rigorously.
- Inputs are targeted using `getByPlaceholderText` and `getByRole`.
- Verified that Zod schema validation messages (like password mismatch) appear in the UI.
- Simulated Server Actions (`loginAction`, `register`) checking parameter payloads upon submission.

---

## 11. Key Takeaways

✨ **This phase delivered a production-ready e-commerce UI on Next.js 15**, emphasizing:

1. **Clean Architecture:** Decoupled features with strict types.
2. **User Experience:** Retail-grade UX (Flipkart/Amazon patterns).
3. **Performance:** ISR, streaming, skeleton loaders prevent slow loads.
4. **Maintainability:** Server Components by default; minimal client-side state.
5. **Resilience:** Error boundaries, fallback images, ISR ensure graceful degradation.

**The foundation is solid.** Phase 5+ can layer shopping cart, checkout, and user accounts without disrupting the catalog.

---

**Document Version:** 1.0  
**Last Updated:** March 2026  
**Maintainers:** Frontend Architecture Team, Orchestrix Project  
**Status:** Complete & Tested
