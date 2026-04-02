'use client';

import React, { useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import useSWR from 'swr';
import { 
  ChevronLeft, 
  Clock, 
  Hash, 
  Tag, 
  Info,
  Calendar,
  AlertCircle,
  ArrowLeft,
  Package,
  CheckCircle2
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { getTicketById } from '@/features/bpo/api/bpo.api';
import { LiveChatArea } from '@/features/bpo/components/LiveChatArea';
import { TicketBadge } from '@/features/bpo/components/TicketBadge';
import { Button } from '@/components/ui/Button';
import { useAuthHydration } from '@/features/auth/store/authStore';
import { Skeleton } from '@/components/ui/skeleton';
import { BpoSocketProvider } from '@/features/bpo/context/BpoSocketProvider';

export default function CustomerTicketDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { isHydrated, isAuthenticated, user } = useAuthHydration();

  const ticketId = Array.isArray(id) ? id[0] : id;

  const { data: response, error, isLoading, mutate } = useSWR(
    ticketId ? `ticket-${ticketId}` : null,
    () => getTicketById(ticketId!)
  );

  const ticket = response?.success ? response.data : null;

  // Security & Auth Redirection
  React.useEffect(() => {
    if (isHydrated && !isAuthenticated) {
      router.push('/login');
    }
  }, [isHydrated, isAuthenticated, router]);

  // Handle errors or unauthorized access (backend should enforce customerId === user.id)
  if (error || (response && !response.success)) {
    return (
      <div className="container mx-auto px-4 py-20 flex flex-col items-center justify-center text-center">
        <div className="bg-destructive/10 p-4 rounded-full mb-6">
          <AlertCircle className="h-10 w-10 text-destructive" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Ticket Not Found</h1>
        <p className="text-muted-foreground mt-2 max-w-md">
          The ticket you are looking for does not exist, or you do not have permission to view it.
        </p>
        <Button 
          variant="outline" 
          className="mt-8"
          onClick={() => router.push('/help')}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Help Center
        </Button>
      </div>
    );
  }

  if (isLoading || !isHydrated) {
    return (
      <div className="container mx-auto px-4 py-8 md:py-12 max-w-7xl">
        <Skeleton className="h-10 w-48 mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 space-y-6">
            <Skeleton className="h-64 w-full rounded-3xl" />
          </div>
          <div className="lg:col-span-2">
            <Skeleton className="h-[600px] w-full rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <BpoSocketProvider>
      <div className="min-h-[calc(100vh-4.5rem)] bg-background pb-12">
        <div className="container mx-auto px-4 py-8 md:py-12 max-w-7xl animate-in fade-in duration-500">
        
        {/* Navigation / Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="sm" 
              className="rounded-full h-10 w-10 p-0"
              onClick={() => router.push('/help')}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <div>
              <div className="flex items-center gap-3">
                 <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground">
                   Ticket Detail
                 </h1>
                 <span className="font-mono text-sm text-muted-foreground bg-muted px-2 py-0.5 rounded border border-border">
                   #{ticket?.id?.substring(0, 8).toUpperCase()}
                 </span>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                View status and chat with support agents.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          
          {/* LEFT COLUMN: Specifications */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-card rounded-3xl border border-border/50 p-6 shadow-sm relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-primary/5 rounded-bl-[100px] pointer-events-none transition-transform duration-500 group-hover:scale-110" />
              
              <h2 className="text-lg font-bold mb-6 flex items-center gap-2">
                <Info className="h-5 w-5 text-brand-primary" />
                Ticket Specifications
              </h2>

              <div className="space-y-5">
                {/* Status */}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-muted/30 border border-border/40">
                  <span className="text-sm text-muted-foreground flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    Status
                  </span>
                  <TicketBadge status={ticket?.status} size="md" />
                </div>

                {/* Category */}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-muted/30 border border-border/40">
                  <span className="text-sm text-muted-foreground flex items-center gap-2">
                    <Tag className="h-4 w-4" />
                    Category
                  </span>
                  <TicketBadge category={ticket?.category} size="md" />
                </div>

                {/* Tracking Info */}
                <div className="space-y-4 pt-2">
                   <div className="flex items-center gap-3">
                     <div className="h-8 w-8 rounded-lg bg-orange-500/10 flex items-center justify-center text-orange-500 border border-orange-500/20">
                        <Package className="h-4 w-4" />
                     </div>
                     <div className="flex-1 overflow-hidden">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Linked Order</p>
                        <p className="text-sm font-semibold truncate">
                          {ticket?.orderId ? `#${ticket.orderId.substring(0, 12).toUpperCase()}` : 'N/A'}
                        </p>
                     </div>
                   </div>

                   <div className="flex items-center gap-3">
                     <div className="h-8 w-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500 border border-blue-500/20">
                        <Calendar className="h-4 w-4" />
                     </div>
                     <div className="flex-1 overflow-hidden">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Submitted At</p>
                        <p className="text-sm font-semibold truncate">
                          {ticket?.createdAt ? new Date(ticket.createdAt).toLocaleDateString() : 'N/A'}
                        </p>
                     </div>
                   </div>

                   <div className="flex items-center gap-3">
                     <div className="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-500 border border-emerald-500/20">
                        <Clock className="h-4 w-4" />
                     </div>
                     <div className="flex-1 overflow-hidden">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Last Updated</p>
                        <p className="text-sm font-semibold truncate">
                          {ticket?.updatedAt || ticket?.createdAt 
                            ? formatDistanceToNow(new Date(ticket?.updatedAt || ticket?.createdAt || Date.now()), { addSuffix: true }) 
                            : 'N/A'}
                        </p>
                     </div>
                   </div>
                </div>
              </div>

              {/* Action for customer if resolved/closed */}
              {ticket?.status === 'RESOLVED' && (
                <div className="mt-8 p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 text-center">
                  <p className="text-xs text-emerald-600 font-medium mb-3">
                    Has your issue been resolved correctly?
                  </p>
                  <Button variant="outline" size="sm" className="w-full h-9 rounded-xl border-emerald-500/20 hover:bg-emerald-500/10 text-emerald-600 text-xs font-bold">
                    Confirm Resolution
                  </Button>
                </div>
              )}
            </div>

            {/* Help Tip */}
            <div className="bg-brand-primary/5 rounded-3xl border border-brand-primary/10 p-6 text-sm text-brand-primary/80 leading-relaxed italic">
              "Need to attach files? Our support team may request screenshots directly in the chat below."
            </div>
          </div>

          {/* RIGHT COLUMN: Chat Area */}
          <div className="lg:col-span-2">
             <div className="bg-card rounded-3xl border border-border/50 shadow-xl overflow-hidden min-h-[600px] flex flex-col">
                <div className="p-5 border-b border-border/50 bg-muted/20 flex items-center justify-between">
                   <div className="flex items-center gap-3">
                      <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      <h3 className="font-bold text-foreground">Live Conversation</h3>
                   </div>
                   <span className="text-[10px] px-2 py-0.5 rounded bg-foreground text-background font-bold tracking-widest uppercase">
                     {ticket?.status === 'ASSIGNED' || ticket?.status === 'IN_PROGRESS' ? 'Agent Online' : 'Active'}
                   </span>
                </div>
                <div className="flex-1 bg-gradient-to-b from-transparent to-muted/10">
                   <LiveChatArea ticketId={ticketId!} />
                </div>
             </div>
          </div>

        </div>
      </div>
      </div>
    </BpoSocketProvider>
  );
}
