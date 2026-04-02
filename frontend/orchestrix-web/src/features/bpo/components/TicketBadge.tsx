'use client';

import { cn } from '@/lib/utils';
import { TicketStatus, TicketCategory, TICKET_STATUS_LABELS, TICKET_CATEGORY_LABELS, TICKET_STATUS_COLORS, TICKET_CATEGORY_COLORS } from '../types/bpo.types';

interface TicketBadgeProps {
  status?: TicketStatus;
  category?: TicketCategory;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

// Map each status/category to the correct CSS override class for dark-mode borders
const STATUS_DARK_CLASS: Record<TicketStatus, string> = {
  [TicketStatus.NEW]: 'ticket-badge-blue',
  [TicketStatus.ASSIGNED]: 'ticket-badge-amber',
  [TicketStatus.IN_PROGRESS]: 'ticket-badge-purple',
  [TicketStatus.RESOLVED]: 'ticket-badge-green',
  [TicketStatus.CLOSED]: 'ticket-badge-slate',
};

const CATEGORY_DARK_CLASS: Record<TicketCategory, string> = {
  [TicketCategory.ORDER_ISSUE]: 'ticket-badge-orange',
  [TicketCategory.PAYMENT_ISSUE]: 'ticket-badge-red',
  [TicketCategory.PRODUCT_INQUIRY]: 'ticket-badge-cyan',
  [TicketCategory.REFUND_REQUEST]: 'ticket-badge-green',
  [TicketCategory.SHIPPING_ISSUE]: 'ticket-badge-amber',
  [TicketCategory.OTHER]: 'ticket-badge-slate',
};

export function TicketBadge({ status, category, size = 'md', className }: TicketBadgeProps) {
  // Render status badge
  if (status) {
    const colors = TICKET_STATUS_COLORS[status] || TICKET_STATUS_COLORS[TicketStatus.CLOSED];
    const label = TICKET_STATUS_LABELS[status] || status;
    const darkClass = STATUS_DARK_CLASS[status] || 'ticket-badge-slate';

    return (
      <span
        className={cn(
          'inline-flex items-center rounded-full font-medium border',
          colors.bg,
          colors.text,
          colors.border,
          darkClass,
          size === 'sm' && 'px-2 py-0 text-[10px]',
          size === 'md' && 'px-2.5 py-0.5 text-xs',
          size === 'lg' && 'px-3 py-1 text-sm',
          className
        )}
      >
        {label}
      </span>
    );
  }

  // Render category badge
  if (category) {
    const colors = TICKET_CATEGORY_COLORS[category] || TICKET_CATEGORY_COLORS[TicketCategory.OTHER];
    const label = TICKET_CATEGORY_LABELS[category] || category;
    const darkClass = CATEGORY_DARK_CLASS[category] || 'ticket-badge-slate';

    return (
      <span
        className={cn(
          'inline-flex items-center rounded-full font-medium border',
          colors.bg,
          colors.text,
          colors.border,
          darkClass,
          size === 'sm' && 'px-2 py-0 text-[10px]',
          size === 'md' && 'px-2.5 py-0.5 text-xs',
          size === 'lg' && 'px-3 py-1 text-sm',
          className
        )}
      >
        {label}
      </span>
    );
  }

  return null;
}
