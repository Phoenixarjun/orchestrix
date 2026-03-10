'use client';

import Image from 'next/image';
import { ProductResponse } from '@/features/admin/api/adminProducts';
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
import { PackageX } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { EditProductDialog } from './EditProductDialog';
import { DeleteProductDialog } from './DeleteProductDialog';
import { useState } from 'react';

// ==========================================
// SKELETON ROW
// ==========================================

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

// ==========================================
// PRODUCT TABLE
// ==========================================

interface ProductTableProps {
  products: ProductResponse[];
  isLoading: boolean;
  onRefresh: () => void;
}

export function ProductTable({ products, isLoading, onRefresh }: ProductTableProps) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleRowClick = (id: string) => {
    // Navigate to the public product detail page
    router.push(`/products/${id}`);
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
              Status
            </TableHead>
            <TableHead className="text-right text-muted-foreground text-xs uppercase tracking-wider">
              Actions
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {/* ---- Loading state ---- */}
          {isLoading &&
            Array.from({ length: 5 }).map((_, i) => <ProductRowSkeleton key={i} />)}

          {/* ---- Empty state ---- */}
          {!isLoading && products.length === 0 && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={7}>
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

          {/* ---- Product rows ---- */}
          {!isLoading &&
            products.map((product) => (
              <TableRow
                key={product.id}
                className="border-border transition-colors duration-150 hover:bg-muted/40"
              >
                {/* Thumbnail */}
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

                {/* Name */}
                <TableCell className="font-medium text-foreground max-w-[220px] truncate cursor-pointer" onClick={() => handleRowClick(product.id)}>
                  {product.name}
                </TableCell>

                {/* Category */}
                <TableCell className="text-sm text-text-secondary cursor-pointer" onClick={() => handleRowClick(product.id)}>
                  {product.category}
                </TableCell>

                {/* Brand */}
                <TableCell className="text-sm text-text-secondary cursor-pointer" onClick={() => handleRowClick(product.id)}>
                  {product.brand}
                </TableCell>

                {/* Price */}
                <TableCell className="text-sm font-semibold tabular-nums text-foreground cursor-pointer" onClick={() => handleRowClick(product.id)}>
                  ${product.price.toFixed(2)}
                </TableCell>

                {/* Status Badge */}
                <TableCell className="cursor-pointer" onClick={() => handleRowClick(product.id)}>
                  {product.inStock ? (
                    <Badge
                      className="border-transparent bg-[var(--status-success)]/15 text-[var(--status-success)] hover:bg-[var(--status-success)]/25 text-xs font-medium"
                    >
                      In Stock
                    </Badge>
                  ) : (
                    <Badge
                      className="border-transparent bg-[var(--status-error)]/15 text-[var(--status-error)] hover:bg-[var(--status-error)]/25 text-xs font-medium"
                    >
                      Out of Stock
                    </Badge>
                  )}
                </TableCell>

                {/* Actions */}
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
                  
                  {/* Dialogs mounted inside the row, keyed by unique state */}
                  {editingId === product.id && (
                    <EditProductDialog
                      product={product}
                      open={true}
                      onOpenChange={(open) => !open && setEditingId(null)}
                      onSuccess={onRefresh}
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
            ))}
        </TableBody>
      </Table>
    </div>
  );
}
