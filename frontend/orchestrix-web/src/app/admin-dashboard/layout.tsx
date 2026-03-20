'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { Sidebar } from '@/components/layout/Sidebar';
import { ShieldCheck, Loader2, Package, Wallet } from 'lucide-react';

export default function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isHydrated, isAuthenticated, user } = useAuthHydration();

  useEffect(() => {
    if (isHydrated && (!isAuthenticated || user?.role !== 'ROLE_ADMIN')) {
      router.replace('/');
    }
  }, [isHydrated, isAuthenticated, user, router]);

  const adminLinks = [
    { href: '/admin-dashboard/products', label: 'Products', icon: Package },
    { href: '/admin-dashboard/wallet-requests', label: 'Wallet Requests', icon: Wallet },
  ];

  if (!isHydrated || !isAuthenticated || user?.role !== 'ROLE_ADMIN') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-brand-accent/20" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-brand-accent" />
          <ShieldCheck className="h-7 w-7 text-brand-accent" />
        </div>
        <p className="text-sm text-muted-foreground animate-pulse">Verifying access...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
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

      <div className="flex flex-1">
        <Sidebar title="Admin Portal" links={adminLinks} />

        <main className="flex-1 px-6 py-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
