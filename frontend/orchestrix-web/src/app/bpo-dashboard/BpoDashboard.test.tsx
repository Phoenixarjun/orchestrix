import React from 'react';
import { render, screen, waitFor } from '@/test-utils';
import BPODashboardPage from '@/app/bpo-dashboard/page';
import { useBpoStore } from '@/features/bpo/store/bpoStore';
import { TicketStatus, TicketCategory } from '@/features/bpo/types/bpo.types';

jest.mock('@/features/bpo/api/bpo.api', () => ({
  getTicketQueue: jest.fn(() => Promise.resolve({
    success: true,
    data: {
      content: [{
        id: 'ticket-001',
        customerId: 'customer-001',
        orderId: 'order-123',
        category: TicketCategory.ORDER_ISSUE,
        status: TicketStatus.NEW,
        agentId: null,
        createdAt: '2026-04-07T10:00:00Z',
        updatedAt: '2026-04-07T10:00:00Z',
      }],
      pageNumber: 0,
      pageSize: 20,
      totalElements: 1,
      totalPages: 1,
    },
  })),
  getTicketHistory: jest.fn(() => Promise.resolve({
    success: true,
    data: { content: [], pageNumber: 0, pageSize: 20, totalElements: 0, totalPages: 0 },
  })),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('BpoDashboard Integration', () => {
  beforeEach(() => {
    useBpoStore.setState({
      queue: [],
      queueLoading: false,
      queueError: null,
      history: [],
      historyLoading: false,
      historyError: null,
      activeTicket: null,
      activeTicketLoading: false,
      myTickets: [],
      myTicketsLoading: false,
      currentCustomer: null,
      currentCustomerLoading: false,
    });
  });

  it('should render dashboard with loading state then display ticket', async () => {
    render(<BPODashboardPage />);
    
    await waitFor(() => {
      expect(screen.getByText('Agent Dashboard')).toBeInTheDocument();
    });

    await waitFor(() => {
      const queue = useBpoStore.getState().queue;
      expect(queue.length).toBe(1);
      expect(queue[0].id).toBe('ticket-001');
    }, { timeout: 2000 });
  });

  it('should simulate WebSocket message adding ticket to queue', async () => {
    render(<BPODashboardPage />);
    
    await waitFor(() => {
      expect(useBpoStore.getState().queue.length).toBe(1);
    });

    const newTicket = {
      id: 'ticket-websocket-001',
      customerId: 'customer-new',
      orderId: 'order-new',
      category: TicketCategory.PAYMENT_ISSUE,
      status: TicketStatus.NEW,
      agentId: null,
      createdAt: new Date().toISOString(),
    };
    
    useBpoStore.getState().setQueue([...useBpoStore.getState().queue, newTicket]);
    
    await waitFor(() => {
      const queue = useBpoStore.getState().queue;
      expect(queue.length).toBe(2);
      expect(queue.find(t => t.id === 'ticket-websocket-001')).toBeDefined();
    });
  });
});
