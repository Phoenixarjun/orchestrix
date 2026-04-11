import { ProductGrid } from "@/features/products/components/ProductGrid";
import { CategoryRibbon } from "@/components/navigation/CategoryRibbon";
import { PromoCarousel } from "@/components/marketing/PromoCarousel";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export const dynamic = 'force-dynamic';

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-bg-surface">
      {/* 1. Category Ribbon immediately below Navbar */}
      <CategoryRibbon />

      {/* 2. Marketing Carousel taking up the prominent fold */}
      <PromoCarousel />

      {/* 3. Product Rails (Flipkart style "Suggested for You" blocks) */}
      <main className="flex-1 w-full max-w-screen-2xl mx-auto px-4 md:px-8 py-6 space-y-12">
        
        <section>
          <div className="flex items-center justify-between mb-4 px-2">
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
              Suggested for You
              <Link href="/products" className="inline-flex items-center justify-center p-1 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
                <ChevronRight className="h-4 w-4" />
              </Link>
            </h2>
          </div>
          
          {/* We wrap the async server component in Suspense to prevent blocking the HTML stream */}
          <Suspense fallback={<ProductGridSkeleton />}>
            <ProductGrid />
          </Suspense>
        </section>

      </main>
    </div>
  );
}

function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="rounded-md border border-border bg-card overflow-hidden shadow-sm animate-pulse h-[360px]">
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
