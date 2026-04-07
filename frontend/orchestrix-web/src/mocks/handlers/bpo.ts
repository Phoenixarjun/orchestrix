import { http, HttpResponse, delay } from 'msw';
import { TicketStatus, TicketCategory } from '@/features/bpo/types/bpo.types';

const mockTicket = {
  id: 'ticket-001',
  customerId: 'customer-001',
  orderId: 'order-123',
  category: TicketCategory.ORDER_ISSUE,
  status: TicketStatus.NEW,
  agentId: null,
  createdAt: '2026-04-07T10:00:00Z',
  updatedAt: '2026-04-07T10:00:00Z',
};

export const bpoHandlers = [
  http.get('/api/bpo/tickets', async () => {
    await delay(300);
    return HttpResponse.json({
      success: true,
      data: {
        content: [mockTicket],
        pageNumber: 0,
        pageSize: 20,
        totalElements: 1,
        totalPages: 1,
      },
    });
  }),

  http.post('/api/bpo/tickets/:id/resolve', async ({ params }) => {
    await delay(200);
    const { id } = params;
    return HttpResponse.json({
      success: true,
      message: `Ticket ${id} resolved`,
    });
  }),
];
