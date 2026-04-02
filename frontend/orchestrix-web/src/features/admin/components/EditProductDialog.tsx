'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProductSchema, type CreateProductFormData } from '@/lib/schema/admin.schema';
import { updateProduct, type ProductResponse } from '@/features/admin/api/adminProducts';
import { fetchStockById, updateInventoryStock } from '@/features/inventory/api/inventory.api';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Edit, PackageCheck, CheckCircle2, AlertTriangle, Loader2, Package } from 'lucide-react';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-[var(--status-error)]">{message}</p>;
}

interface EditProductDialogProps {
  product: ProductResponse;
  onSuccess: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: { category: string }[];
}

export function EditProductDialog({ product, onSuccess, open, onOpenChange, products }: EditProductDialogProps) {
  const { token } = useAuthHydration();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [stockQuantity, setStockQuantity] = useState<number>(0);
  const [isLoadingStock, setIsLoadingStock] = useState(false);

  const categories = Array.from(new Set(products.map((p) => p.category))).sort();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateProductFormData>({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      name: product.name,
      description: product.description,
      brand: product.brand,
      category: product.category,
      price: product.price,
      imageUrl: product.imageUrl || '',
      inStock: product.inStock,
    },
  });

  useEffect(() => {
    reset({
      name: product.name,
      description: product.description,
      brand: product.brand,
      category: product.category,
      price: product.price,
      imageUrl: product.imageUrl || '',
      inStock: product.inStock,
    });
    setServerError(null);
    setSuccessMessage(null);
    setWarningMessage(null);
  }, [product, reset, open]);

  useEffect(() => {
    const loadLiveStock = async () => {
      if (!open || !product.id) return;
      
      setIsLoadingStock(true);
      try {
        const result = await fetchStockById(product.id);
        if (result.success) {
          setStockQuantity(result.quantity);
        } else {
          setStockQuantity(product.availableQuantity ?? 0);
        }
      } catch {
        setStockQuantity(product.availableQuantity ?? 0);
      } finally {
        setIsLoadingStock(false);
      }
    };

    loadLiveStock();
  }, [open, product.id, product.availableQuantity]);

  const inStockValue = watch('inStock');

  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      setServerError(null);
      setSuccessMessage(null);
      setWarningMessage(null);
    }
    onOpenChange(isOpen);
  };

  const onSubmit = async (data: CreateProductFormData) => {
    if (!token) return;
    setServerError(null);
    setSuccessMessage(null);
    setWarningMessage(null);

    try {
      const catalogResult = await updateProduct(token, product.id, {
        ...data,
        imageUrl: data.imageUrl ?? '',
      });

      const inventoryResult = await updateInventoryStock(product.id, stockQuantity, token);

      if (catalogResult.success && inventoryResult.success) {
        setSuccessMessage(`"${data.name}" and stock updated successfully.`);
        onSuccess();
        handleClose(false);
      } else if (catalogResult.success && !inventoryResult.success) {
        setWarningMessage(
          `Product details saved, but stock update failed. Please try again.`
        );
        onSuccess();
        handleClose(false);
      } else {
        setServerError('message' in catalogResult ? catalogResult.message : 'Failed to update product.');
      }
    } catch (error) {
      console.error('[EditProductDialog] Submit error:', error);
      setServerError('An unexpected error occurred. Please try again.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-accent/10">
              <Edit className="h-5 w-5 text-brand-accent" />
            </div>
            <div>
              <DialogTitle>Edit Product</DialogTitle>
              <DialogDescription className="mt-0.5">
                Update the details for &quot;{product.name}&quot;.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-2 space-y-4">
          {serverError && (
            <div className="rounded-md border border-[var(--status-error)]/20 bg-[var(--status-error)]/10 p-3 text-sm text-[var(--status-error)]">
              {serverError}
            </div>
          )}

          {successMessage && (
            <div className="flex items-center gap-2 rounded-md border border-[var(--status-success)]/20 bg-[var(--status-success)]/10 p-3 text-sm text-[var(--status-success)]">
              <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
              {successMessage}
            </div>
          )}

          {warningMessage && (
            <div className="flex items-center gap-2 rounded-md border border-yellow-500/20 bg-yellow-500/10 p-3 text-sm text-yellow-600">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              {warningMessage}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Input
                label="Product Name *"
                placeholder="e.g. Wireless Headphones"
                error={errors.name?.message}
                {...register('name')}
              />
            </div>
            <div>
              <Input
                label="Brand *"
                placeholder="e.g. Sony"
                error={errors.brand?.message}
                {...register('brand')}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-category"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Category *
              </label>
              <select
                id="edit-category"
                {...register('category')}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="">Select a category...</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <FieldError message={errors.category?.message} />
            </div>
            <div>
              <Input
                label="Price (USD) *"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="e.g. 49.99"
                error={errors.price?.message}
                {...register('price', { valueAsNumber: true })}
              />
            </div>
          </div>

          <div>
            <Input
              label="Image URL"
              type="url"
              placeholder="https://example.com/product.jpg"
              error={errors.imageUrl?.message}
              {...register('imageUrl')}
            />
          </div>

          <div>
            <label
              htmlFor="edit-description"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              Description *
            </label>
            <Textarea
              id="edit-description"
              placeholder="Describe the product in detail..."
              rows={4}
              className="resize-none bg-background text-sm"
              {...register('description')}
            />
            <FieldError message={errors.description?.message} />
          </div>

          <div className="rounded-lg border border-border bg-muted/30 px-4 py-3 space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-primary/10">
                <Package className="h-4 w-4 text-brand-primary" />
              </div>
              <div className="flex-1">
                <label
                  htmlFor="stock-quantity"
                  className="block text-sm font-medium text-foreground"
                >
                  Stock Quantity
                </label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Real-time inventory from PostgreSQL
                </p>
              </div>
              {isLoadingStock && (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              )}
            </div>
            <Input
              id="stock-quantity"
              type="number"
              min="0"
              step="1"
              placeholder="Enter quantity"
              value={stockQuantity}
              onChange={(e) => setStockQuantity(Math.max(0, parseInt(e.target.value) || 0))}
              disabled={isLoadingStock}
              className="bg-background"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-foreground">In Stock</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {inStockValue
                  ? 'Product is currently available to purchase.'
                  : 'Product is currently unavailable.'}
              </p>
            </div>
            <Switch
              checked={inStockValue}
              onCheckedChange={(checked) => setValue('inStock', checked)}
              aria-label="Toggle in-stock status"
            />
          </div>

          <DialogFooter className="mt-6 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || isLoadingStock}
              className="min-w-[130px]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <PackageCheck className="mr-2 h-4 w-4" />
                  Save Changes
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
