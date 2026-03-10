'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProductSchema, type CreateProductFormData } from '@/lib/schema/admin.schema';
import { updateProduct, type ProductResponse } from '@/features/admin/api/adminProducts';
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
import { Edit, PackageCheck, CheckCircle2, Loader2 } from 'lucide-react';

// ==========================================
// FIELD ERROR HELPER
// ==========================================

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-[var(--status-error)]">{message}</p>;
}

// ==========================================
// EDIT PRODUCT DIALOG
// ==========================================

interface EditProductDialogProps {
  product: ProductResponse;
  onSuccess: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditProductDialog({ product, onSuccess, open, onOpenChange }: EditProductDialogProps) {
  const { token } = useAuthHydration();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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

  // Re-initialize form when the product changes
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
  }, [product, reset, open]);

  const inStockValue = watch('inStock');

  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      setServerError(null);
      setSuccessMessage(null);
    }
    onOpenChange(isOpen);
  };

  const onSubmit = async (data: CreateProductFormData) => {
    if (!token) return;
    setServerError(null);
    setSuccessMessage(null);

    const result = await updateProduct(token, product.id, {
      ...data,
      imageUrl: data.imageUrl ?? '',
    });

    if (result.success) {
      setSuccessMessage(`"${data.name}" updated successfully.`);
      onSuccess();
      // Auto-close after brief success flash
      setTimeout(() => {
        handleClose(false);
      }, 1400);
    } else {
      setServerError(result.message);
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
          {/* Server error */}
          {serverError && (
            <div className="rounded-md border border-[var(--status-error)]/20 bg-[var(--status-error)]/10 p-3 text-sm text-[var(--status-error)]">
              {serverError}
            </div>
          )}

          {/* Success message */}
          {successMessage && (
            <div className="flex items-center gap-2 rounded-md border border-[var(--status-success)]/20 bg-[var(--status-success)]/10 p-3 text-sm text-[var(--status-success)]">
              <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
              {successMessage}
            </div>
          )}

          {/* Row: Name + Brand */}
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

          {/* Row: Category + Price */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Input
                label="Category *"
                placeholder="e.g. Electronics"
                error={errors.category?.message}
                {...register('category')}
              />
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

          {/* Image URL */}
          <div>
            <Input
              label="Image URL"
              type="url"
              placeholder="https://example.com/product.jpg"
              error={errors.imageUrl?.message}
              {...register('imageUrl')}
            />
          </div>

          {/* Description */}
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

          {/* In Stock Toggle */}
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
              disabled={isSubmitting}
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
