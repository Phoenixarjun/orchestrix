'use client';

import { ComponentType } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

export interface SidebarLink {
  label: string;
  href: string;
  icon?: LucideIcon;
}

interface SidebarProps {
  title: string;
  links: SidebarLink[];
  className?: string;
}

export function Sidebar({ title, links, className }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className={cn('w-64 border-r border-border bg-card/50 p-4', className)}>
      <div className="mb-6 px-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          {title}
        </h2>
      </div>
      <nav className="space-y-1">
        {links.map((link) => {
          const isActive = pathname === link.href || pathname.startsWith(link.href + '/');
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-brand-accent/10 text-brand-accent'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {Icon && <Icon className="h-4 w-4 flex-shrink-0" />}
              {link.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
