'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useBpoStore } from '@/features/bpo';
import { useToast } from '@/components/toast/ToastProvider';
import { Customer360 } from '@/features/bpo/components/Customer360';
import { ResolutionForm } from '@/features/bpo/components/ResolutionForm';
import { InteractionLogManager } from '@/features/bpo/components/InteractionLogManager';
import { LiveChatArea } from '@/features/bpo/components/LiveChatArea';
import { TicketDetailSkeleton } from '@/features/bpo/components/Skeletons';
import { ResolveTicketRequest, TicketStatus } from '@/features/bpo/types/bpo.types';

export default function TicketDetailPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const { 
    activeTicket, 
    activeTicketLoading, 
    resolveTicket, 
    setActiveTicket,
    currentCustomer,
    currentCustomerLoading,
    fetchCurrentCustomer,
    setCurrentCustomer,
  } = useBpoStore();

  const [isResolving, setIsResolving] = useState(false);
  const [ticketNotFound, setTicketNotFound] = useState(false);

  // Fetch customer details when active ticket loads
  useEffect(() => {
    if (activeTicket?.customerId) {
      fetchCurrentCustomer(activeTicket.customerId);
    }
    return () => {
      setCurrentCustomer(null);
    };
  }, [activeTicket?.customerId, fetchCurrentCustomer, setCurrentCustomer]);

  // If we don't have the ticket in state, we'd need to fetch it
  useEffect(() => {
    if (!activeTicket && !activeTicketLoading) {
      setTicketNotFound(true);
    }
  }, [activeTicket, activeTicketLoading]);

  const handleResolve = async (data: ResolveTicketRequest) => {
    if (!activeTicket) return false;

    setIsResolving(true);
    const success = await resolveTicket(activeTicket.id, data);

    if (success) {
      showToast(
        data.issueRefund
          ? 'Ticket resolved and refund initiated'
          : 'Ticket resolved successfully',
        'success'
      );
      await router.push('/bpo-dashboard/queue');
      setActiveTicket(null);
    } else {
      setIsResolving(false);
      showToast('Failed to resolve ticket. Please try again.', 'error');
    }

    return success;
  };

  // Loading state
  if (activeTicketLoading) {
    return (
      <div className="min-h-screen bg-background p-6 lg:p-8">
        <div className="mb-6">
          <Button variant="ghost" size="sm" asChild className="gap-2 mb-4">
            <Link href="/bpo-dashboard/queue">
              <ArrowLeft className="h-4 w-4" />
              Back to Queue
            </Link>
          </Button>
          <div className="h-8 w-48 skeleton rounded" />
        </div>
        <TicketDetailSkeleton />
      </div>
    );
  }

  // Not found state
  if (ticketNotFound || !activeTicket) {
    return (
      <div className="min-h-screen bg-background p-6 lg:p-8">
        <Button variant="ghost" size="sm" asChild className="gap-2 mb-4">
          <Link href="/bpo-dashboard/queue">
            <ArrowLeft className="h-4 w-4" />
            Back to Queue
          </Link>
        </Button>

        <div className="flex flex-col items-center justify-center rounded-lg border border-destructive/20 bg-destructive/5 p-12 text-center">
          <AlertCircle className="h-16 w-16 text-destructive/50 mb-4" />
          <h2 className="text-xl font-semibold text-foreground">Ticket Not Found</h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            This ticket doesn&apos;t exist or hasn&apos;t been claimed by you yet.
            Please claim a ticket from the queue first.
          </p>
          <Button className="mt-6" asChild>
            <Link href="/bpo-dashboard/queue">
              Go to Queue
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const hasOrder = !!activeTicket.orderId;

  return (
    <div className="min-h-screen bg-background p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <Button variant="ghost" size="sm" asChild className="gap-2 mb-4">
          <Link href="/bpo-dashboard/queue">
            <ArrowLeft className="h-4 w-4" />
            Back to Queue
          </Link>
        </Button>

        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-foreground">
                Ticket Details
              </h1>
              <span className="rounded-full bg-muted px-3 py-1 font-mono text-sm text-muted-foreground">
                {activeTicket.id.substring(0, 8).toUpperCase()}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {activeTicket.status === TicketStatus.ASSIGNED
                ? 'This ticket is assigned to you'
                : 'Review and resolve this ticket'}
            </p>
          </div>
        </div>
      </div>

      {/* Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Customer Info */}
        <div className="lg:col-span-1 space-y-6">
          <Customer360
            ticket={activeTicket}
            customerDetails={currentCustomer ? {
              email: currentCustomer.email || undefined,
              name: [currentCustomer.firstName, currentCustomer.lastName].filter(Boolean).join(' ') || 'Customer',
              phone: currentCustomer.phoneNumber || undefined,
            } : undefined}
            orderDetails={
              hasOrder
                ? {
                    total: 199.99,
                    items: 3,
                    orderDate: new Date().toLocaleDateString(),
                    status: 'Processing',
                  }
                : undefined
            }
            isLoading={currentCustomerLoading}
          />
          <InteractionLogManager 
            ticketId={activeTicket.id} 
            agentId={activeTicket.agentId || 'agent'} 
          />
        </div>

        {/* Right Column - Live Chat + Resolution Form */}
        <div className="lg:col-span-2 flex flex-col gap-6">

          {/* ✦ NEW: Real-Time Chat Area — injected above resolution form */}
          {/* This is the STOMP-powered live chat with SWR history hydration. */}
          {/* The fixed height (h-72 inside the component) prevents it from  */}
          {/* pushing the Resolve button off the screen.                     */}
          <div className="flex flex-col" style={{ minHeight: 0 }}>
            <LiveChatArea
              ticketId={activeTicket.id}
              agentId={activeTicket.agentId || 'agent'}
            />
          </div>

          {/* ─────────────────────────────────────────────────── */}
          {/* Existing Resolution workflow — UNTOUCHED            */}
          {/* Preserves the Saga-pattern refund/order update logic */}
          {/* ─────────────────────────────────────────────────── */}
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-foreground mb-6 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-accent/10 text-sm font-bold text-brand-accent">
                {activeTicket.status === TicketStatus.ASSIGNED ? '1' : '✓'}
              </span>
              Resolution
            </h2>

            <ResolutionForm
              ticketId={activeTicket.id}
              hasOrder={hasOrder}
              onSubmit={handleResolve}
              isSubmitting={isResolving}
            />
          </div>

          {/* Guidelines */}
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <h3 className="text-sm font-medium text-foreground mb-2">Resolution Guidelines</h3>
            <ul className="space-y-1 text-xs text-muted-foreground">
              <li>• Always document the steps taken to resolve the issue</li>
              <li>• Issue refunds only after verifying the customer&apos;s claim</li>
              <li>• If the issue requires escalation, do not resolve the ticket</li>
              <li>• All resolutions are logged for audit purposes</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
