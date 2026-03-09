'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { updateProfileSchema, type UpdateProfileFormData } from '@/lib/schema/profile.schema';
import { updateProfile, UserProfileResponse } from '@/features/profile/api/profile';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Save, CheckCircle2 } from 'lucide-react';

interface PersonalInfoFormProps {
  initialData: UserProfileResponse;
  onUpdateSuccess: () => void;
}

export function PersonalInfoForm({ initialData, onUpdateSuccess }: PersonalInfoFormProps) {
  const { token } = useAuthHydration();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<UpdateProfileFormData>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      firstName: initialData.firstName || '',
      lastName: initialData.lastName || '',
      phoneNumber: initialData.phoneNumber || '',
      profileImageUrl: initialData.profileImageUrl || '',
    },
  });

  const onSubmit = async (data: UpdateProfileFormData) => {
    if (!token) return;
    setSuccessMessage(null);

    const result = await updateProfile(token, {
      firstName: data.firstName,
      lastName: data.lastName,
      phoneNumber: data.phoneNumber || null,
      profileImageUrl: data.profileImageUrl || null,
    });

    if (result.success) {
      setSuccessMessage('Your personal information has been saved successfully.');
      onUpdateSuccess();
      setTimeout(() => setSuccessMessage(null), 3000);
    } else {
      setServerError(result.message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <div className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm">
        <h3 className="text-lg font-medium">Personal Information</h3>
        <p className="text-sm text-muted-foreground mt-1 mb-4">
          Update your personal details here. This information will be displayed on your profile.
        </p>
        
        {serverError && (
          <div className="p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md">
            {serverError}
          </div>
        )}
        
        {successMessage && (
          <div className="p-3 text-sm text-status-success bg-status-success/10 border border-status-success/20 rounded-md flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {successMessage}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="First Name"
            placeholder="e.g. John"
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <Input
            label="Last Name"
            placeholder="e.g. Doe"
            error={errors.lastName?.message}
            {...register('lastName')}
          />
          <Input
            label="Phone Number"
            type="tel"
            placeholder="e.g. +1 555 0100"
            error={errors.phoneNumber?.message}
            {...register('phoneNumber')}
          />
          <Input
            label="Profile Image URL"
            type="url"
            placeholder="https://example.com/avatar.jpg"
            error={errors.profileImageUrl?.message}
            {...register('profileImageUrl')}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isSubmitting || !isDirty} className="min-w-[120px]">
          <Save className="mr-2 h-4 w-4" />
          {isSubmitting ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </form>
  );
}
