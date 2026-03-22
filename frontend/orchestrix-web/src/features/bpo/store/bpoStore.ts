// ==========================================
// BPO FEATURE - ZUSTAND STORE
// ==========================================

import { create } from 'zustand';
import type {
  BpoState,
  TicketResponse,
  SupportTicket,
  ResolveTicketRequest,
  CreateTicketRequest,
  InteractionLog,
  InteractionType,
} from '../types/bpo.types';
import { CustomerProfileResponse, getCustomerProfile } from '@/lib/api/user.api';
import * as bpoApi from '../api/bpo.api';

export const useBpoStore = create<BpoState>((set, get) => ({
  // ==========================================
  // INITIAL STATE
  // ==========================================

  queue: [],
  queueLoading: false,
  queueError: null,

  myTickets: [],
  myTicketsLoading: false,

  activeTicket: null,
  activeTicketLoading: false,

  history: [],
  historyLoading: false,
  historyError: null,

  currentCustomer: null,
  currentCustomerLoading: false,

  // ==========================================
  // SETTERS
  // ==========================================

  setQueue: (tickets: TicketResponse[]) => set({ queue: tickets }),

  setMyTickets: (tickets: TicketResponse[]) => set({ myTickets: tickets }),

  setActiveTicket: (ticket: SupportTicket | null) => set({ activeTicket: ticket }),

  clearQueueError: () => set({ queueError: null }),

  setHistory: (tickets: TicketResponse[]) => set({ history: tickets }),

  setCurrentCustomer: (customer: CustomerProfileResponse | null) => set({ currentCustomer: customer }),

  fetchCurrentCustomer: async (customerId: string) => {
    set({ currentCustomerLoading: true });
    const result = await getCustomerProfile(customerId);
    if (result.success && result.data) {
      set({ currentCustomer: result.data, currentCustomerLoading: false });
    } else {
      set({ currentCustomerLoading: false });
    }
  },

  addInteractionLog: (ticketId: string, type: InteractionType, notes: string, agentId: string) => {
    const { activeTicket } = get();
    if (!activeTicket || activeTicket.id !== ticketId) return;

    const newLog: InteractionLog = {
      id: crypto.randomUUID(),
      type,
      notes,
      timestamp: new Date().toISOString(),
      agentId,
    };

    set({
      activeTicket: {
        ...activeTicket,
        interactionLogs: [...(activeTicket.interactionLogs || []), newLog],
      },
    });
  },

  // ==========================================
  // QUEUE ACTIONS (BPO AGENT)
  // ==========================================

  /**
   * Fetch all NEW tickets from the queue
   */
  fetchQueue: async (page = 0, size = 20) => {
    set({ queueLoading: true, queueError: null });

    const result = await bpoApi.getTicketQueue(page, size);

    if (result.success && result.data) {
      set({ queue: result.data.content, queueLoading: false });
    } else {
      set({
        queueError: result.message || 'Failed to fetch ticket queue',
        queueLoading: false,
      });
    }
  },

  /**
   * Fetch ticket history for the current agent
   */
  fetchHistory: async (page = 0, size = 20) => {
    set({ historyLoading: true, historyError: null });

    const result = await bpoApi.getTicketHistory(page, size);

    if (result.success && result.data) {
      set({ history: result.data.content, historyLoading: false });
    } else {
      set({
        historyError: result.message || 'Failed to fetch ticket history',
        historyLoading: false,
      });
    }
  },

  /**
   * Claim the next available ticket from the queue
   * Optimistically removes the ticket from the local queue
   */
  claimTicket: async () => {
    set({ activeTicketLoading: true });

    const result = await bpoApi.claimNextTicket();

    if (result.success && result.data) {
      // Cast the response to the full SupportTicket type
      const ticket = result.data as unknown as SupportTicket;

      // Optimistic update: Remove from local queue
      const currentQueue = get().queue;
      const updatedQueue = currentQueue.filter((t) => t.id !== ticket.id);

      set({
        activeTicket: ticket,
        activeTicketLoading: false,
        queue: updatedQueue,
      });

      return ticket;
    }

    set({ activeTicketLoading: false });
    return null;
  },

  /**
   * Resume working on a previously assigned ticket
   * Casts TicketResponse to SupportTicket and initializes interactionLogs
   */
  resumeTicket: (ticket: TicketResponse) => {
    const supportTicket: SupportTicket = {
      ...ticket,
      interactionLogs: [],
    };
    set({ activeTicket: supportTicket });
  },

  // ==========================================
  // RESOLUTION ACTIONS (BPO AGENT)
  // ==========================================

  /**
   * Resolve a ticket and optionally trigger a refund
   * Does NOT clear activeTicket - component handles redirect first
   */
  resolveTicket: async (ticketId: string, request: ResolveTicketRequest) => {
    const result = await bpoApi.resolveTicket(ticketId, request);

    if (result.success) {
      return true;
    }

    return false;
  },

  // ==========================================
  // CUSTOMER ACTIONS
  // ==========================================

  /**
   * Fetch all tickets belonging to the authenticated customer
   */
  fetchMyTickets: async (page = 0, size = 20) => {
    set({ myTicketsLoading: true });

    const result = await bpoApi.getMyTickets(page, size);

    if (result.success && result.data) {
      set({ myTickets: result.data.content, myTicketsLoading: false });
    } else {
      set({ myTicketsLoading: false });
    }
  },

  /**
   * Create a new support ticket
   * Optimistically adds to local ticket list
   */
  createTicket: async (request: CreateTicketRequest) => {
    const result = await bpoApi.createTicket(request);

    if (result.success && result.data) {
      // Optimistic update: Add to local list
      const currentTickets = get().myTickets;
      set({
        myTickets: [result.data, ...currentTickets],
      });
      return true;
    }

    return false;
  },

  clearInteractionLogs: (ticketId: string) => {
    const { activeTicket } = get();
    if (!activeTicket || activeTicket.id !== ticketId) return;

    set({
      activeTicket: {
        ...activeTicket,
        interactionLogs: [],
      },
    });
  },
}));
