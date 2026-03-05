import * as React from 'react';
import { cn } from '@/lib/utils/cn';

// ── Types ─────────────────────────────────────────────────────────────────────
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  children: React.ReactNode;
}

// ── Variant Styles ────────────────────────────────────────────────────────────
const variantClasses: Record<ButtonVariant, string> = {
  primary: [
    'text-white font-semibold',
    'bg-gradient-to-r from-[#1E2A78] via-[#3d3a9e] to-[#6C5CE7]',
    'border border-accent/30',
    'shadow-[0_0_20px_rgba(108,92,231,0.35)]',
    'hover:shadow-[0_0_32px_rgba(108,92,231,0.55)] hover:opacity-95',
    'active:scale-[0.98]',
    'focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-transparent',
  ].join(' '),
  secondary:
    'bg-white/8 text-foreground border border-white/12 hover:bg-white/14 hover:border-white/20',
  ghost:
    'bg-transparent text-text-muted hover:bg-white/6 hover:text-foreground',
  destructive:
    'bg-destructive/90 text-white border border-destructive/50 hover:bg-destructive shadow-[0_0_16px_rgba(230,57,70,0.3)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-sm tracking-wide',
};

// ── Component ─────────────────────────────────────────────────────────────────
export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  className,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || isLoading}
      aria-disabled={disabled || isLoading}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 rounded-xl',
        'transition-all duration-200 ease-in-out',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none',
        'select-none outline-none',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {isLoading ? (
        <>
          <svg
            className="h-4 w-4 animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
          <span>Loading…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
