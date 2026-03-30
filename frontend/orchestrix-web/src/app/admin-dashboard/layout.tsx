'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { Sidebar } from '@/components/layout/Sidebar';
import { ShieldCheck, Loader2, Package, Wallet, Users, Shield, Menu, X, BrainCircuit } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isHydrated, isAuthenticated, user } = useAuthHydration();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    if (isHydrated && (!isAuthenticated || user?.role !== 'ROLE_ADMIN')) {
      router.replace('/');
    }
  }, [isHydrated, isAuthenticated, user, router]);

  const adminLinks = [
    { href: '/admin-dashboard/products', label: 'Products', icon: Package },
    { href: '/admin-dashboard/wallet-requests', label: 'Wallet Requests', icon: Wallet },
    { href: '/admin-dashboard/customers', label: 'Customer Management', icon: Users },
    { href: '/admin-dashboard/agents', label: 'BPO Management', icon: Shield },
    { href: '/admin-dashboard/ai-management', label: 'AI Management', icon: BrainCircuit },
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
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border bg-card/80 px-4 md:px-6 backdrop-blur-md">
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-8 w-8 text-muted-foreground hover:text-foreground" 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        >
          {isSidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </Button>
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

      <div className="flex flex-1 overflow-hidden relative">
        <div className={`transition-all duration-300 ease-in-out ${isSidebarOpen ? 'w-64 opacity-100 flex-shrink-0 relative' : 'w-0 opacity-0 overflow-hidden'}`}>
          <div className="w-64 h-full absolute top-0 left-0 bg-background border-r border-border">
            <Sidebar title="Admin Portal" links={adminLinks} />
          </div>
        </div>

        <main className="flex-1 px-4 md:px-6 py-8 max-w-7xl mx-auto w-full overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
