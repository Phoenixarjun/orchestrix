'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProductSchema, type CreateProductFormData } from '@/lib/schema/admin.schema';
import { createProduct } from '@/features/admin/api/adminProducts';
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
import { Plus, PackagePlus, CheckCircle2, Loader2 } from 'lucide-react';

// ==========================================
// FIELD ERROR HELPER
// ==========================================

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-destructive">{message}</p>;
}

// ==========================================
// CREATE PRODUCT DIALOG
// ==========================================

interface CreateProductDialogProps {
  onSuccess: () => void;
  products: { category: string }[];
}

export function CreateProductDialog({ onSuccess, products }: CreateProductDialogProps) {
  const { token } = useAuthHydration();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
      name: '',
      description: '',
      brand: '',
      category: '',
      price: undefined,
      imageUrl: '',
      inStock: true,
    },
  });

  const inStockValue = watch('inStock');

  // Close and reset state cleanly
  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      reset();
      setServerError(null);
      setSuccessMessage(null);
    }
    setOpen(isOpen);
  };

  const onSubmit = async (data: CreateProductFormData) => {
    if (!token) return;
    setServerError(null);
    setSuccessMessage(null);

    const result = await createProduct(token, {
      ...data,
      imageUrl: data.imageUrl ?? '',
    });

    if (result.success) {
      setSuccessMessage(`"${result.data.name}" has been created successfully.`);
      onSuccess();
      handleClose(false);
    } else {
      setServerError(result.message);
    }
  };

  return (
    <>
      {/* ---- Trigger Button ---- */}
      <Button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2"
      >
        <Plus className="h-4 w-4" />
        Add New Product
      </Button>

      {/* ---- Dialog ---- */}
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-accent/10">
                <PackagePlus className="h-5 w-5 text-brand-accent" />
              </div>
              <div>
                <DialogTitle>Add New Product</DialogTitle>
                <DialogDescription className="mt-0.5">
                  Fill in the product details below. All fields marked * are required.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-2 space-y-4">
            {/* Server error */}
            {serverError && (
              <div className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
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
                <label
                  htmlFor="category"
                  className="mb-1.5 block text-sm font-medium text-foreground"
                >
                  Category *
                </label>
                <select
                  id="category"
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
                htmlFor="description"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Description *
              </label>
              <Textarea
                id="description"
                placeholder="Describe the product in detail..."
                rows={3}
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
                    Creating...
                  </>
                ) : (
                  <>
                    <PackagePlus className="mr-2 h-4 w-4" />
                    Create Product
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
