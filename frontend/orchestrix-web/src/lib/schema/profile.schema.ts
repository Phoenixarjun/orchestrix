import { z } from 'zod';

// ==========================================
// User Profile Schemas
// ==========================================

export const updateProfileSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(50, 'First name is too long'),
  lastName: z.string().min(1, 'Last name is required').max(50, 'Last name is too long'),
  phoneNumber: z.string().max(20, 'Phone number is too long').optional().or(z.literal('')),
  profileImageUrl: z.string().url('Must be a valid URL').optional().or(z.literal('')),
});

export type UpdateProfileFormData = z.infer<typeof updateProfileSchema>;

// ==========================================
// Address Schemas
// ==========================================

export const addressSchema = z.object({
  street: z.string().min(1, 'Street is required').max(255, 'Street is too long'),
  city: z.string().min(1, 'City is required').max(100, 'City is too long'),
  state: z.string().min(1, 'State is required').max(100, 'State is too long'),
  zipCode: z.string().min(1, 'ZIP code is required').max(20, 'ZIP code is too long'),
  country: z.string().min(1, 'Country is required').max(100, 'Country is too long'),
  isDefault: z.boolean(),
});

export type AddressFormData = z.infer<typeof addressSchema>;
