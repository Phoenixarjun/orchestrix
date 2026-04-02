package com.orchestrix.bpo_service.service;

import com.orchestrix.bpo_service.controller.dto.ChatMessageDTO;
import com.orchestrix.bpo_service.controller.dto.TicketCreateRequest;
import com.orchestrix.bpo_service.controller.dto.TicketResolveRequest;
import com.orchestrix.bpo_service.domain.model.SupportTicket;
import com.orchestrix.bpo_service.domain.model.TicketMessage;
import org.springframework.data.domain.Page;

import java.util.Optional;
import java.util.UUID;
import java.util.List;

public interface TicketService {

    SupportTicket createTicket(String customerId, TicketCreateRequest request);

    Optional<SupportTicket> getTicketById(UUID ticketId);

    Optional<SupportTicket> claimNextAvailableTicket(String agentId);

    SupportTicket resolveTicket(UUID ticketId, String agentId, TicketResolveRequest request);

    Page<SupportTicket> getQueue(int page, int size);
    Page<SupportTicket> getCustomerTickets(String customerId, int page, int size);
    Page<SupportTicket> getHistory(String userId, String role, int page, int size);

    /**
     * Attempts to auto-assign a newly created ticket to the least-busy online BPO agent.
     * Fetches online agent IDs from Redis, runs the least-busy DB query,
     * and pushes a STOMP notification to the assigned agent's personal queue.
     * Is a no-op (ticket stays NEW) if no agents are currently online.
     *
     * @param ticket The newly created, persisted SupportTicket.
     */
    void autoAssignTicket(SupportTicket ticket);

    /**
     * Persists an inbound WebSocket chat message to the database.
     *
     * @param dto The inbound ChatMessageDTO from the STOMP controller.
     * @return The saved TicketMessage with server-authoritative timestamp.
     */
    TicketMessage saveChatMessage(ChatMessageDTO dto);

    /**
     * Fetches the chronologically ordered chat history for a given ticket.
     *
     * @param ticketId The UUID of the ticket.
     * @return List of persisted chat messages.
     */
    List<TicketMessage> getChatHistory(UUID ticketId);
}