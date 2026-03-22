'use client';

import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { History, RefreshCw, Filter, Clock, CheckCircle2, AlertCircle, XCircle } from 'lucide-react';
import dynamic from 'next/dynamic';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useBpoStore } from '@/features/bpo';
import { Skeletons } from '@/features/bpo/components/Skeletons';
import { TicketStatus, TicketResponse } from '@/features/bpo/types/bpo.types';

type StatusFilter = 'ALL' | TicketStatus;

const HistoryGridWrapper = dynamic(
  () => import('@/features/bpo/components/HistoryGridWrapper'),
  { ssr: false, loading: () => <Skeletons.HistoryTable /> }
);

export default function HistoryPage() {
  const router = useRouter();
  const { history, historyLoading, historyError, fetchHistory, resumeTicket } = useBpoStore();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleResume = useCallback((ticket: TicketResponse) => {
    resumeTicket(ticket);
    router.push(`/bpo-dashboard/tickets/${ticket.id}`);
  }, [resumeTicket, router]);

  const filteredHistory = useMemo(() => {
    if (statusFilter === 'ALL') return history;
    return history.filter((ticket) => ticket.status === statusFilter);
  }, [history, statusFilter]);

  const statusCounts = useMemo(() => ({
    ALL: history.length,
    RESOLVED: history.filter((t) => t.status === TicketStatus.RESOLVED).length,
    ASSIGNED: history.filter((t) => t.status === TicketStatus.ASSIGNED).length,
    CLOSED: history.filter((t) => t.status === TicketStatus.CLOSED).length,
  }), [history]);

  if (historyLoading && history.length === 0) {
    return (
      <div className="min-h-screen bg-background p-6 lg:p-8">
        <div className="mb-8">
          <div className="h-8 w-48 skeleton rounded mb-2" />
          <div className="h-4 w-64 skeleton rounded" />
        </div>
        <Skeletons.HistoryTable />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6 lg:p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
              <History className="h-7 w-7 text-brand-accent" />
              Ticket History
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              View all tickets you have handled
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchHistory()}
            disabled={historyLoading}
            className="gap-2"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', historyLoading && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
              <Clock className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{statusCounts.ALL}</p>
              <p className="text-xs text-muted-foreground">Total Handled</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10">
              <CheckCircle2 className="h-5 w-5 text-green-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{statusCounts.RESOLVED}</p>
              <p className="text-xs text-muted-foreground">Resolved</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/10">
              <AlertCircle className="h-5 w-5 text-purple-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{statusCounts.ASSIGNED}</p>
              <p className="text-xs text-muted-foreground">In Progress</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="mb-4 flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Filter:</span>
        </div>
        <Select
          value={statusFilter}
          onValueChange={(value) => setStatusFilter(value as StatusFilter)}
        >
          <SelectTrigger className="w-40 h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Tickets ({statusCounts.ALL})</SelectItem>
            <SelectItem value={TicketStatus.RESOLVED}>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                Resolved ({statusCounts.RESOLVED})
              </span>
            </SelectItem>
            <SelectItem value={TicketStatus.ASSIGNED}>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-yellow-500" />
                In Progress ({statusCounts.ASSIGNED})
              </span>
            </SelectItem>
            <SelectItem value={TicketStatus.CLOSED}>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-gray-500" />
                Closed ({statusCounts.CLOSED})
              </span>
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Error State */}
      {historyError && (
        <div className="mb-6 rounded-lg border border-destructive/20 bg-destructive/5 p-4">
          <p className="text-sm text-destructive">{historyError}</p>
        </div>
      )}

      {/* Table */}
      {filteredHistory.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-12 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <XCircle className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">No tickets found</h3>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            {statusFilter === 'ALL'
              ? 'You have not handled any tickets yet.'
              : `No ${statusFilter.toLowerCase().replace('_', ' ')} tickets found.`}
          </p>
        </div>
      ) : (
        <HistoryGridWrapper
          rowData={filteredHistory}
          onResume={handleResume}
        />
      )}
    </div>
  );
}


