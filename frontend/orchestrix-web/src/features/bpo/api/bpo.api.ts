// ==========================================
// BPO FEATURE - API LAYER
// ==========================================

import { secureFetch } from '@/lib/api/apiClient';
import type {
  TicketResponse,
  SupportTicket,
  CreateTicketRequest,
  ResolveTicketRequest,
  ApiResponse,
  PaginatedResponse,
} from '../types/bpo.types';
import { ENV, getApiGatewayUrl } from '@/lib/config/env';

const API_BASE = `${getApiGatewayUrl()}/api/bpo/tickets`;

// ==========================================
// RESPONSE HANDLER
// ==========================================

async function handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
  if (!response.ok) {
    const errorText = await response.text();
    return {
      success: false,
      message: errorText || `HTTP ${response.status}: ${response.statusText}`,
    };
  }

  if (response.status === 204) {
    return { success: true, message: 'No content' };
  }

  try {
    const data = await response.json() as T;
    return { success: true, data };
  } catch {
    return { success: true, message: 'Response parsed as empty' };
  }
}

// ==========================================
// CUSTOMER ENDPOINTS
// ==========================================

/**
 * Create a new support ticket (Customer)
 * POST /api/bpo/tickets
 */
export async function createTicket(
  request: CreateTicketRequest
): Promise<ApiResponse<TicketResponse>> {
  const response = await secureFetch(API_BASE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });
  return handleResponse<TicketResponse>(response);
}

export async function getMyTickets(page = 0, size = 20): Promise<ApiResponse<PaginatedResponse<TicketResponse>>> {
  const response = await secureFetch(`${API_BASE}/me?page=${page}&size=${size}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<PaginatedResponse<TicketResponse>>(response);
}

// ==========================================
// BPO AGENT ENDPOINTS
// ==========================================

export async function getTicketQueue(page = 0, size = 20): Promise<ApiResponse<PaginatedResponse<TicketResponse>>> {
  const response = await secureFetch(`${API_BASE}/queue?page=${page}&size=${size}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<PaginatedResponse<TicketResponse>>(response);
}

/**
 * Claim the next available ticket from the queue (BPO Agent)
 * Uses pessimistic locking - only one agent can claim a ticket at a time
 * POST /api/bpo/tickets/claim
 */
export async function claimNextTicket(): Promise<ApiResponse<TicketResponse>> {
  const response = await secureFetch(`${API_BASE}/claim`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<TicketResponse>(response);
}

/**
 * Get a specific ticket by ID
 * GET /api/bpo/tickets/:id
 */
export async function getTicketById(ticketId: string): Promise<ApiResponse<TicketResponse>> {
  const response = await secureFetch(`${API_BASE}/${ticketId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<TicketResponse>(response);
}

/**
 * Resolve a ticket and optionally issue a refund (BPO Agent)
 * POST /api/bpo/tickets/:id/resolve
 */
export async function resolveTicket(
  ticketId: string,
  request: ResolveTicketRequest
): Promise<ApiResponse<TicketResponse>> {
  const response = await secureFetch(`${API_BASE}/${ticketId}/resolve`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });
  return handleResponse<TicketResponse>(response);
}

export async function getTicketHistory(page = 0, size = 20): Promise<ApiResponse<PaginatedResponse<TicketResponse>>> {
  const response = await secureFetch(`${API_BASE}/history?page=${page}&size=${size}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  return handleResponse<PaginatedResponse<TicketResponse>>(response);
}
