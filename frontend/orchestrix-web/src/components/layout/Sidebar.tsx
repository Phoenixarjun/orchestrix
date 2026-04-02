'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { 
  LucideIcon, 
  Package, 
  Wallet, 
  LayoutDashboard, 
  Inbox, 
  Users, 
  Shield, 
  History, 
  Headset, 
  BrainCircuit 
} from 'lucide-react';
import { useAuthHydration } from '@/features/auth/store/authStore';

export interface SidebarLink {
  label: string;
  href: string;
  icon?: LucideIcon;
  exact?: boolean;
}

interface SidebarProps {
  title: string;
  links?: SidebarLink[];
  className?: string;
  variant?: 'default' | 'minimal';
}

// Role-based navigation configuration
const roleNavigation: Record<string, SidebarLink[]> = {
  ROLE_ADMIN: [
    { href: '/admin-dashboard/products', label: 'Products', icon: Package, exact: false },
    { href: '/admin-dashboard/wallet-requests', label: 'Wallet Requests', icon: Wallet, exact: false },
    { href: '/admin-dashboard/customers', label: 'Customer Management', icon: Users, exact: false },
    { href: '/admin-dashboard/agents', label: 'BPO Management', icon: Shield, exact: false },
    { href: '/admin-dashboard/ai-management', label: 'AI Management', icon: BrainCircuit, exact: false },
  ],
  ROLE_BPO: [
    { href: '/bpo-dashboard', label: 'Dashboard', icon: LayoutDashboard, exact: true },
    { href: '/bpo-dashboard/queue', label: 'Ticket Queue', icon: Inbox, exact: true },
    { href: '/bpo-dashboard/history', label: 'Ticket History', icon: History, exact: true },
  ],
  BPO: [
    { href: '/bpo-dashboard', label: 'Dashboard', icon: LayoutDashboard, exact: true },
    { href: '/bpo-dashboard/queue', label: 'Ticket Queue', icon: Inbox, exact: true },
    { href: '/bpo-dashboard/history', label: 'Ticket History', icon: History, exact: true },
  ],
};

export function Sidebar({ title, links, className, variant = 'default' }: SidebarProps) {
  const pathname = usePathname();
  const { user } = useAuthHydration();

  // Determine which links to show based on user role
  const activeLinks = links || roleNavigation[user?.role || ''] || [];

  // Don't render sidebar for customers (ROLE_CUSTOMER) in minimal mode
  if (variant === 'minimal' && (!user || user.role === 'ROLE_CUSTOMER')) {
    return null;
  }

  // Don't render if there are no links
  if (activeLinks.length === 0) {
    return null;
  }

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r border-border bg-card/50 p-4 transition-colors',
        variant === 'minimal' ? 'w-16' : 'w-64',
        className
      )}
    >
      {/* Title */}
      {variant !== 'minimal' && (
        <div className="mb-6 px-3">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            {title}
          </h2>
        </div>
      )}

      {/* Navigation */}
      <nav className={cn('space-y-1', variant === 'minimal' ? 'flex flex-col items-center' : '')}>
        {activeLinks.map((link) => {
          const isActive = link.exact
            ? pathname === link.href
            : pathname === link.href || pathname.startsWith(link.href + '/');
          const Icon = link.icon;

          return (
            <Link
              key={link.href}
              href={link.href}
              title={variant === 'minimal' ? link.label : undefined}
              className={cn(
                'flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                variant === 'minimal'
                  ? 'h-10 w-10 justify-center'
                  : 'gap-3',
                isActive
                  ? 'bg-brand-accent/10 text-brand-accent'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {Icon && (
                <Icon
                  className={cn(
                    'h-4 w-4 flex-shrink-0',
                    variant === 'minimal' ? '' : ''
                  )}
                />
              )}
              {variant !== 'minimal' && link.label}
            </Link>
          );
        })}
      </nav>

      {/* Role Badge Footer */}
      {user && (
        <div className={cn(
          "mt-auto border-t border-border pt-4 px-2",
          variant === 'minimal' ? 'flex justify-center' : ''
        )}>
          {variant !== 'minimal' ? (
            <div className="flex items-center gap-3 rounded-xl border border-border/50 bg-background/30 p-3 shadow-sm backdrop-blur-sm">
              <div className={cn(
                "flex h-8 w-8 items-center justify-center rounded-lg shadow-inner",
                user.role === 'ROLE_ADMIN' 
                  ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20' 
                  : 'bg-brand-primary/10 text-brand-primary border border-brand-primary/20'
              )}>
                {user.role === 'ROLE_ADMIN' ? (
                  <Shield className="h-4 w-4" />
                ) : (
                  <Headset className="h-4 w-4" />
                )}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  {user.role === 'ROLE_ADMIN' ? 'Secure' : 'BPO Agent'}
                </p>
                <p className="text-xs font-bold text-foreground truncate">
                  {user.role === 'ROLE_ADMIN' ? 'Admin Dashboard' : 'Support Command'}
                </p>
              </div>
            </div>
          ) : (
            <div className={cn(
              "flex h-9 w-9 items-center justify-center rounded-lg border border-border/40 bg-background/30 shadow-sm",
              user.role === 'ROLE_ADMIN' ? 'text-blue-500' : 'text-brand-primary'
            )} title={user.role === 'ROLE_ADMIN' ? 'Admin Dashboard' : 'BPO Agent'}>
              {user.role === 'ROLE_ADMIN' ? <Shield className="h-4 w-4" /> : <Headset className="h-4 w-4" />}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
