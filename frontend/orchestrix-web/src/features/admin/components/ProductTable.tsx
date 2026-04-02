'use client';

import Image from 'next/image';
import { ProductResponse } from '@/features/admin/api/adminProducts';
import { fetchBulkStock } from '@/features/inventory/api/inventory.api';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { PackageX, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { EditProductDialog } from './EditProductDialog';
import { DeleteProductDialog } from './DeleteProductDialog';
import { useState, useEffect } from 'react';

interface ProductTableProps {
  products: ProductResponse[];
  isLoading: boolean;
  onRefresh: () => void;
  allProducts?: ProductResponse[];
}

function ProductRowSkeleton() {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell>
        <Skeleton className="h-10 w-10 rounded-md" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-40 rounded" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-24 rounded" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-24 rounded" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-16 rounded" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-16 rounded" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-6 w-20 rounded-full" />
      </TableCell>
      <TableCell>
        <div className="flex gap-2 justify-end">
          <Skeleton className="h-8 w-8 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-md" />
        </div>
      </TableCell>
    </TableRow>
  );
}

export function ProductTable({ products, isLoading, onRefresh, allProducts }: ProductTableProps) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [stockMap, setStockMap] = useState<Map<string, number>>(new Map());
  const [isLoadingStock, setIsLoadingStock] = useState(false);

  useEffect(() => {
    const loadStock = async () => {
      if (products.length === 0) return;
      
      setIsLoadingStock(true);
      try {
        const result = await fetchBulkStock(products.map(p => p.id));
        if (result.success) {
          setStockMap(result.stockMap);
        }
      } catch (error) {
        console.error('[Admin] Failed to fetch stock:', error);
      } finally {
        setIsLoadingStock(false);
      }
    };

    loadStock();
  }, [products]);

  const handleRowClick = (id: string) => {
    router.push(`/products/${id}`);
  };

  const getStockQuantity = (productId: string): number => {
    return stockMap.get(productId) ?? products.find(p => p.id === productId)?.availableQuantity ?? 0;
  };

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent border-border">
            <TableHead className="w-[60px] text-muted-foreground text-xs uppercase tracking-wider">
              Image
            </TableHead>
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">
              Name
            </TableHead>
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">
              Category
            </TableHead>
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">
              Brand
            </TableHead>
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">
              Price
            </TableHead>
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">
              Stock
            </TableHead>
            <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">
              Status
            </TableHead>
            <TableHead className="text-right text-muted-foreground text-xs uppercase tracking-wider">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {isLoading &&
            Array.from({ length: 5 }).map((_, i) => <ProductRowSkeleton key={i} />)}

          {!isLoading && products.length === 0 && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={8}>
                <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
                  <PackageX className="h-10 w-10 opacity-40" />
                  <p className="text-sm font-medium">No products found.</p>
                  <p className="text-xs opacity-60">
                    Add your first product using the button above.
                  </p>
                </div>
              </TableCell>
            </TableRow>
          )}

          {!isLoading &&
            products.map((product) => {
              const stockQty = getStockQuantity(product.id);
              const isLowStock = stockQty > 0 && stockQty <= 10;
              
              return (
                <TableRow
                  key={product.id}
                  className="border-border transition-colors duration-150 hover:bg-muted/40"
                >
                  <TableCell className="cursor-pointer" onClick={() => handleRowClick(product.id)}>
                    <div className="relative h-10 w-10 overflow-hidden rounded-md border border-border bg-muted flex-shrink-0">
                      {product.imageUrl ? (
                        <Image
                          src={product.imageUrl}
                          alt={product.name}
                          fill
                          className="object-cover"
                          sizes="40px"
                          unoptimized
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <PackageX className="h-4 w-4 text-muted-foreground/50" />
                        </div>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="font-medium text-foreground max-w-[220px] truncate cursor-pointer" onClick={() => handleRowClick(product.id)}>
                    {product.name}
                  </TableCell>

                  <TableCell className="text-sm text-text-secondary cursor-pointer" onClick={() => handleRowClick(product.id)}>
                    {product.category}
                  </TableCell>

                  <TableCell className="text-sm text-text-secondary cursor-pointer" onClick={() => handleRowClick(product.id)}>
                    {product.brand}
                  </TableCell>

                  <TableCell className="text-sm font-semibold tabular-nums text-foreground cursor-pointer" onClick={() => handleRowClick(product.id)}>
                    ${product.price.toFixed(2)}
                  </TableCell>

                  <TableCell className="cursor-pointer" onClick={() => handleRowClick(product.id)}>
                    {isLoadingStock ? (
                      <div className="flex items-center gap-1.5">
                        <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">Loading...</span>
                      </div>
                    ) : (
                      <span className={`text-sm font-medium ${
                        stockQty === 0 
                          ? 'text-destructive' 
                          : isLowStock 
                            ? 'text-yellow-600' 
                            : 'text-foreground'
                      }`}>
                        {stockQty}
                      </span>
                    )}
                  </TableCell>

                  <TableCell className="cursor-pointer" onClick={() => handleRowClick(product.id)}>
                    {stockQty === 0 ? (
                      <Badge
                        className="border-transparent bg-[var(--status-error)]/15 text-[var(--status-error)] hover:bg-[var(--status-error)]/25 text-xs font-medium"
                      >
                        Out of Stock
                      </Badge>
                    ) : isLowStock ? (
                      <Badge
                        className="border-transparent bg-yellow-500/15 text-yellow-600 hover:bg-yellow-500/25 text-xs font-medium"
                      >
                        Low Stock
                      </Badge>
                    ) : (
                      <Badge
                        className="border-transparent bg-[var(--status-success)]/15 text-[var(--status-success)] hover:bg-[var(--status-success)]/25 text-xs font-medium"
                      >
                        In Stock
                      </Badge>
                    )}
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(product.id);
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-transparent text-foreground shadow-sm hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring"
                        aria-label="Edit product"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingId(product.id);
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--status-error)]/20 bg-transparent text-[var(--status-error)] shadow-sm hover:bg-[var(--status-error)]/10 focus:outline-none focus:ring-2 focus:ring-[var(--status-error)]"
                        aria-label="Delete product"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                      </button>
                    </div>
                    
                    {editingId === product.id && (
                      <EditProductDialog
                        product={product}
                        open={true}
                        onOpenChange={(open) => !open && setEditingId(null)}
                        onSuccess={onRefresh}
                        products={allProducts ?? products}
                      />
                    )}
                    {deletingId === product.id && (
                      <DeleteProductDialog
                        product={product}
                        open={true}
                        onOpenChange={(open) => !open && setDeletingId(null)}
                        onSuccess={onRefresh}
                      />
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
        </TableBody>
      </Table>
    </div>
  );
}
