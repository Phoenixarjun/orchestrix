import * as React from 'react';
import { cn } from '@/lib/utils/cn';

// ── Types ─────────────────────────────────────────────────────────────────────
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
}

// ── Component ─────────────────────────────────────────────────────────────────
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className, id, ...props }, ref) => {
    const inputId = id ?? `input-${label.toLowerCase().replace(/\s+/g, '-')}`;
    const errorId = `${inputId}-error`;

    return (
      <div className="flex flex-col gap-1.5">
        {/* Label */}
        <label
          htmlFor={inputId}
          className="text-xs font-semibold uppercase tracking-wider text-text-muted"
        >
          {label}
          {props.required && (
            <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>
          )}
        </label>

        {/* Input */}
        <input
          id={inputId}
          ref={ref}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : helperText ? `${inputId}-helper` : undefined}
          className={cn(
            'w-full rounded-xl border px-4 py-2.5 text-sm outline-none',
            'bg-white/5 text-foreground placeholder:text-text-disabled',
            'border-white/10',
            'transition-all duration-200 ease-in-out',
            // Focus — accent glow
            'focus:border-accent/60 focus:bg-white/8 focus:ring-2 focus:ring-accent/15',
            // Error state
            error ? 'border-destructive/50 focus:border-destructive/60 focus:ring-destructive/15' : '',
            'disabled:cursor-not-allowed disabled:opacity-40',
            className
          )}
          {...props}
        />

        {/* Helper text */}
        {helperText && !error && (
          <p id={`${inputId}-helper`} className="text-xs text-text-muted">
            {helperText}
          </p>
        )}

        {/* Inline error */}
        {error && (
          <p
            id={errorId}
            role="alert"
            className="flex items-center gap-1.5 text-xs text-destructive"
          >
            <svg className="h-3 w-3 shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            {error}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
