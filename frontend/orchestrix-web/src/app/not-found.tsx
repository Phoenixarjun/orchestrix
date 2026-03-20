import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { FileQuestion, Home, ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '404 - Page Not Found | Orchestrix',
  description: 'The page you are looking for does not exist.',
};

/**
 * Custom 404 Page (Server Component)
 * App Router automatically renders this when a requested route doesn't exist
 * or when `notFound()` is explicitly called.
 */
export default function NotFound() {
  return (
    <main className="relative flex min-h-[calc(100vh-4.5rem)] flex-col items-center justify-center overflow-hidden px-4 py-12">
      {/* Dynamic Background */}
      <div
        className="absolute inset-0 bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200 dark:from-[#0a0e1a] dark:via-[#0f1729] dark:to-[#111827]"
        aria-hidden="true"
      />

      {/* Primary ambient glow — brand accent, top-left */}
      <div
        className="pointer-events-none absolute -top-32 -left-32 h-[600px] w-[600px] rounded-full opacity-10 dark:opacity-20 blur-[60px] bg-[radial-gradient(circle,#6C5CE7_0%,transparent_65%)]"
        aria-hidden="true"
      />

      {/* Secondary ambient glow — brand primary, bottom-right */}
      <div
        className="pointer-events-none absolute -bottom-48 -right-32 h-[500px] w-[500px] rounded-full opacity-10 dark:opacity-15 blur-[80px] bg-[radial-gradient(circle,#1E2A78_0%,transparent_65%)]"
        aria-hidden="true"
      />

      {/* Subtle grid overlay for texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03] dark:opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
        aria-hidden="true"
      />

      {/* Content Container */}
      <div className="relative z-10 w-full max-w-lg text-center space-y-8">
        
        {/* 404 Graphic Area */}
        <div className="flex flex-col items-center justify-center space-y-6">
          <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl border border-border/50 dark:border-white/10 bg-white/80 dark:bg-white/5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_16px_32px_rgba(0,0,0,0.3)] backdrop-blur-xl">
             <FileQuestion className="h-10 w-10 text-brand-primary dark:text-brand-accent animate-pulse" />
          </div>
          
          <div className="space-y-2">
            <h1 className="text-7xl font-bold tracking-tighter text-foreground"
                style={{ textShadow: '0 0 40px rgba(108,92,231,0.2)' }}
            >
              404
            </h1>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground/80">
              Page Not Found
            </h2>
          </div>
          
          <p className="text-muted-foreground max-w-sm mx-auto">
            We searched high and low, but we couldn't find the page you're looking for. It might have been moved or doesn't exist.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <Button asChild variant="default" size="lg" className="w-full sm:w-auto min-w-[160px]">
            <Link href="/">
              <Home className="mr-2 h-4 w-4" />
              Back to Home
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="w-full sm:w-auto min-w-[160px] bg-white/80 dark:bg-white/5 backdrop-blur-sm">
            <Link href="javascript:history.back()">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Go Back
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
