'use client';

import { formatDistanceToNow } from 'date-fns';
import { User, Mail, Phone, MapPin, Package, Calendar, DollarSign } from 'lucide-react';
import { SupportTicket } from '../types/bpo.types';
import { TicketBadge } from './TicketBadge';

interface Customer360Props {
  ticket: SupportTicket;
  customerDetails?: {
    email?: string;
    name?: string;
    phone?: string;
    address?: string;
  };
  orderDetails?: {
    total?: number;
    items?: number;
    orderDate?: string;
    status?: string;
  };
  isLoading?: boolean;
}

export function Customer360({ ticket, customerDetails, orderDetails, isLoading }: Customer360Props) {
  if (isLoading) {
    return <Customer360Skeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Customer Info Card */}
      <div className="rounded-lg border border-border bg-card">
        <div className="border-b border-border/50 px-4 py-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <User className="h-4 w-4 text-brand-accent" />
            Customer Information
          </h3>
        </div>
        <div className="p-4 space-y-3">
          <InfoRow
            icon={User}
            label="Customer ID"
            value={ticket.customerId}
            isId
          />
          {customerDetails?.name && (
            <InfoRow icon={User} label="Name" value={customerDetails.name} />
          )}
          {customerDetails?.email && (
            <InfoRow icon={Mail} label="Email" value={customerDetails.email} />
          )}
          {customerDetails?.phone && (
            <InfoRow icon={Phone} label="Phone" value={customerDetails.phone} />
          )}
          {customerDetails?.address && (
            <InfoRow icon={MapPin} label="Address" value={customerDetails.address} />
          )}
        </div>
      </div>

      {/* Order Info Card */}
      {ticket.orderId && (
        <div className="rounded-lg border border-border bg-card">
          <div className="border-b border-border/50 px-4 py-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Package className="h-4 w-4 text-brand-accent" />
              Order Information
            </h3>
          </div>
          <div className="p-4 space-y-3">
            <InfoRow
              icon={Package}
              label="Order ID"
              value={ticket.orderId}
              isId
            />
            {orderDetails?.total !== undefined && (
              <InfoRow
                icon={DollarSign}
                label="Order Total"
                value={`$${orderDetails.total.toFixed(2)}`}
              />
            )}
            {orderDetails?.items !== undefined && (
              <InfoRow
                icon={Package}
                label="Items"
                value={orderDetails.items.toString()}
              />
            )}
            {orderDetails?.orderDate && (
              <InfoRow
                icon={Calendar}
                label="Order Date"
                value={orderDetails.orderDate}
              />
            )}
            {orderDetails?.status && (
              <InfoRow
                icon={Package}
                label="Status"
                value={orderDetails.status}
              />
            )}
          </div>
        </div>
      )}

      {/* Ticket Info Card */}
      <div className="rounded-lg border border-border bg-card">
        <div className="border-b border-border/50 px-4 py-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Package className="h-4 w-4 text-brand-accent" />
            Ticket Details
          </h3>
        </div>
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Status</span>
            <TicketBadge status={ticket.status} size="sm" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Category</span>
            <TicketBadge category={ticket.category} size="sm" />
          </div>
          <InfoRow
            icon={Calendar}
            label="Created"
            value={formatDistanceToNow(new Date(ticket.createdAt), { addSuffix: true })}
          />
          {ticket.agentId && (
            <InfoRow
              icon={User}
              label="Assigned Agent"
              value={ticket.agentId}
              isId
            />
          )}
        </div>
      </div>
    </div>
  );
}

function Customer360Skeleton() {
  return (
    <div className="space-y-6">
      {/* Customer Info Card Skeleton */}
      <div className="rounded-lg border border-border bg-card">
        <div className="border-b border-border/50 px-4 py-3">
          <div className="h-4 w-36 skeleton rounded" />
        </div>
        <div className="p-4 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-start gap-3">
              <div className="h-4 w-4 skeleton rounded" />
              <div className="flex-1 space-y-1">
                <div className="h-3 w-16 skeleton rounded" />
                <div className="h-4 w-full skeleton rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Ticket Info Card Skeleton */}
      <div className="rounded-lg border border-border bg-card">
        <div className="border-b border-border/50 px-4 py-3">
          <div className="h-4 w-28 skeleton rounded" />
        </div>
        <div className="p-4 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between">
              <div className="h-3 w-20 skeleton rounded" />
              <div className="h-5 w-16 skeleton rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface InfoRowProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  isId?: boolean;
}

function InfoRow({ icon: Icon, label, value, isId }: InfoRowProps) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-sm font-medium text-foreground truncate ${isId ? 'font-mono' : ''}`}>
          {value}
        </p>
      </div>
    </div>
  );
}
