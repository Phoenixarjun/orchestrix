export default function ProductsLoading() {
  return (
    <div className="flex flex-col min-h-screen bg-bg-surface">
      <main className="flex-1 w-full max-w-screen-2xl mx-auto px-4 md:px-8 py-8">
        <div className="flex flex-col md:flex-row gap-8">
          
          {/* Sidebar Skeleton */}
          <aside className="w-full md:w-64 shrink-0 space-y-6">
            <div className="h-6 bg-muted rounded w-1/2 animate-pulse mb-4" />
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-5 bg-card border border-border rounded animate-pulse w-full" />
              ))}
            </div>
            <div className="h-6 bg-muted rounded w-1/2 animate-pulse mt-8 mb-4" />
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-5 bg-card border border-border rounded animate-pulse w-full" />
              ))}
            </div>
          </aside>

          {/* Grid Skeleton */}
          <div className="flex-1 flex flex-col space-y-6">
            <div className="h-8 bg-muted rounded w-1/4 animate-pulse" />
            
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
          </div>
          
        </div>
      </main>
    </div>
  );
}
