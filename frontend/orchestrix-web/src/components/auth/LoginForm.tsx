'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useCartStore } from '@/features/cart/store/cartStore';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { loginSchema, type LoginFormData } from '@/lib/schema/auth.schema';
import { loginAction } from '@/lib/api/auth';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export function LoginForm() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const cartStore = useCartStore();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setServerError(null);
    const result = await loginAction(data);
    
    if (!result) {
      setServerError('An unexpected error occurred. Please try again.');
      return;
    }

    if (!result.success) {
      setServerError(result.message);
    } else if (result.success) {
      setAuth(result.token);
      
      const guestItems = cartStore.items;
      
      if (guestItems.length > 0) {
        await cartStore.mergeGuestCart(result.token, guestItems);
      }
      
      await cartStore.fetchCartFromBackend(result.token);

      const redirectMap: Record<string, string> = {
        ROLE_ADMIN: '/admin-dashboard/products',
        ROLE_BPO: '/bpo/dashboard',
        ROLE_CUSTOMER: '/',
      };
      const normalizedRole = result.role?.toUpperCase() ?? 'ROLE_CUSTOMER';
      router.push(redirectMap[normalizedRole] ?? '/');
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-4"
      aria-label="Login form"
    >
      {/* Server-side error banner */}
      {serverError && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <svg
            className="mt-0.5 h-4 w-4 shrink-0"
            fill="currentColor"
            viewBox="0 0 20 20"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
          <span>{serverError}</span>
        </div>
      )}

      {/* Email */}
      <Input
        label="Email address"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        required
        error={errors.email?.message}
        {...register('email')}
      />

      {/* Password with show/hide toggle */}
      <div className="space-y-1.5">
        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            error={errors.password?.message}
            className="pr-10"
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword((p) => !p)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-[calc(50%+10px)] -translate-y-1/2 text-text-muted hover:text-foreground transition-colors"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Forgot password */}
      <div className="flex justify-end">
        <Link
          href="/forgot-password"
          className="text-xs text-brand-primary dark:text-brand-accent hover:underline transition-colors"
        >
          Forgot password?
        </Link>
      </div>

      {/* Submit */}
      <Button
        type="submit"
        variant="default"
        size="lg"
        disabled={isSubmitting}
        className="w-full"
      >
        <LogIn className="h-4 w-4 mr-2" aria-hidden="true" />
        {isSubmitting ? "Signing in..." : "Sign in"}
      </Button>

      {/* Footer link */}
      <p className="text-center text-sm text-text-muted">
        Don&apos;t have an account?{' '}
        <Link
          href="/register"
          className="font-medium text-brand-primary dark:text-brand-accent hover:underline transition-colors"
        >
          Create one
        </Link>
      </p>
    </form>
  );
}
