import { ProductSidebar } from "@/components/filters/ProductSidebar";
import { ProductGrid } from "@/features/products/components/ProductGrid";
import { Suspense } from "react";

export const dynamic = "force-dynamic";

interface ProductsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  // Await searchParams in Next.js 15
  const params = await searchParams;
  
  // Convert standard searchParams to the strict types expected by our Fetcher
  const queryParams = {
    category: typeof params.category === "string" ? params.category : undefined,
    brand: typeof params.brand === "string" ? params.brand : undefined,
    search: typeof params.search === "string" ? params.search : undefined,
    minPrice: typeof params.minPrice === "string" ? params.minPrice : undefined,
    maxPrice: typeof params.maxPrice === "string" ? params.maxPrice : undefined,
  };

  return (
    <div className="flex flex-col min-h-screen bg-bg-surface">
      <main className="flex-1 w-full max-w-screen-2xl mx-auto px-4 md:px-8 py-8">
        <div className="flex flex-col md:flex-row gap-8">
          
          {/* Left Sidebar (Filters) */}
          <aside className="w-full md:w-64 shrink-0">
            <Suspense fallback={<div className="h-[600px] w-full rounded-lg bg-card border border-border animate-pulse" />}>
              <ProductSidebar />
            </Suspense>
          </aside>

          {/* Right Core Content (Grid) */}
          <div className="flex-1 flex flex-col space-y-6">
            <div className="flex flex-col space-y-2 md:space-y-4">
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3 flex-wrap">
                Products
                
                {/* Render active Categories as Badges */}
                {queryParams.category && queryParams.category.split(",").map((cat) => (
                  <span key={cat} className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary border border-primary/20">
                    {cat}
                  </span>
                ))}

                {/* Render active Brands as Badges */}
                {queryParams.brand && queryParams.brand.split(",").map((b) => (
                  <span key={b} className="inline-flex items-center rounded-full bg-accent/10 px-3 py-1 text-sm font-semibold text-accent border border-accent/20">
                    {b}
                  </span>
                ))}
              </h1>
            </div>

            <Suspense fallback={<ProductGridSkeleton />}>
              <ProductGrid params={queryParams} />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  );
}

function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {Array.from({ length: 15 }).map((_, i) => (
        <div key={i} className="rounded-xl border border-border bg-card overflow-hidden shadow-sm animate-pulse h-[360px]">
          <div className="h-48 bg-elevated w-full" />
          <div className="p-4 space-y-3">
            <div className="h-3 bg-muted rounded w-1/3 mt-2" />
            <div className="h-4 bg-muted rounded w-3/4" />
            <div className="h-6 bg-muted rounded w-1/4 mt-4" />
          </div>
        </div>
      ))}
    </div>
  );
}
