export default function ProductDetailLoading() {
  return (
    <div className="flex flex-col min-h-screen bg-bg-surface">
      <main className="flex-1 w-full max-w-screen-xl mx-auto px-4 md:px-8 py-8 md:py-12">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-16">
          
          {/* Left: Image Skeleton */}
          <div className="w-full md:w-1/2 flex justify-center">
            <div className="w-full aspect-square max-w-lg rounded-2xl bg-card border border-border animate-pulse" />
          </div>

          {/* Right: Details Skeleton */}
          <div className="w-full md:w-1/2 flex flex-col space-y-8">
            <div className="space-y-4">
              <div className="h-4 bg-muted animate-pulse rounded w-24" />
              <div className="h-12 bg-card animate-pulse rounded w-3/4" />
              <div className="h-6 bg-muted animate-pulse rounded w-1/3" />
            </div>

            <div className="space-y-2">
              <div className="h-10 bg-card animate-pulse rounded w-1/3" />
            </div>

            <div className="space-y-4 pt-4">
              <div className="h-6 bg-muted animate-pulse rounded w-1/4" />
              <div className="space-y-2">
                <div className="h-4 bg-card animate-pulse rounded w-full" />
                <div className="h-4 bg-card animate-pulse rounded w-5/6" />
                <div className="h-4 bg-card animate-pulse rounded w-4/6" />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-8">
              <div className="h-14 bg-muted animate-pulse rounded w-full sm:w-1/2" />
              <div className="h-14 bg-muted animate-pulse rounded w-full sm:w-1/2" />
            </div>
          </div>
          
        </div>
      </main>
    </div>
  );
}
