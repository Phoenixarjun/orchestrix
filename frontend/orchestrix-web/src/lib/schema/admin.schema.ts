// src/lib/schema/admin.schema.ts

import { z } from 'zod';

// ==========================================
// Admin — Create/Edit Product Schema
// ==========================================

export const createProductSchema = z.object({
  name: z
    .string()
    .min(2, 'Product name must be at least 2 characters.')
    .max(200, 'Product name is too long.'),

  description: z
    .string()
    .min(10, 'Description must be at least 10 characters.')
    .max(5000, 'Description is too long.'),

  brand: z
    .string()
    .min(1, 'Brand is required.')
    .max(100, 'Brand name is too long.'),

  category: z
    .string()
    .min(1, 'Category is required.')
    .max(100, 'Category name is too long.'),

  price: z
    .number({ invalid_type_error: 'Price must be a number.' })
    .positive('Price must be greater than 0.')
    .multipleOf(0.01, 'Price can have at most 2 decimal places.'),

  imageUrl: z
    .string()
    .url('Must be a valid URL (e.g. https://example.com/image.jpg)')
    .or(z.literal('')),

  inStock: z.boolean(),
});

export type CreateProductFormData = z.infer<typeof createProductSchema>;
