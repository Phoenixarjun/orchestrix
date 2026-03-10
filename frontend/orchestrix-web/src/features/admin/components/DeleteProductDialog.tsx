'use client';

import { useState } from 'react';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { deleteProduct, type ProductResponse } from '@/features/admin/api/adminProducts';
import { Button } from '@/components/ui/Button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { AlertOctagon, Trash2, Loader2, CheckCircle2 } from 'lucide-react';

interface DeleteProductDialogProps {
  product: ProductResponse;
  onSuccess: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteProductDialog({ product, onSuccess, open, onOpenChange }: DeleteProductDialogProps) {
  const { token } = useAuthHydration();
  const [isDeleting, setIsDeleting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!token) return;
    setIsDeleting(true);
    setServerError(null);
    setSuccessMessage(null);

    const result = await deleteProduct(token, product.id);

    if (result.success) {
      setSuccessMessage(`Product deleted successfully.`);
      onSuccess();
      setTimeout(() => {
        setIsDeleting(false);
        onOpenChange(false);
        setSuccessMessage(null);
      }, 1000);
    } else {
      setServerError(result.message);
      setIsDeleting(false);
    }
  };

  const handleClose = (isOpen: boolean) => {
    if (!isDeleting) {
      setServerError(null);
      setSuccessMessage(null);
      onOpenChange(isOpen);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--status-error)]/10">
              <AlertOctagon className="h-5 w-5 text-[var(--status-error)]" />
            </div>
            <div>
              <DialogTitle className="text-[var(--status-error)]">Delete Product</DialogTitle>
            </div>
          </div>
          <DialogDescription className="pt-3">
            Are you sure you want to delete <strong>{product.name}</strong>? This action cannot be undone and the product will be permanently removed from the catalog.
          </DialogDescription>
        </DialogHeader>

        <div className="py-2">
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
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleClose(false)}
            disabled={isDeleting || !!successMessage}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting || !!successMessage}
            className="bg-[var(--status-error)] text-white hover:bg-[var(--status-error)]/90"
          >
            {isDeleting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 className="mr-2 h-4 w-4" />
                Yes, Delete
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
