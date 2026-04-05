package com.orchestrix.bpo_service.service.impl;

import com.orchestrix.bpo_service.controller.dto.ChatMessageDTO;
import com.orchestrix.bpo_service.controller.dto.TicketCreateRequest;
import com.orchestrix.bpo_service.controller.dto.TicketResolveRequest;
import com.orchestrix.bpo_service.domain.model.InteractionLog;
import com.orchestrix.bpo_service.domain.model.OutboxEvent;
import com.orchestrix.bpo_service.domain.model.SupportTicket;
import com.orchestrix.bpo_service.domain.model.TicketMessage;
import com.orchestrix.bpo_service.domain.model.enums.TicketStatus;
import com.orchestrix.bpo_service.domain.repository.InteractionLogRepository;
import com.orchestrix.bpo_service.domain.repository.OutboxEventRepository;
import com.orchestrix.bpo_service.domain.repository.SupportTicketRepository;
import com.orchestrix.bpo_service.domain.repository.TicketMessageRepository;
import com.orchestrix.bpo_service.infrastructure.messaging.dto.ManualOverrideCommand;
import com.orchestrix.bpo_service.service.TicketService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class TicketServiceImpl implements TicketService {

    private final SupportTicketRepository ticketRepository;
    private final InteractionLogRepository interactionLogRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final TicketMessageRepository ticketMessageRepository;

    // Redis: ephemeral agent presence store
    private final StringRedisTemplate redisTemplate;

    // STOMP: server-side push to agent personal queues
    private final SimpMessagingTemplate messagingTemplate;

    @Value("${bpo.redis.online-agents-key:bpo:online_agents}")
    private String onlineAgentsKey;

    // ─── Ticket Lifecycle ──────────────────────────────────────────────────────

    @Override
    @Transactional
    public SupportTicket createTicket(String customerId, TicketCreateRequest request) {
        log.info("[BPO_SVC] Customer {} creating ticket in category {}", customerId, request.category());

        String combinedDescription = "SUBJECT: " + request.subject() + "\n\n" + request.description();

        SupportTicket ticket = SupportTicket.builder()
                .customerId(customerId)
                .orderId(request.orderId())
                .category(request.category())
                .status(TicketStatus.NEW)
                .description(combinedDescription)
                .build();

        SupportTicket saved = ticketRepository.save(ticket);
        log.info("[BPO_SVC] Ticket {} created for customer {}", saved.getId(), customerId);

        // Attempt smart auto-assignment immediately after creation
        autoAssignTicket(saved);

        return saved;
    }

    // ─── Get Single Ticket ─────────────────────────────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public Optional<SupportTicket> getTicketById(UUID ticketId) {
        return ticketRepository.findById(ticketId);
    }

    // ─── Smart Routing (Redis-Aware) ───────────────────────────────────────────

    /**
     * Implements the Redis-aware "least-busy" routing algorithm.
     *
     * <p>Algorithm:
     * <ol>
     *   <li>Fetch the set of currently online agent IDs from Redis.</li>
     *   <li>If the set is empty → no-op, ticket remains NEW for manual claiming.</li>
     *   <li>Query the DB for the agent in the online set with the fewest active tickets.</li>
     *   <li>Edge case: if ALL online agents have ZERO active tickets, the DB GROUP BY
     *       returns empty. In that case, pick the first agent from the Redis set.</li>
     *   <li>Assign the ticket to the chosen agent and push a STOMP notification.</li>
     * </ol>
     *
     * <p>This method is NOT @Transactional by itself; it participates in the
     * createTicket transaction, inheriting its context.
     */
    @Override
    public void autoAssignTicket(SupportTicket ticket) {
        // Step 1: Fetch online agent IDs from Redis
        Set<String> onlineAgentIds = redisTemplate.opsForSet().members(onlineAgentsKey);

        if (onlineAgentIds == null || onlineAgentIds.isEmpty()) {
            log.info("[SMART_ROUTER] No BPO agents are online. Ticket {} stays in NEW pool.", ticket.getId());
            return;
        }

        log.info("[SMART_ROUTER] {} agent(s) online. Finding least-busy for ticket {}.",
                onlineAgentIds.size(), ticket.getId());

        // Step 2: Find least busy agent from DB, among those online
        List<TicketStatus> activeStatuses = List.of(TicketStatus.ASSIGNED, TicketStatus.IN_PROGRESS);
        Optional<String> leastBusyAgent = ticketRepository.findLeastBusyAgent(onlineAgentIds, activeStatuses);

        // Step 3: Edge-case fallback — all online agents have ZERO active tickets
        // The GROUP BY won't return them (no rows to aggregate), so we pick any.
        String chosenAgentId = leastBusyAgent.orElseGet(() -> {
            String fallback = onlineAgentIds.iterator().next();
            log.info("[SMART_ROUTER] All online agents have zero active tickets. Falling back to: {}", fallback);
            return fallback;
        });

        // Step 4: Assign the ticket
        ticket.setAgentId(chosenAgentId);
        ticket.setStatus(TicketStatus.ASSIGNED);
        ticketRepository.save(ticket);

        interactionLogRepository.save(InteractionLog.builder()
                .ticketId(ticket.getId())
                .agentId(chosenAgentId)
                .actionTaken("AUTO_ASSIGNED")
                .note("Smart Router auto-assigned from pool of " + onlineAgentIds.size() + " online agent(s).")
                .build());

        // Step 5: Push STOMP notification to the agent's personal queue
        // Destination: /user/{agentId}/queue/tickets  or  /queue/agent/{agentId}/tickets
        String destination = "/queue/agent/" + chosenAgentId + "/tickets";
        messagingTemplate.convertAndSend(destination, ticket);

        log.info("[SMART_ROUTER] Ticket {} auto-assigned to agent '{}' and WS notification sent.",
                ticket.getId(), chosenAgentId);
    }

    // ─── Manual Claim (Existing) ───────────────────────────────────────────────

    @Override
    @Transactional
    public Optional<SupportTicket> claimNextAvailableTicket(String agentId) {
        log.info("[BPO_SVC] Agent {} attempting to manually claim a ticket...", agentId);
        Optional<SupportTicket> availableTicket = ticketRepository.findNextAvailableTicketAndLock();

        if (availableTicket.isEmpty()) return Optional.empty();

        SupportTicket ticket = availableTicket.get();
        ticket.setAgentId(agentId);
        ticket.setStatus(TicketStatus.ASSIGNED);
        ticketRepository.save(ticket);

        interactionLogRepository.save(InteractionLog.builder()
                .ticketId(ticket.getId())
                .agentId(agentId)
                .actionTaken("MANUALLY_CLAIMED")
                .note("Agent manually claimed ticket from pool.")
                .build());

        return Optional.of(ticket);
    }

    // ─── Resolution & Refunds ─────────────────────────────────────────────────

    @Override
    @Transactional
    public SupportTicket resolveTicket(UUID ticketId, String agentId, TicketResolveRequest request) {
        SupportTicket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new RuntimeException("Ticket not found: " + ticketId));

        if (!agentId.equals(ticket.getAgentId())) {
            log.error("[BPO_SVC] SECURITY: Agent {} tried to resolve Ticket {} owned by Agent {}",
                    agentId, ticketId, ticket.getAgentId());
            throw new RuntimeException("Unauthorized: Ticket is claimed by another agent");
        }

        ticket.setStatus(TicketStatus.RESOLVED);
        ticketRepository.save(ticket);

        // TRANSACTIONAL OUTBOX PATTERN – atomic with ticket update
        if (request.issueRefund()) {
            if (ticket.getOrderId() == null) {
                throw new RuntimeException("Cannot issue refund: No Order ID associated with this ticket");
            }

            ManualOverrideCommand command = new ManualOverrideCommand(
                    ticket.getOrderId(), agentId, "FORCE_REFUND", request.resolutionNote());

            outboxEventRepository.save(OutboxEvent.builder()
                    .aggregateId(ticket.getOrderId())
                    .aggregateType("manual-override-commands")
                    .eventType("FORCE_REFUND")
                    .payload(toJson(command))
                    .build());

            log.info("[BPO_SVC] [OUTBOX] Refund command written for order {} (ticket {})",
                    ticket.getOrderId(), ticketId);
        }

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

    // ─── Chat Persistence ─────────────────────────────────────────────────────

    @Override
    @Transactional
    public TicketMessage saveChatMessage(ChatMessageDTO dto) {
        log.debug("[BPO_SVC] Persisting chat message from sender '{}' for ticket {}",
                dto.senderId(), dto.ticketId());

        TicketMessage message = TicketMessage.builder()
                .ticketId(dto.ticketId())
                .senderId(dto.senderId())
                .senderRole(dto.senderRole())
                .content(dto.content())
                .build();

        return ticketMessageRepository.save(message);
    }

    // ─── Read Queries ─────────────────────────────────────────────────────────

    @Override
    @Transactional(readOnly = true)
    public Page<SupportTicket> getQueue(int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        return ticketRepository.findByStatusOrderByCreatedAtAsc(TicketStatus.NEW, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<SupportTicket> getCustomerTickets(String customerId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        return ticketRepository.findByCustomerIdOrderByCreatedAtDesc(customerId, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<SupportTicket> getHistory(String userId, String role, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        if ("ROLE_ADMIN".equals(role)) {
            return ticketRepository.findAllByOrderByUpdatedAtDesc(pageable);
        }
        return ticketRepository.findByAgentIdOrderByUpdatedAtDesc(userId, pageable);
    }

    // ─── Chat History (Called by SupportChatController) ──────────────────────

    /**
     * Fetches the ordered chat history for a ticket.
     * Exposed as a package-accessible method (not on the interface) for the
     * WebSocket chat.history endpoint to avoid bloating the TicketService interface.
     */
    @Transactional(readOnly = true)
    public List<TicketMessage> getChatHistory(java.util.UUID ticketId) {
        return ticketMessageRepository.findByTicketIdOrderByCreatedAtAsc(ticketId);
    }

    // ─── Utilities ─────────────────────────────────────────────────────────────


    private String toJson(ManualOverrideCommand command) {
        try {
            return new com.fasterxml.jackson.databind.ObjectMapper()
                    .findAndRegisterModules()
                    .writeValueAsString(command);
        } catch (Exception e) {
            throw new RuntimeException("Failed to serialize ManualOverrideCommand", e);
        }
    }
}
