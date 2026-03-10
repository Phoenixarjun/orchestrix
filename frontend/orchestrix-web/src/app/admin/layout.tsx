'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { ShieldCheck, Loader2 } from 'lucide-react';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isHydrated, isAuthenticated, user } = useAuthHydration();

  useEffect(() => {
    // -------------------------------------------------------
    // THE BOUNCER — Only runs after client-side hydration.
    // If not authenticated OR not an ADMIN, kick to home page.
    // -------------------------------------------------------
    if (isHydrated && (!isAuthenticated || user?.role !== 'ROLE_ADMIN')) {
      router.replace('/');
    }
  }, [isHydrated, isAuthenticated, user, router]);

  // -------------------------------------------------------
  // LOADING GATE — Show a full-screen spinner while Zustand
  // is rehydrating from localStorage. This prevents any
  // flicker of the admin UI before the check runs.
  // -------------------------------------------------------
  if (!isHydrated || !isAuthenticated || user?.role !== 'ROLE_ADMIN') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        <div className="relative flex h-16 w-16 items-center justify-center">
          {/* Spinning outer ring */}
          <div className="absolute inset-0 rounded-full border-2 border-brand-accent/20" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-brand-accent" />
          {/* Shield icon */}
          <ShieldCheck className="h-7 w-7 text-brand-accent" />
        </div>
        <p className="text-sm text-muted-foreground animate-pulse">Verifying access...</p>
      </div>
    );
  }

  // -------------------------------------------------------
  // ADMIN SHELL — Rendered only for verified ROLE_ADMIN users
  // -------------------------------------------------------
  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Admin Top Bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-card/80 px-6 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-accent/10">
            <ShieldCheck className="h-4 w-4 text-brand-accent" />
          </div>
          <span className="text-sm font-semibold tracking-tight">
            Orchestrix <span className="text-brand-accent">Admin</span>
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <div className="h-1.5 w-1.5 rounded-full bg-[var(--status-success)]" />
          <span>{user.email}</span>
        </div>
      </header>

      {/* Page Content */}
      <main className="flex-1 px-6 py-8 max-w-7xl mx-auto w-full">
        {children}
      </main>
    </div>
  );
}
