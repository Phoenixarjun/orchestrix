// ==========================================
// BPO FEATURE - TYPE DEFINITIONS
// ==========================================

// ==========================================
// ENUMS
// ==========================================

export enum TicketStatus {
  NEW = 'NEW',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
}

export enum TicketCategory {
  ORDER_ISSUE = 'ORDER_ISSUE',
  PAYMENT_ISSUE = 'PAYMENT_ISSUE',
  PRODUCT_INQUIRY = 'PRODUCT_INQUIRY',
  REFUND_REQUEST = 'REFUND_REQUEST',
  SHIPPING_ISSUE = 'SHIPPING_ISSUE',
  OTHER = 'OTHER',
}

export enum InteractionType {
  CALL = 'CALL',
  EMAIL = 'EMAIL',
  MESSAGE = 'MESSAGE',
}

// ==========================================
// TICKET INTERFACES
// ==========================================

export interface InteractionLog {
  id: string;
  type: InteractionType;
  notes: string;
  timestamp: string;
  agentId: string;
}

export interface SupportTicket {
  id: string;
  customerId: string;
  orderId: string | null;
  category: TicketCategory;
  status: TicketStatus;
  agentId: string | null;
  createdAt: string;
  updatedAt?: string;
  interactionLogs?: InteractionLog[];
}

export interface TicketResponse {
  id: string;
  customerId: string;
  orderId: string | null;
  category: TicketCategory;
  status: TicketStatus;
  agentId: string | null;
  createdAt: string;
  updatedAt?: string;
}

// ==========================================
// CHAT INTERFACES
// ==========================================

export interface ChatMessage {
  id?: string;
  ticketId: string;
  senderId: string;
  /** The role of the sender: 'AGENT' or 'CUSTOMER' */
  senderRole: 'AGENT' | 'CUSTOMER';
  content: string;
  /** ISO-8601 timestamp */
  createdAt: string;
}

// ==========================================
// REQUEST/RESPONSE DTOs
// ==========================================

export interface CreateTicketRequest {
  category: TicketCategory;
  subject: string;
  description: string;
  orderId?: string;
}

export interface ResolveTicketRequest {
  issueRefund: boolean;
  resolutionNote: string;
}

// ==========================================
// API RESPONSE WRAPPER
// ==========================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
}

// ==========================================
// ZUSTAND STORE STATE
// ==========================================

export interface CustomerProfileResponse {
  id: string;
  authId: string;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string | null;
  email: string | null;
  profileImageUrl: string | null;
}

export interface BpoState {
  // Queue state (BPO Agent)
  queue: TicketResponse[];
  queueLoading: boolean;
  queueError: string | null;

  // Customer tickets state
  myTickets: TicketResponse[];
  myTicketsLoading: boolean;

  // Currently claimed ticket (Agent workspace)
  activeTicket: SupportTicket | null;
  activeTicketLoading: boolean;

  // Ticket history state (BPO Agent)
  history: TicketResponse[];
  historyLoading: boolean;
  historyError: string | null;

  // Customer profile state
  currentCustomer: CustomerProfileResponse | null;
  currentCustomerLoading: boolean;

  // Actions
  setQueue: (tickets: TicketResponse[]) => void;
  setMyTickets: (tickets: TicketResponse[]) => void;
  setActiveTicket: (ticket: SupportTicket | null) => void;
  setHistory: (tickets: TicketResponse[]) => void;
  setCurrentCustomer: (customer: CustomerProfileResponse | null) => void;
  clearQueueError: () => void;
  addInteractionLog: (ticketId: string, type: InteractionType, notes: string, agentId: string) => void;
  clearInteractionLogs: (ticketId: string) => void;
  resumeTicket: (ticket: TicketResponse) => void;

  fetchQueue: (page?: number, size?: number) => Promise<void>;
  fetchHistory: (page?: number, size?: number) => Promise<void>;
  fetchCurrentCustomer: (customerId: string) => Promise<void>;
  claimTicket: () => Promise<SupportTicket | null>;
  resolveTicket: (ticketId: string, request: ResolveTicketRequest) => Promise<boolean>;
  fetchMyTickets: (page?: number, size?: number) => Promise<void>;
  createTicket: (request: CreateTicketRequest) => Promise<boolean>;
}

// ==========================================
// HELPER TYPE UTILITIES
// ==========================================

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  [TicketStatus.NEW]: 'New',
  [TicketStatus.ASSIGNED]: 'Assigned',
  [TicketStatus.IN_PROGRESS]: 'In Progress',
  [TicketStatus.RESOLVED]: 'Resolved',
  [TicketStatus.CLOSED]: 'Closed',
};

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  [TicketCategory.ORDER_ISSUE]: 'Order Issue',
  [TicketCategory.PAYMENT_ISSUE]: 'Payment Issue',
  [TicketCategory.PRODUCT_INQUIRY]: 'Product Inquiry',
  [TicketCategory.REFUND_REQUEST]: 'Refund Request',
  [TicketCategory.SHIPPING_ISSUE]: 'Shipping Issue',
  [TicketCategory.OTHER]: 'Other',
};

export const TICKET_STATUS_COLORS: Record<TicketStatus, { bg: string; text: string; border: string }> = {
  [TicketStatus.NEW]: { bg: 'bg-blue-500/15', text: 'text-blue-500 dark:text-blue-400', border: 'border border-blue-500/30 dark:border-blue-500/60 shadow-[0_0_10px_rgba(59,130,246,0.1)]' },
  [TicketStatus.ASSIGNED]: { bg: 'bg-amber-500/15', text: 'text-amber-500 dark:text-amber-400', border: 'border border-amber-500/30 dark:border-amber-500/60 shadow-[0_0_10px_rgba(245,158,11,0.1)]' },
  [TicketStatus.IN_PROGRESS]: { bg: 'bg-purple-500/15', text: 'text-purple-500 dark:text-purple-400', border: 'border border-purple-500/30 dark:border-purple-500/60 shadow-[0_0_10px_rgba(168,85,247,0.1)]' },
  [TicketStatus.RESOLVED]: { bg: 'bg-emerald-500/15', text: 'text-emerald-500 dark:text-emerald-400', border: 'border border-emerald-500/30 dark:border-emerald-500/60 shadow-[0_0_10px_rgba(16,185,129,0.1)]' },
  [TicketStatus.CLOSED]: { bg: 'bg-slate-500/15', text: 'text-slate-500 dark:text-slate-400', border: 'border border-slate-500/30 dark:border-slate-500/60 shadow-[0_0_10px_rgba(100,116,139,0.1)]' },
};

export const TICKET_CATEGORY_COLORS: Record<TicketCategory, { bg: string; text: string; border: string }> = {
  [TicketCategory.ORDER_ISSUE]: { bg: 'bg-orange-500/15', text: 'text-orange-500 dark:text-orange-400', border: 'border border-orange-500/30 dark:border-orange-500/60 shadow-[0_0_10px_rgba(249,115,22,0.1)]' },
  [TicketCategory.PAYMENT_ISSUE]: { bg: 'bg-red-500/15', text: 'text-red-500 dark:text-red-400', border: 'border border-red-500/30 dark:border-red-500/60 shadow-[0_0_10px_rgba(239,68,68,0.1)]' },
  [TicketCategory.PRODUCT_INQUIRY]: { bg: 'bg-cyan-500/15', text: 'text-cyan-500 dark:text-cyan-400', border: 'border border-cyan-500/30 dark:border-cyan-500/60 shadow-[0_0_10px_rgba(6,182,212,0.1)]' },
  [TicketCategory.REFUND_REQUEST]: { bg: 'bg-emerald-500/15', text: 'text-emerald-500 dark:text-emerald-400', border: 'border border-emerald-500/30 dark:border-emerald-500/60 shadow-[0_0_10px_rgba(16,185,129,0.1)]' },
  [TicketCategory.SHIPPING_ISSUE]: { bg: 'bg-amber-500/15', text: 'text-amber-500 dark:text-amber-400', border: 'border border-amber-500/30 dark:border-amber-500/60 shadow-[0_0_10px_rgba(245,158,11,0.1)]' },
  [TicketCategory.OTHER]: { bg: 'bg-slate-500/15', text: 'text-slate-500 dark:text-slate-400', border: 'border border-slate-500/30 dark:border-slate-500/60 shadow-[0_0_10px_rgba(100,116,139,0.1)]' },
};
