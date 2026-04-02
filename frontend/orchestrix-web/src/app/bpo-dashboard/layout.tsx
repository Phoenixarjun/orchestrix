'use client';

import { useEffect } from 'react';
import { redirect } from 'next/navigation';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { Sidebar } from '@/components/layout/Sidebar';
import { Loader2 } from 'lucide-react';
import { BpoSocketProvider } from '@/features/bpo/context/BpoSocketProvider';

interface BPODashboardLayoutProps {
  children: React.ReactNode;
}

export default function BPODashboardLayout({ children }: BPODashboardLayoutProps) {
  const { isHydrated, user } = useAuthHydration();

  useEffect(() => {
    if (isHydrated) {
      if (!user) {
        redirect('/login');
      } else if (!['ROLE_BPO', 'BPO', 'ROLE_ADMIN', 'ADMIN'].includes(user.role)) {
        redirect('/unauthorized');
      }
    }
  }, [isHydrated, user]);

  if (!isHydrated || !user) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
          <p className="text-sm text-muted-foreground">Loading workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <BpoSocketProvider>
      <div className="flex h-screen bg-background">
        <div className="w-64 h-full border-r border-border bg-gradient-to-b from-brand-accent/5 to-brand-primary/5 dark:from-brand-accent/10 dark:to-brand-primary/10">
          <Sidebar title="BPO Workspace" />
        </div>
        <main className="flex-1 overflow-auto bg-background/95">
          {children}
        </main>
      </div>
    </BpoSocketProvider>
  );
}
