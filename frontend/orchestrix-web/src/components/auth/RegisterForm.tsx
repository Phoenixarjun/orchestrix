'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/features/auth/store/authStore';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { registerSchema, type RegisterFormData } from '@/lib/schema/auth.schema';
import { registerAction } from '@/lib/api/auth';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { PasswordStrengthMeter } from '@/components/auth/PasswordStrengthMeter';

export function RegisterForm() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    mode: 'onChange', // Validate on every keystroke for live feedback
  });

  // Watch password to feed into strength meter
  const watchedPassword = watch('password', '');

  const onSubmit = async (data: RegisterFormData) => {
    setServerError(null);
    const result = await registerAction(data);
    if (result && !result.success) {
      setServerError(result.message);
    } else if (result && result.success) {
      // Save token in Zustand for the Navbar UI to update
      setAuth(result.token);
      router.push('/');
    }
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-4"
      aria-label="Registration form"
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

      {/* Password */}
      <div className="space-y-2">
        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Create a strong password"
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

        {/* Live password strength indicator */}
        <PasswordStrengthMeter password={watchedPassword} />
      </div>

      {/* Confirm Password */}
      <div className="relative">
        <Input
          label="Confirm password"
          type={showConfirm ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Repeat your password"
          required
          error={errors.confirmPassword?.message}
          className="pr-10"
          {...register('confirmPassword')}
        />
        <button
          type="button"
          onClick={() => setShowConfirm((p) => !p)}
          aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
          className="absolute right-3 top-[calc(50%+10px)] -translate-y-1/2 text-text-muted hover:text-foreground transition-colors"
        >
          {showConfirm ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Terms notice */}
      <p className="text-xs text-text-muted">
        By creating an account, you agree to our{' '}
        <Link href="/terms" className="text-brand-primary dark:text-brand-accent hover:underline">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="text-brand-primary dark:text-brand-accent hover:underline">
          Privacy Policy
        </Link>
        .
      </p>

      {/* Submit */}
      <Button
        type="submit"
        variant="default"
        size="lg"
        disabled={isSubmitting}
        className="w-full"
      >
        <UserPlus className="h-4 w-4 mr-2" aria-hidden="true" />
        {isSubmitting ? "Creating account..." : "Create account"}
      </Button>

      {/* Footer link */}
      <p className="text-center text-sm text-text-muted">
        Already have an account?{' '}
        <Link
          href="/login"
          className="font-medium text-brand-primary dark:text-brand-accent hover:underline transition-colors"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
