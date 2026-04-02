'use client';

import { useState, useCallback } from 'react';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { getAdminProducts, getAllProductsForCategories, type ProductResponse } from '@/features/admin/api/adminProducts';
import { ProductTable } from '@/features/admin/components/ProductTable';
import { CreateProductDialog } from '@/features/admin/components/CreateProductDialog';
import { LayoutDashboard, RefreshCw, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useEffect } from 'react';

import { Input } from '@/components/ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function AdminProductsView() {
  const { token } = useAuthHydration();
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [allProductsForCategories, setAllProductsForCategories] = useState<ProductResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination & Filter State
  const [page, setPage] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const limit = 10;
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [brand, setBrand] = useState('ALL');

  // Debounce search input
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 500);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchProducts = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setError(null);

    const result = await getAdminProducts(token, {
      page,
      limit,
      search: debouncedSearch || undefined,
      category: category !== 'ALL' ? category : undefined,
      brand: brand !== 'ALL' ? brand : undefined,
    });

    if (result.success) {
      setProducts(result.data);
      setTotalProducts(result.total || 0);
    } else {
      setError(result.message);
    }
    setIsLoading(false);
  }, [token, page, limit, debouncedSearch, category, brand]);

  // Refetch when dependencies change
  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Reset page to 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, category, brand]);

  // Fetch all products for category dropdown
  useEffect(() => {
    const fetchAllProductsForCategories = async () => {
      if (!token) return;
      const result = await getAllProductsForCategories(token);
      if (result.success) {
        setAllProductsForCategories(result.data);
      }
    };
    fetchAllProductsForCategories();
  }, [token]);

  // Derived brands based on selected category
  const availableBrands = category === 'ALL'
    ? Array.from(new Set(allProductsForCategories.map(p => p.brand))).sort()
    : Array.from(new Set(allProductsForCategories.filter(p => p.category === category).map(p => p.brand))).sort();

  // Reset brand when category changes
  const handleCategoryChange = (newCategory: string) => {
    setCategory(newCategory);
    setBrand('ALL');
  };

  return (
    <div className="space-y-6">
      {/* ---- Page Header ---- */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-accent/10">
            <LayoutDashboard className="h-5 w-5 text-brand-accent" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Product Catalog
            </h1>
            <p className="text-sm text-muted-foreground">
              {isLoading
                ? 'Loading products...'
                : `${products.length} product${products.length !== 1 ? 's' : ''} total`}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 mt-3 sm:mt-0">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchProducts}
            disabled={isLoading}
            className="gap-1.5"
            aria-label="Refresh product list"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <CreateProductDialog onSuccess={fetchProducts} products={allProductsForCategories} />
        </div>
      </div>

      {/* ---- Error Banner ---- */}
      {error && !isLoading && (
        <div className="flex items-start gap-3 rounded-xl border border-[var(--status-error)]/20 bg-[var(--status-error)]/8 p-4 text-sm text-[var(--status-error)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <div>
            <p className="font-medium">Failed to load products</p>
            <p className="mt-0.5 opacity-80">{error}</p>
          </div>
        </div>
      )}

      {/* ---- Filters Bar ---- */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="flex-1">
          <Input
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full sm:max-w-xs"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <Select value={category} onValueChange={handleCategoryChange}>
            <SelectTrigger className="w-full sm:w-[160px] h-10 bg-background">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {Array.from(new Set(allProductsForCategories.map(p => p.category))).sort().map(cat => (
                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Select value={brand} onValueChange={setBrand}>
            <SelectTrigger className="w-full sm:w-[160px] h-10 bg-background">
              <SelectValue placeholder="Brand" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Brands</SelectItem>
              {availableBrands.map(brandName => (
                <SelectItem key={brandName} value={brandName}>{brandName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ---- Product Table ---- */}
      <ProductTable products={products} isLoading={isLoading} onRefresh={fetchProducts} allProducts={allProductsForCategories} />

      {/* ---- Pagination ---- */}
      <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-4">
        <p className="text-sm text-muted-foreground">
          Showing <span className="font-medium text-foreground">{products.length ? (page - 1) * limit + 1 : 0}</span> to <span className="font-medium text-foreground">{Math.min(page * limit, totalProducts)}</span> of <span className="font-medium text-foreground">{totalProducts}</span> results
        </p>
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || isLoading}
            className="h-8 px-2 sm:px-3"
          >
            Prev
          </Button>

          {/* Page numbers with ellipsis */}
          {!isLoading && (() => {
            const totalPages = Math.max(1, Math.ceil(totalProducts / limit));
            
            // Logic to determine which page buttons to show
            const getPageNumbers = () => {
              const delta = 2; // how many pages to show beside current page
              const range = [];
              for (let i = Math.max(2, page - delta); i <= Math.min(totalPages - 1, page + delta); i++) {
                range.push(i);
              }

              if (page - delta > 2) {
                range.unshift('...');
              }
              if (page + delta < totalPages - 1) {
                range.push('...');
              }

              range.unshift(1);
              if (totalPages > 1) {
                range.push(totalPages);
              }

              return range;
            };

            return getPageNumbers().map((num, idx) => {
              if (num === '...') {
                return (
                  <span key={`ellipsis-${idx}`} className="px-2 text-muted-foreground">
                    ...
                  </span>
                );
              }
              const pageNum = num as number;
              return (
                <Button
                  key={pageNum}
                  variant={page === pageNum ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setPage(pageNum)}
                  className={`h-8 w-8 p-0 ${page === pageNum ? 'bg-brand-accent text-white hover:bg-brand-accent/90' : ''}`}
                >
                  {pageNum}
                </Button>
              );
            });
          })()}

          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => p + 1)}
            disabled={page >= Math.ceil(totalProducts / limit) || isLoading}
            className="h-8 px-2 sm:px-3"
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
