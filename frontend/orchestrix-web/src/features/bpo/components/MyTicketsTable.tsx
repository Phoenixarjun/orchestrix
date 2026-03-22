'use client';

import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { Ticket, ExternalLink, Skeleton } from 'lucide-react';
import { TicketResponse } from '../types/bpo.types';
import { TicketBadge } from './TicketBadge';
import { MyTicketsTableSkeleton } from './Skeletons';
import { Button } from '@/components/ui/Button';

interface MyTicketsTableProps {
  tickets: TicketResponse[];
  isLoading: boolean;
  onRefresh: () => void;
  showCreateButton?: boolean;
}

export function MyTicketsTable({
  tickets,
  isLoading,
  onRefresh,
  showCreateButton = true,
}: MyTicketsTableProps) {
  if (isLoading) {
    return <MyTicketsTableSkeleton />;
  }

  if (tickets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-12 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <Ticket className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold text-foreground">No Tickets Yet</h3>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          You haven&apos;t submitted any support tickets yet. Need help? Contact us below.
        </p>
        {showCreateButton && (
          <Button variant="outline" className="mt-4" asChild>
            <Link href="#submit">Create Your First Ticket</Link>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Ticket List */}
      <div className="overflow-hidden rounded-lg border border-border">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Ticket ID
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Category
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Created
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {tickets.map((ticket) => (
                <tr key={ticket.id} className="hover:bg-muted/30 transition-colors">
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className="font-mono text-sm font-medium text-foreground">
                      {ticket.id.substring(0, 8).toUpperCase()}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <TicketBadge category={ticket.category} size="sm" />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <TicketBadge status={ticket.status} size="sm" />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className="text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(ticket.createdAt), { addSuffix: true })}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/help/tickets/${ticket.id}`}>
                        <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                        View
                      </Link>
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Refresh hint */}
      <p className="text-center text-xs text-muted-foreground">
        Status updates automatically. Last checked: {new Date().toLocaleTimeString()}
      </p>
    </div>
  );
}
