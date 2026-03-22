'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { 
  LayoutDashboard, 
  Inbox, 
  History, 
  CheckCircle2, 
  Clock, 
  TicketCheck, 
  TrendingUp,
  ArrowRight,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { useBpoStore } from '@/features/bpo';
import { TicketStatus } from '@/features/bpo/types/bpo.types';

export default function BPODashboardPage() {
  const { history, historyLoading, fetchHistory, queue, fetchQueue } = useBpoStore();

  useEffect(() => {
    fetchHistory();
    fetchQueue();
  }, [fetchHistory, fetchQueue]);

  const stats = {
    totalHandled: history.length,
    resolved: history.filter((t) => t.status === TicketStatus.RESOLVED).length,
    inProgress: history.filter((t) => t.status === TicketStatus.ASSIGNED).length,
    inQueue: queue.length,
  };

  const resolutionRate = stats.totalHandled > 0
    ? Math.round((stats.resolved / stats.totalHandled) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20 p-6 lg:p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-accent/10">
            <LayoutDashboard className="h-5 w-5 text-brand-accent" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Agent Dashboard</h1>
            <p className="text-sm text-muted-foreground">Welcome back! Here&apos;s your performance overview.</p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Handled */}
        <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all hover:border-brand-accent/50 hover:shadow-lg hover:shadow-brand-accent/5">
          <div className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 transition-transform group-hover:scale-110">
            <TicketCheck className="h-6 w-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="pr-16">
            <p className="text-sm font-medium text-muted-foreground">Total Handled</p>
            <p className="mt-1 text-3xl font-bold text-foreground">
              {historyLoading ? (
                <span className="h-8 w-16 animate-pulse rounded bg-muted" />
              ) : (
                stats.totalHandled
              )}
            </p>
          </div>
          <div className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
            <TrendingUp className="h-3 w-3 text-green-500" />
            <span>All time</span>
          </div>
        </div>

        {/* Resolved */}
        <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all hover:border-green-500/50 hover:shadow-lg hover:shadow-green-500/5">
          <div className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-xl bg-green-500/10 transition-transform group-hover:scale-110">
            <CheckCircle2 className="h-6 w-6 text-green-600 dark:text-green-400" />
          </div>
          <div className="pr-16">
            <p className="text-sm font-medium text-muted-foreground">Resolved</p>
            <p className="mt-1 text-3xl font-bold text-foreground">
              {historyLoading ? (
                <span className="h-8 w-16 animate-pulse rounded bg-muted" />
              ) : (
                stats.resolved
              )}
            </p>
          </div>
          <div className="mt-3 flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
            <span className="font-medium">{resolutionRate}%</span>
            <span className="text-muted-foreground">resolution rate</span>
          </div>
        </div>

        {/* In Progress */}
        <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all hover:border-yellow-500/50 hover:shadow-lg hover:shadow-yellow-500/5">
          <div className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-xl bg-yellow-500/10 transition-transform group-hover:scale-110">
            <Clock className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
          </div>
          <div className="pr-16">
            <p className="text-sm font-medium text-muted-foreground">In Progress</p>
            <p className="mt-1 text-3xl font-bold text-foreground">
              {historyLoading ? (
                <span className="h-8 w-16 animate-pulse rounded bg-muted" />
              ) : (
                stats.inProgress
              )}
            </p>
          </div>
          <div className="mt-3 flex items-center gap-1 text-xs text-yellow-600 dark:text-yellow-400">
            <span>Active tickets</span>
          </div>
        </div>

        {/* Queue */}
        <div className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all hover:border-purple-500/50 hover:shadow-lg hover:shadow-purple-500/5">
          <div className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/10 transition-transform group-hover:scale-110">
            <Inbox className="h-6 w-6 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="pr-16">
            <p className="text-sm font-medium text-muted-foreground">Queue</p>
            <p className="mt-1 text-3xl font-bold text-foreground">
              {stats.inQueue}
            </p>
          </div>
          <div className="mt-3 flex items-center gap-1 text-xs text-purple-600 dark:text-purple-400">
            <span>Waiting</span>
          </div>
        </div>
      </div>

      {/* Quick Actions & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Quick Actions */}
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h2>
          <div className="space-y-3">
            <Link href="/bpo-dashboard/queue" className="block">
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/50 p-4 transition-all hover:border-brand-accent/50 hover:bg-brand-accent/5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10">
                    <Inbox className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Ticket Queue</p>
                    <p className="text-xs text-muted-foreground">
                      {stats.inQueue > 0 ? `${stats.inQueue} tickets waiting` : 'No tickets in queue'}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </div>
            </Link>

            <Link href="/bpo-dashboard/history" className="block">
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/50 p-4 transition-all hover:border-green-500/50 hover:bg-green-500/5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10">
                    <History className="h-5 w-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">Ticket History</p>
                    <p className="text-xs text-muted-foreground">
                      {stats.totalHandled > 0 ? `View ${stats.totalHandled} handled tickets` : 'No tickets handled yet'}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </div>
            </Link>
          </div>
        </div>

        {/* Performance Summary */}
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">Performance Summary</h2>
          <div className="space-y-4">
            {/* Resolution Rate */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Resolution Rate</span>
                <span className="font-medium text-foreground">{resolutionRate}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-green-500 to-emerald-500 transition-all duration-500"
                  style={{ width: `${resolutionRate}%` }}
                />
              </div>
            </div>

            {/* Completion */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Tickets Completed</span>
                <span className="font-medium text-foreground">
                  {stats.resolved} / {stats.totalHandled}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-500 transition-all duration-500"
                  style={{
                    width: stats.totalHandled > 0
                      ? `${(stats.resolved / stats.totalHandled) * 100}%`
                      : '0%'
                  }}
                />
              </div>
            </div>

            {/* Queue Activity */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Queue Availability</span>
                <span className={cn(
                  'font-medium',
                  stats.inQueue > 0 ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground'
                )}>
                  {stats.inQueue > 0 ? 'Tickets Available' : 'Queue Empty'}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-500',
                    stats.inQueue > 0
                      ? 'bg-gradient-to-r from-purple-500 to-pink-500'
                      : 'bg-gray-300 dark:bg-gray-600'
                  )}
                  style={{ width: stats.inQueue > 0 ? '100%' : '0%' }}
                />
              </div>
            </div>
          </div>

          {/* CTA */}
          <div className="mt-6 pt-4 border-t border-border">
            <Link href="/bpo-dashboard/queue">
              <Button className="w-full gap-2 bg-brand-accent hover:bg-brand-accent/90">
                <Users className="h-4 w-4" />
                Start Handling Tickets
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Tickets Preview */}
      {history.length > 0 && (
        <div className="mt-6 rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">Recent Activity</h2>
            <Link href="/bpo-dashboard/history">
              <Button variant="ghost" size="sm" className="gap-1">
                View All
                <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="pb-3 text-left font-medium">Ticket</th>
                  <th className="pb-3 text-left font-medium">Category</th>
                  <th className="pb-3 text-left font-medium">Status</th>
                  <th className="pb-3 text-left font-medium">Handled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.slice(0, 5).map((ticket) => (
                  <tr key={ticket.id} className="text-sm">
                    <td className="py-3">
                      <span className="font-mono font-medium text-foreground">
                        {ticket.id.substring(0, 8).toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 text-muted-foreground">
                      {ticket.category.replace('_', ' ')}
                    </td>
                    <td className="py-3">
                      <span className={cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                        ticket.status === TicketStatus.RESOLVED
                          ? 'bg-green-500/10 text-green-600 dark:text-green-400'
                          : ticket.status === TicketStatus.ASSIGNED
                          ? 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400'
                          : 'bg-gray-500/10 text-gray-600 dark:text-gray-400'
                      )}>
                        {ticket.status}
                      </span>
                    </td>
                    <td className="py-3 text-muted-foreground">
                      {new Date(ticket.updatedAt || ticket.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
