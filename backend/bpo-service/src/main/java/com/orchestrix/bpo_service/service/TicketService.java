package com.orchestrix.bpo_service.service;

import com.orchestrix.bpo_service.controller.dto.TicketCreateRequest;
import com.orchestrix.bpo_service.controller.dto.TicketResolveRequest;
import com.orchestrix.bpo_service.domain.model.SupportTicket;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TicketService {
    SupportTicket createTicket(String customerId, TicketCreateRequest request);

    Optional<SupportTicket> claimNextAvailableTicket(String agentId);

    SupportTicket resolveTicket(UUID ticketId, String agentId, TicketResolveRequest request);

    org.springframework.data.domain.Page<SupportTicket> getQueue(int page, int size);
    org.springframework.data.domain.Page<SupportTicket> getCustomerTickets(String customerId, int page, int size);

    org.springframework.data.domain.Page<SupportTicket> getHistory(String userId, String role, int page, int size);
}