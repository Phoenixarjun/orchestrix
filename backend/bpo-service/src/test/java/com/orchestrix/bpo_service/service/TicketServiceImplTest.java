package com.orchestrix.bpo_service.service;

import com.orchestrix.bpo_service.controller.dto.ChatMessageDTO;
import com.orchestrix.bpo_service.controller.dto.TicketCreateRequest;
import com.orchestrix.bpo_service.controller.dto.TicketResolveRequest;
import com.orchestrix.bpo_service.domain.model.InteractionLog;
import com.orchestrix.bpo_service.domain.model.OutboxEvent;
import com.orchestrix.bpo_service.domain.model.SupportTicket;
import com.orchestrix.bpo_service.domain.model.TicketMessage;
import com.orchestrix.bpo_service.domain.model.enums.TicketCategory;
import com.orchestrix.bpo_service.domain.model.enums.TicketStatus;
import com.orchestrix.bpo_service.domain.repository.InteractionLogRepository;
import com.orchestrix.bpo_service.domain.repository.OutboxEventRepository;
import com.orchestrix.bpo_service.domain.repository.SupportTicketRepository;
import com.orchestrix.bpo_service.domain.repository.TicketMessageRepository;
import com.orchestrix.bpo_service.service.impl.TicketServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.redis.core.SetOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TicketServiceImplTest {

    @Mock
    private SupportTicketRepository ticketRepository;

    @Mock
    private InteractionLogRepository interactionLogRepository;

    @Mock
    private OutboxEventRepository outboxEventRepository;

    @Mock
    private TicketMessageRepository ticketMessageRepository;

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private SetOperations<String, String> setOperations;

    @Mock
    private SimpMessagingTemplate messagingTemplate;

    @InjectMocks
    private TicketServiceImpl ticketService;

    private TicketCreateRequest validCreateRequest;
    private TicketResolveRequest validResolveRequest;
    private SupportTicket sampleTicket;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(ticketService, "onlineAgentsKey", "bpo:online_agents");

        validCreateRequest = new TicketCreateRequest(
                "ORD-12345",
                TicketCategory.ORDER_INQUIRY,
                "Test Subject",
                "Test Description"
        );

        validResolveRequest = new TicketResolveRequest(
                "Issue resolved successfully",
                false
        );

        sampleTicket = SupportTicket.builder()
                .id(UUID.randomUUID())
                .customerId("customer-001")
                .orderId("ORD-12345")
                .category(TicketCategory.ORDER_INQUIRY)
                .status(TicketStatus.NEW)
                .description("SUBJECT: Test Subject\n\nTest Description")
                .createdAt(Instant.now())
                .build();
    }

    // ==================== Happy Paths ====================

    @Test
    void createTicket_shouldCreateTicketWithNewStatus() {
        when(ticketRepository.save(any(SupportTicket.class))).thenAnswer(invocation -> {
            SupportTicket ticket = invocation.getArgument(0);
            ticket.setId(UUID.randomUUID());
            return ticket;
        });
        when(redisTemplate.opsForSet()).thenReturn(setOperations);
        when(setOperations.members(anyString())).thenReturn(Set.of());

        SupportTicket result = ticketService.createTicket("customer-001", validCreateRequest);

        assertNotNull(result);
        assertEquals("customer-001", result.getCustomerId());
        assertEquals(TicketStatus.NEW, result.getStatus());
        assertEquals(TicketCategory.ORDER_INQUIRY, result.getCategory());
        verify(ticketRepository).save(any(SupportTicket.class));
    }

    @Test
    void autoAssignTicket_withOnlineAgents_shouldAssignToLeastBusyAgent() {
        String agentId = "agent-001";
        SupportTicket ticket = SupportTicket.builder()
                .id(UUID.randomUUID())
                .customerId("customer-001")
                .status(TicketStatus.NEW)
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .build();

        when(redisTemplate.opsForSet()).thenReturn(setOperations);
        when(setOperations.members("bpo:online_agents")).thenReturn(Set.of(agentId));
        when(ticketRepository.findLeastBusyAgent(any(), any())).thenReturn(Optional.of(agentId));
        when(ticketRepository.save(any(SupportTicket.class))).thenReturn(ticket);

        ticketService.autoAssignTicket(ticket);

        assertEquals(agentId, ticket.getAgentId());
        assertEquals(TicketStatus.ASSIGNED, ticket.getStatus());
        verify(messagingTemplate).convertAndSend(eq("/queue/agent/" + agentId + "/tickets"), eq(ticket));
        verify(interactionLogRepository).save(any(InteractionLog.class));
    }

    @Test
    void claimNextAvailableTicket_withAvailableTicket_shouldAssignToAgent() {
        String agentId = "agent-001";
        SupportTicket availableTicket = SupportTicket.builder()
                .id(UUID.randomUUID())
                .customerId("customer-001")
                .status(TicketStatus.NEW)
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .build();

        when(ticketRepository.findNextAvailableTicketAndLock()).thenReturn(Optional.of(availableTicket));
        when(ticketRepository.save(any(SupportTicket.class))).thenReturn(availableTicket);

        Optional<SupportTicket> result = ticketService.claimNextAvailableTicket(agentId);

        assertTrue(result.isPresent());
        assertEquals(agentId, result.get().getAgentId());
        assertEquals(TicketStatus.ASSIGNED, result.get().getStatus());
        verify(interactionLogRepository).save(any(InteractionLog.class));
    }

    @Test
    void resolveTicket_withoutRefund_shouldResolveTicket() {
        String agentId = "agent-001";
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .agentId(agentId)
                .status(TicketStatus.IN_PROGRESS)
                .orderId("ORD-12345")
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .build();

        TicketResolveRequest request = new TicketResolveRequest("Resolved", false);

        when(ticketRepository.findById(ticketId)).thenReturn(Optional.of(ticket));
        when(ticketRepository.save(any(SupportTicket.class))).thenReturn(ticket);

        SupportTicket result = ticketService.resolveTicket(ticketId, agentId, request);

        assertEquals(TicketStatus.RESOLVED, result.getStatus());
        verify(outboxEventRepository, never()).save(any(OutboxEvent.class));
        verify(interactionLogRepository).save(any(InteractionLog.class));
    }

    @Test
    void resolveTicket_withRefund_shouldCreateOutboxEvent() {
        String agentId = "agent-001";
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .agentId(agentId)
                .status(TicketStatus.IN_PROGRESS)
                .orderId("ORD-12345")
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .build();

        TicketResolveRequest request = new TicketResolveRequest("Refund issued", true);

        when(ticketRepository.findById(ticketId)).thenReturn(Optional.of(ticket));
        when(ticketRepository.save(any(SupportTicket.class))).thenReturn(ticket);

        SupportTicket result = ticketService.resolveTicket(ticketId, agentId, request);

        assertEquals(TicketStatus.RESOLVED, result.getStatus());
        
        ArgumentCaptor<OutboxEvent> outboxCaptor = ArgumentCaptor.forClass(OutboxEvent.class);
        verify(outboxEventRepository).save(outboxCaptor.capture());
        
        OutboxEvent savedEvent = outboxCaptor.getValue();
        assertEquals("ORD-12345", savedEvent.getAggregateId());
        assertEquals("manual-override-commands", savedEvent.getAggregateType());
        assertEquals("FORCE_REFUND", savedEvent.getEventType());
    }

    // ==================== Exception Paths ====================

    @Test
    void autoAssignTicket_redisException_shouldPropagateException() {
        SupportTicket ticket = SupportTicket.builder()
                .id(UUID.randomUUID())
                .customerId("customer-001")
                .status(TicketStatus.NEW)
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .build();

        when(redisTemplate.opsForSet()).thenReturn(setOperations);
        when(setOperations.members(anyString())).thenThrow(new RuntimeException("Redis unavailable"));

        assertThrows(RuntimeException.class, () -> ticketService.autoAssignTicket(ticket));
    }

    // ==================== Negative Paths ====================

    @Test
    void resolveTicket_unauthorizedAgent_shouldThrowException() {
        String agentId = "agent-001";
        String wrongAgentId = "agent-002";
        UUID ticketId = UUID.randomUUID();
        
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .agentId(agentId)
                .status(TicketStatus.IN_PROGRESS)
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .build();

        TicketResolveRequest request = new TicketResolveRequest("Resolved", false);

        when(ticketRepository.findById(ticketId)).thenReturn(Optional.of(ticket));

        RuntimeException exception = assertThrows(
                RuntimeException.class,
                () -> ticketService.resolveTicket(ticketId, wrongAgentId, request)
        );

        assertEquals("Unauthorized: Ticket is claimed by another agent", exception.getMessage());
        verify(ticketRepository, never()).save(any());
    }

    @Test
    void resolveTicket_ticketNotFound_shouldThrowException() {
        UUID ticketId = UUID.randomUUID();
        String agentId = "agent-001";
        TicketResolveRequest request = new TicketResolveRequest("Resolved", false);

        when(ticketRepository.findById(ticketId)).thenReturn(Optional.empty());

        RuntimeException exception = assertThrows(
                RuntimeException.class,
                () -> ticketService.resolveTicket(ticketId, agentId, request)
        );

        assertTrue(exception.getMessage().contains("Ticket not found"));
    }

    @Test
    void resolveTicket_refundWithoutOrderId_shouldThrowException() {
        String agentId = "agent-001";
        UUID ticketId = UUID.randomUUID();
        SupportTicket ticket = SupportTicket.builder()
                .id(ticketId)
                .agentId(agentId)
                .status(TicketStatus.IN_PROGRESS)
                .orderId(null)
                .category(TicketCategory.ORDER_INQUIRY)
                .description("Test")
                .build();

        TicketResolveRequest request = new TicketResolveRequest("Refund", true);

        when(ticketRepository.findById(ticketId)).thenReturn(Optional.of(ticket));

        RuntimeException exception = assertThrows(
                RuntimeException.class,
                () -> ticketService.resolveTicket(ticketId, agentId, request)
        );

        assertEquals("Cannot issue refund: No Order ID associated with this ticket", exception.getMessage());
    }

    // ==================== Additional Happy Path Tests ====================

    @Test
    void getTicketById_existingTicket_shouldReturnTicket() {
        UUID ticketId = sampleTicket.getId();
        
        when(ticketRepository.findById(ticketId)).thenReturn(Optional.of(sampleTicket));

        Optional<SupportTicket> result = ticketService.getTicketById(ticketId);

        assertTrue(result.isPresent());
        assertEquals(sampleTicket.getId(), result.get().getId());
    }

    @Test
    void getQueue_withNewTickets_shouldReturnPaginatedResults() {
        Pageable pageable = PageRequest.of(0, 20);
        Page<SupportTicket> expectedPage = new PageImpl<>(List.of(sampleTicket), pageable, 1);

        when(ticketRepository.findByStatusOrderByCreatedAtAsc(TicketStatus.NEW, pageable))
                .thenReturn(expectedPage);

        Page<SupportTicket> result = ticketService.getQueue(0, 20);

        assertEquals(1, result.getTotalElements());
        assertEquals(TicketStatus.NEW, result.getContent().get(0).getStatus());
    }

    @Test
    void getCustomerTickets_withTickets_shouldReturnCustomerTickets() {
        String customerId = "customer-001";
        Pageable pageable = PageRequest.of(0, 20);
        Page<SupportTicket> expectedPage = new PageImpl<>(List.of(sampleTicket), pageable, 1);

        when(ticketRepository.findByCustomerIdOrderByCreatedAtDesc(customerId, pageable))
                .thenReturn(expectedPage);

        Page<SupportTicket> result = ticketService.getCustomerTickets(customerId, 0, 20);

        assertEquals(1, result.getTotalElements());
        assertEquals(customerId, result.getContent().get(0).getCustomerId());
    }

    @Test
    void getHistory_agentRole_shouldReturnAgentTickets() {
        String agentId = "agent-001";
        String role = "ROLE_AGENT";
        Pageable pageable = PageRequest.of(0, 20);
        Page<SupportTicket> expectedPage = new PageImpl<>(List.of(sampleTicket), pageable, 1);

        when(ticketRepository.findByAgentIdOrderByUpdatedAtDesc(agentId, pageable))
                .thenReturn(expectedPage);

        Page<SupportTicket> result = ticketService.getHistory(agentId, role, 0, 20);

        assertEquals(1, result.getTotalElements());
    }

    @Test
    void saveChatMessage_validDto_shouldPersistAndReturnMessage() {
        UUID ticketId = UUID.randomUUID();
        ChatMessageDTO dto = ChatMessageDTO.withTimestamp(
                ticketId,
                "sender-001",
                "CUSTOMER",
                "Hello, I need help",
                Instant.now()
        );

        TicketMessage savedMessage = TicketMessage.builder()
                .id(UUID.randomUUID())
                .ticketId(ticketId)
                .senderId("sender-001")
                .senderRole("CUSTOMER")
                .content("Hello, I need help")
                .createdAt(Instant.now())
                .build();

        when(ticketMessageRepository.save(any(TicketMessage.class))).thenReturn(savedMessage);

        TicketMessage result = ticketService.saveChatMessage(dto);

        assertNotNull(result);
        assertEquals(ticketId, result.getTicketId());
        assertEquals("sender-001", result.getSenderId());
    }

    @Test
    void getChatHistory_existingTicket_shouldReturnMessages() {
        UUID ticketId = UUID.randomUUID();
        List<TicketMessage> messages = List.of(
                TicketMessage.builder()
                        .id(UUID.randomUUID())
                        .ticketId(ticketId)
                        .senderId("sender-001")
                        .senderRole("CUSTOMER")
                        .content("Message 1")
                        .createdAt(Instant.now())
                        .build()
        );

        when(ticketMessageRepository.findByTicketIdOrderByCreatedAtAsc(ticketId))
                .thenReturn(messages);

        List<TicketMessage> result = ticketService.getChatHistory(ticketId);

        assertEquals(1, result.size());
        assertEquals("Message 1", result.get(0).getContent());
    }

    @Test
    void claimNextAvailableTicket_withNoTicketsAvailable_shouldReturnEmpty() {
        String agentId = "agent-001";

        when(ticketRepository.findNextAvailableTicketAndLock()).thenReturn(Optional.empty());

        Optional<SupportTicket> result = ticketService.claimNextAvailableTicket(agentId);

        assertTrue(result.isEmpty());
        verify(ticketRepository, never()).save(any());
        verify(interactionLogRepository, never()).save(any());
    }
}
