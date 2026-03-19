'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { addressSchema, type AddressFormData } from '@/lib/schema/profile.schema';
import { addAddress, deleteAddress, updateAddress, AddressResponse } from '@/features/profile/api/profile';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { MapPin, Plus, Trash2, Edit2, CheckCircle2 } from 'lucide-react';

interface AddressDashboardProps {
  addresses: AddressResponse[];
  onUpdateSuccess: () => void;
}

export function AddressDashboard({ addresses, onUpdateSuccess }: AddressDashboardProps) {
  const { token } = useAuthHydration();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddressFormData>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      isDefault: false,
    },
  });

  const isDefaultWatched = watch('isDefault');

  const onAddAddress = async (data: AddressFormData) => {
    if (!token) return;
    setServerError(null);
    setSuccessMessage(null);

    const result = await addAddress(token, data);

    if (result.success) {
      setSuccessMessage('New address has been saved successfully.');
      setIsDialogOpen(false);
      reset();
      onUpdateSuccess();
      setTimeout(() => setSuccessMessage(null), 3000);
    } else {
      setServerError(result.message);
    }
  };

  const onEditAddress = async (data: AddressFormData) => {
    if (!token || !editingAddressId) return;
    setServerError(null);
    setSuccessMessage(null);

    const result = await updateAddress(token, editingAddressId, data);

    if (result.success) {
      setSuccessMessage('Address has been updated successfully.');
      setIsDialogOpen(false);
      setEditingAddressId(null);
      reset();
      onUpdateSuccess();
      setTimeout(() => setSuccessMessage(null), 3000);
    } else {
      setServerError(result.message);
    }
  };

  const onDeleteAddress = async (id: string) => {
    if (!token) return;
    setIsDeleting(id);
    setSuccessMessage(null);
    const result = await deleteAddress(token, id);
    setIsDeleting(null);

    if (result.success) {
      setSuccessMessage('The address was successfully removed.');
      onUpdateSuccess();
      setTimeout(() => setSuccessMessage(null), 3000);
    } else {
      setServerError(result.message);
    }
  };

  const openEditDialog = (address: AddressResponse) => {
    setEditingAddressId(address.id);
    setValue('street', address.street);
    setValue('city', address.city);
    setValue('state', address.state);
    setValue('zipCode', address.zipCode);
    setValue('country', address.country);
    setValue('isDefault', address.isDefault);
    setIsDialogOpen(true);
  };

  const closeDialog = () => {
    setIsDialogOpen(false);
    setEditingAddressId(null);
    reset();
    setServerError(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h3 className="text-lg font-medium">Saved Addresses</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your shipping and billing addresses.
          </p>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setEditingAddressId(null);
            reset();
            setServerError(null);
          }
        }}>
          <DialogTrigger asChild>
            <Button className="shrink-0 bg-brand-primary hover:bg-brand-primary/90 text-primary-foreground">
              <Plus className="h-4 w-4 mr-2" />
              Add New Address
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>{editingAddressId ? 'Edit address' : 'Add a new address'}</DialogTitle>
              <DialogDescription>
                {editingAddressId ? 'Update your shipping details below.' : 'Enter your shipping details below.'}
              </DialogDescription>
            </DialogHeader>

            <form 
              onSubmit={handleSubmit(editingAddressId ? onEditAddress : onAddAddress)} 
              className="space-y-4 pt-4"
            >
              {serverError && (
                <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md">
                  {serverError}
                </div>
              )}

              <Input
                label="Street Address"
                placeholder="123 Main St"
                error={errors.street?.message}
                {...register('street')}
              />

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="City"
                  placeholder="New York"
                  error={errors.city?.message}
                  {...register('city')}
                />
                <Input
                  label="State/Province"
                  placeholder="NY"
                  error={errors.state?.message}
                  {...register('state')}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="ZIP / Postal Code"
                  placeholder="10001"
                  error={errors.zipCode?.message}
                  {...register('zipCode')}
                />
                <Input
                  label="Country"
                  placeholder="United States"
                  error={errors.country?.message}
                  {...register('country')}
                />
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <Checkbox
                  id="isDefault"
                  checked={isDefaultWatched}
                  onCheckedChange={(checked) => setValue('isDefault', checked === true)}
                />
                <label
                  htmlFor="isDefault"
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Set as default address
                </label>
              </div>

              <div className="flex justify-end pt-4">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (editingAddressId ? 'Updating...' : 'Saving...') : (editingAddressId ? 'Update Address' : 'Save Address')}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {successMessage && (
        <div className="p-4 mb-4 text-sm text-status-success bg-status-success/10 border border-status-success/20 rounded-xl flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5" />
          {successMessage}
        </div>
      )}

      {addresses.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 text-center border border-dashed rounded-xl border-border bg-card/50">
          <MapPin className="h-10 w-10 text-muted-foreground/50 mb-4" />
          <h4 className="text-base font-medium text-foreground">No addresses saved</h4>
          <p className="text-sm text-muted-foreground mt-1">
            Add an address so you can check out faster.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {addresses.map((address) => (
            <div
              key={address.id}
              className="relative flex flex-col justify-between p-5 rounded-xl border border-border bg-card hover:border-brand-primary/30 transition-colors shadow-sm"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-foreground font-medium">
                    <MapPin className="h-4 w-4 text-brand-accent" />
                    <span>Location</span>
                  </div>
                  {address.isDefault && (
                    <Badge variant="secondary" className="bg-brand-primary/10 text-brand-primary border-0 font-medium tracking-wide">
                      Default
                    </Badge>
                  )}
                </div>
                
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {address.street}<br />
                  {address.city}, {address.state} {address.zipCode}<br />
                  {address.country}
                </p>
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-brand-primary hover:text-brand-primary hover:bg-brand-primary/10 h-8 px-2"
                  onClick={() => openEditDialog(address)}
                >
                  <Edit2 className="h-3.5 w-3.5 mr-1.5" />
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-status-error hover:text-status-error hover:bg-status-error/10 h-8 px-2"
                  onClick={() => onDeleteAddress(address.id)}
                  disabled={isDeleting === address.id}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                  {isDeleting === address.id ? 'Deleting...' : 'Delete'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
