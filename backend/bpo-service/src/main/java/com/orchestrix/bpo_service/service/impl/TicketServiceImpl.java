package com.orchestrix.bpo_service.service.impl;

import com.orchestrix.bpo_service.controller.dto.TicketCreateRequest;
import com.orchestrix.bpo_service.controller.dto.TicketResolveRequest;
import com.orchestrix.bpo_service.domain.model.InteractionLog;
import com.orchestrix.bpo_service.domain.model.OutboxEvent;
import com.orchestrix.bpo_service.domain.model.SupportTicket;
import com.orchestrix.bpo_service.domain.model.enums.TicketStatus;
import com.orchestrix.bpo_service.domain.repository.InteractionLogRepository;
import com.orchestrix.bpo_service.domain.repository.OutboxEventRepository;
import com.orchestrix.bpo_service.domain.repository.SupportTicketRepository;
import com.orchestrix.bpo_service.infrastructure.messaging.dto.ManualOverrideCommand;
import com.orchestrix.bpo_service.service.TicketService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class TicketServiceImpl implements TicketService {

    private final SupportTicketRepository ticketRepository;
    private final InteractionLogRepository interactionLogRepository;
    private final OutboxEventRepository outboxEventRepository;

    @Override
    @Transactional
    public SupportTicket createTicket(String customerId, TicketCreateRequest request) {
        log.info("[BPO_SVC] Customer {} is creating a new ticket in category {}", customerId, request.category());

        String combinedDescription = "SUBJECT: " + request.subject() + "\n\n" + request.description();

        SupportTicket ticket = SupportTicket.builder()
                .customerId(customerId)
                .orderId(request.orderId())
                .category(request.category())
                .status(TicketStatus.NEW)
                .description(combinedDescription)
                .build();

        SupportTicket saved = ticketRepository.save(ticket);
        log.info("[BPO_SVC] Ticket {} created successfully for customer {}", saved.getId(), customerId);
        return saved;
    }

    @Override
    @Transactional
    public Optional<SupportTicket> claimNextAvailableTicket(String agentId) {
        log.info("[BPO_SVC] Agent {} is attempting to claim a ticket...", agentId);
        Optional<SupportTicket> availableTicket = ticketRepository.findNextAvailableTicketAndLock();

        if (availableTicket.isEmpty()) return Optional.empty();

        SupportTicket ticket = availableTicket.get();
        ticket.setAgentId(agentId);
        ticket.setStatus(TicketStatus.ASSIGNED);
        ticketRepository.save(ticket);

        interactionLogRepository.save(InteractionLog.builder()
                .ticketId(ticket.getId())
                .agentId(agentId)
                .actionTaken("CLAIMED_TICKET")
                .note("System automatically assigned ticket from pool.")
                .build());

        return Optional.of(ticket);
    }

    @Override
    @Transactional
    public SupportTicket resolveTicket(UUID ticketId, String agentId, TicketResolveRequest request) {
        SupportTicket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new RuntimeException("Ticket not found"));

        // Security Validation: Only the assigned agent can resolve it
        if (!agentId.equals(ticket.getAgentId())) {
            log.error("[BPO_SVC] SECURITY BREACH: Agent {} tried to resolve Ticket {} owned by Agent {}", agentId, ticketId, ticket.getAgentId());
            throw new RuntimeException("Unauthorized: Ticket is claimed by another agent");
        }

        // Always update ticket status
        ticket.setStatus(TicketStatus.RESOLVED);
        ticketRepository.save(ticket);

        // TRANSACTIONAL OUTBOX PATTERN: Write to outbox ATOMICALLY with ticket update
        // This ensures we never lose a refund command
        if (request.issueRefund()) {
            if (ticket.getOrderId() == null) {
                throw new RuntimeException("Cannot issue refund: No Order ID associated with this ticket");
            }

            ManualOverrideCommand command = new ManualOverrideCommand(
                    ticket.getOrderId(),
                    agentId,
                    "FORCE_REFUND",
                    request.resolutionNote()
            );

            OutboxEvent outboxEvent = OutboxEvent.builder()
                    .aggregateId(ticket.getOrderId())
                    .aggregateType("manual-override-commands")
                    .eventType("FORCE_REFUND")
                    .payload(toJson(command))
                    .build();

            outboxEventRepository.save(outboxEvent);
            log.info("[BPO_SVC] [OUTBOX] Refund command written for order {} (ticket {})", ticket.getOrderId(), ticketId);
        }

        // Log the immutable audit trail
        String action = request.issueRefund() ? "ISSUED_REFUND" : "RESOLVED_TICKET";
        interactionLogRepository.save(InteractionLog.builder()
                .ticketId(ticketId)
                .agentId(agentId)
                .actionTaken(action)
                .note(request.resolutionNote())
                .build());

        log.info("[BPO_SVC] Agent {} resolved Ticket {}", agentId, ticketId);
        return ticket;
    }

    private String toJson(ManualOverrideCommand command) {
        try {
            return new tools.jackson.databind.ObjectMapper()
                    .writeValueAsString(command);
        } catch (Exception e) {
            throw new RuntimeException("Failed to serialize ManualOverrideCommand", e);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<SupportTicket> getQueue(int page, int size) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(page, size);
        return ticketRepository.findByStatusOrderByCreatedAtAsc(TicketStatus.NEW, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<SupportTicket> getCustomerTickets(String customerId, int page, int size) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(page, size);
        return ticketRepository.findByCustomerIdOrderByCreatedAtDesc(customerId, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public org.springframework.data.domain.Page<SupportTicket> getHistory(String userId, String role, int page, int size) {
        org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(page, size);
        if ("ROLE_ADMIN".equals(role)) {
            return ticketRepository.findAllByOrderByUpdatedAtDesc(pageable);
        }
        return ticketRepository.findByAgentIdOrderByUpdatedAtDesc(userId, pageable);
    }
}
