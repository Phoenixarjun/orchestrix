'use client';

import { useMemo } from 'react';
import { cn } from '@/lib/utils/cn';

// ── Strength Levels ───────────────────────────────────────────────────────────
type StrengthLevel = 'empty' | 'weak' | 'fair' | 'good' | 'strong';

interface StrengthConfig {
  label: string;
  bars: number;
  barColor: string;
  textColor: string;
}

const STRENGTH_CONFIG: Record<StrengthLevel, StrengthConfig> = {
  empty: { label: '', bars: 0, barColor: 'bg-border', textColor: 'text-text-muted' },
  weak: { label: 'Weak', bars: 1, barColor: 'bg-destructive', textColor: 'text-destructive' },
  fair: { label: 'Fair', bars: 2, barColor: 'bg-warning', textColor: 'text-warning' },
  good: { label: 'Good', bars: 3, barColor: 'bg-warning', textColor: 'text-warning' },
  strong: { label: 'Strong', bars: 4, barColor: 'bg-success', textColor: 'text-success' },
};

// ── Strength Calculator ───────────────────────────────────────────────────────
function getStrengthLevel(password: string): StrengthLevel {
  if (!password) return 'empty';

  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[@#$%^&+=!]/.test(password)) score++;

  if (score <= 1) return 'weak';
  if (score === 2) return 'fair';
  if (score === 3) return 'good';
  return 'strong';
}

// ── Component ─────────────────────────────────────────────────────────────────
interface PasswordStrengthMeterProps {
  password: string;
  className?: string;
}

export function PasswordStrengthMeter({
  password,
  className,
}: PasswordStrengthMeterProps) {
  const level = useMemo(() => getStrengthLevel(password), [password]);
  const config = STRENGTH_CONFIG[level];

  if (level === 'empty') return null;

  return (
    <div
      className={cn('space-y-2', className)}
      role="status"
      aria-label={`Password strength: ${config.label}`}
      aria-live="polite"
    >
      {/* 4 animated bars */}
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-all duration-300 ease-out',
              i < config.bars ? config.barColor : 'bg-border'
            )}
          />
        ))}
      </div>

      {/* Strength label + requirements hint */}
      <div className="flex items-center justify-between">
        <p className={cn('text-xs font-medium transition-colors', config.textColor)}>
          {config.label}
        </p>
        {level !== 'strong' && (
          <p className="text-xs text-text-muted">
            Add uppercase, numbers & special chars
          </p>
        )}
      </div>
    </div>
  );
}
