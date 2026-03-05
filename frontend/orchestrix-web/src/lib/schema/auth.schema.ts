import { z } from 'zod';

// ── Password Policy ──────────────────────────────────────────────────────────
// Aligns exactly with auth-service backend validation (Phase 1).
// Regex: min 8 chars, 1 uppercase, 1 lowercase, 1 digit, 1 special char.
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.')
  .regex(
    /[@#$%^&+=!]/,
    'Password must contain at least one special character (@#$%^&+=!).'
  );

// ── Login Schema ─────────────────────────────────────────────────────────────
export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required.')
    .email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export type LoginFormData = z.infer<typeof loginSchema>;

// ── Register Schema ──────────────────────────────────────────────────────────
export const registerSchema = z
  .object({
    email: z
      .string()
      .min(1, 'Email is required.')
      .email('Please enter a valid email address.'),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export type RegisterFormData = z.infer<typeof registerSchema>;

// ── API Response Schema ───────────────────────────────────────────────────────
export const authResponseSchema = z.object({
  token: z.string(),
  type: z.string(),
  userId: z.string(),
  role: z.string(),
});

export type AuthResponse = z.infer<typeof authResponseSchema>;

// ── API Error Schema ──────────────────────────────────────────────────────────
export const apiErrorSchema = z.object({
  timestamp: z.string(),
  status: z.number(),
  error: z.string(),
  message: z.string(),
  path: z.string(),
});

export type ApiError = z.infer<typeof apiErrorSchema>;
