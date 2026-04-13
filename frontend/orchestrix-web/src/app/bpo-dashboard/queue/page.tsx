'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Inbox, RefreshCw, Play } from 'lucide-react';
import { useBpoStore } from '@/features/bpo';
import { Button } from '@/components/ui/Button';
import { TicketQueueTable } from '@/features/bpo/components/TicketQueueTable';

export default function QueuePage() {
  const router = useRouter();
  const {
    queue,
    queueLoading,
    queueError,
    activeTicketLoading,
    fetchQueue,
    claimTicket,
  } = useBpoStore();

  const [isClaiming, setIsClaiming] = useState(false);

  useEffect(() => {
    fetchQueue();

    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchQueue, 30000);
    return () => clearInterval(interval);
  }, [fetchQueue]);

  const handleClaimTicket = async () => {
    setIsClaiming(true);
    const ticket = await claimTicket();
    setIsClaiming(false);

    if (ticket) {
      router.push(`/bpo-dashboard/tickets/${ticket.id}`);
    }
  };

  return (
    <div className="min-h-screen bg-background p-6 lg:p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-3">
              <Inbox className="h-7 w-7 text-brand-accent" />
              Ticket Queue
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              View and claim unassigned support tickets
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchQueue()}
              disabled={queueLoading}
              className="gap-2"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${queueLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="mb-8 grid gap-4 sm:grid-cols-1 max-w-md">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
              <Inbox className="h-5 w-5 text-blue-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{queue.length}</p>
              <p className="text-xs text-muted-foreground">New Tickets in Queue</p>
            </div>
          </div>
        </div>
      </div>

      {/* Claim Button */}
      <div className="mb-6 flex items-center gap-4">
        <Button
          size="lg"
          onClick={handleClaimTicket}
          disabled={isClaiming || activeTicketLoading || queue.length === 0}
          className="gap-2 bg-brand-accent hover:bg-brand-accent/90"
        >
          {isClaiming || activeTicketLoading ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              Claiming...
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Get Next Ticket
            </>
          )}
        </Button>
        {queue.length === 0 && !queueLoading && (
          <p className="text-sm text-muted-foreground">
            No tickets available in the queue
          </p>
        )}
      </div>

      {/* Queue Table */}
      <TicketQueueTable
        tickets={queue}
        isLoading={queueLoading}
        error={queueError}
        onRefresh={fetchQueue}
      />
    </div>
  );
}
