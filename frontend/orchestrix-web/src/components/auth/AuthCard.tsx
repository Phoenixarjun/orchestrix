import { cn } from '@/lib/utils/cn';
import { Logo } from '@/components/shared/Logo';

interface AuthCardProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Shared wrapper card for all auth pages (Login, Register, etc.).
 * Server Component — purely presentational.
 */
export function AuthCard({ title, subtitle, children, className }: AuthCardProps) {
  return (
    <div
      className={cn(
        // Glass card
        'relative w-full max-w-md overflow-hidden',
        'rounded-2xl border border-border/50 dark:border-white/10',
        'bg-white/80 dark:bg-white/5 backdrop-blur-xl',
        // Layered shadow for depth, elegant shadow for light mode, deep shadow for dark mode
        'shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_32px_64px_rgba(0,0,0,0.5),0_16px_32px_rgba(0,0,0,0.3)]',
        'p-8 space-y-7',
        className
      )}
    >
      {/* Top-edge highlight line */}
      <div
        className="absolute inset-x-0 top-0 h-px hidden dark:block"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(108,92,231,0.6) 40%, rgba(30,42,120,0.6) 60%, transparent 100%)',
        }}
        aria-hidden="true"
      />

      {/* Inner glow at top */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-10 dark:opacity-30"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(108,92,231,0.4) 0%, transparent 70%)',
        }}
        aria-hidden="true"
      />

      {/* Logo */}
      <div className="relative flex justify-center">
        <div className="dark:hidden block">
          <Logo variant="white" width={148} height={38} href="/" />
        </div>
        <div className="hidden dark:block">
          <Logo variant="dark" width={148} height={38} href="/" />
        </div>
      </div>

      {/* Header */}
      <div className="relative space-y-2 text-center">
        <h1
          className="text-2xl font-bold tracking-tight text-foreground"
        >
          {title}
        </h1>
        <p className="text-sm text-text-muted">{subtitle}</p>
      </div>

      {/* Divider */}
      <div className="relative h-px bg-border dark:bg-white/8" aria-hidden="true" />

      {/* Form slot */}
      <div className="relative space-y-4">{children}</div>
    </div>
  );
}
