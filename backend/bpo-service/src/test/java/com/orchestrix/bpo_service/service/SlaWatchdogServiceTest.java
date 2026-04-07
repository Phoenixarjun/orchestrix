package com.orchestrix.bpo_service.service;

import com.orchestrix.bpo_service.domain.model.OutboxEvent;
import com.orchestrix.bpo_service.domain.model.SupportTicket;
import com.orchestrix.bpo_service.domain.model.enums.TicketCategory;
import com.orchestrix.bpo_service.domain.model.enums.TicketStatus;
import com.orchestrix.bpo_service.domain.repository.OutboxEventRepository;
import com.orchestrix.bpo_service.domain.repository.SupportTicketRepository;
import com.orchestrix.bpo_service.service.SlaWatchdogService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SlaWatchdogServiceTest {

    @Mock
    private SupportTicketRepository ticketRepository;

    @Mock
    private OutboxEventRepository outboxEventRepository;

    @Mock
    private TransactionTemplate transactionTemplate;

    @Mock
    private SimpMessagingTemplate messagingTemplate;

    @InjectMocks
    private SlaWatchdogService slaWatchdogService;

    private SupportTicket neglectedTicket;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(slaWatchdogService, "slaThresholdMinutes", 20);

        neglectedTicket = SupportTicket.builder()
                .id(UUID.randomUUID())
                .customerId("customer-001")
                .orderId("ORD-12345")
                .category(TicketCategory.ORDER_INQUIRY)
                .status(TicketStatus.NEW)
                .description("Test ticket that exceeded SLA")
                .createdAt(Instant.now().minus(30, ChronoUnit.MINUTES))
                .build();
    }

    // ==================== Happy Path ====================

    @Test
    void checkSlaBreaches_withNeglectedTickets_shouldEscalateTickets() {
        Instant slaThreshold = Instant.now().minus(20, ChronoUnit.MINUTES);

        when(ticketRepository.findNeglectedTickets(any(Instant.class))).thenReturn(List.of(neglectedTicket));
        doAnswer(invocation -> {
            java.util.function.Consumer<?> consumer = invocation.getArgument(0);
            consumer.accept(null);
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());

        slaWatchdogService.checkSlaBreaches();

        assertEquals(TicketStatus.ESCALATED, neglectedTicket.getStatus());
        assertNull(neglectedTicket.getAgentId());
        verify(ticketRepository).save(neglectedTicket);

        ArgumentCaptor<OutboxEvent> outboxCaptor = ArgumentCaptor.forClass(OutboxEvent.class);
        verify(outboxEventRepository).save(outboxCaptor.capture());

        OutboxEvent savedEvent = outboxCaptor.getValue();
        assertEquals("bpo-sla-events", savedEvent.getAggregateType());
        assertEquals("TicketEscalatedEvent", savedEvent.getEventType());
        assertTrue(savedEvent.getPayload().contains("ticketId"));
    }

    @Test
    void checkSlaBreaches_noNeglectedTickets_shouldNotEscalate() {
        when(ticketRepository.findNeglectedTickets(any(Instant.class))).thenReturn(List.of());

        slaWatchdogService.checkSlaBreaches();

        verify(ticketRepository, never()).save(any());
        verify(outboxEventRepository, never()).save(any());
    }

    // ==================== Exception Path ====================

    @Test
    void checkSlaBreaches_databaseException_shouldPropagateException() {
        when(ticketRepository.findNeglectedTickets(any(Instant.class)))
                .thenThrow(new RuntimeException("Database connection failed"));

        assertThrows(RuntimeException.class, () -> slaWatchdogService.checkSlaBreaches());

        verify(ticketRepository, times(1)).findNeglectedTickets(any(Instant.class));
    }

    @Test
    void checkSlaBreaches_multipleTickets_shouldEscalateAll() {
        SupportTicket ticket2 = SupportTicket.builder()
                .id(UUID.randomUUID())
                .customerId("customer-002")
                .orderId("ORD-67890")
                .category(TicketCategory.BILLING)
                .status(TicketStatus.NEW)
                .description("Another neglected ticket")
                .createdAt(Instant.now().minus(25, ChronoUnit.MINUTES))
                .build();

        when(ticketRepository.findNeglectedTickets(any(Instant.class)))
                .thenReturn(List.of(neglectedTicket, ticket2));

        doAnswer(invocation -> {
            java.util.function.Consumer<?> consumer = invocation.getArgument(0);
            consumer.accept(null);
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());

        slaWatchdogService.checkSlaBreaches();

        assertEquals(TicketStatus.ESCALATED, neglectedTicket.getStatus());
        assertEquals(TicketStatus.ESCALATED, ticket2.getStatus());
        verify(ticketRepository, times(2)).save(any(SupportTicket.class));
        verify(outboxEventRepository, times(2)).save(any(OutboxEvent.class));
    }

    @Test
    void checkSlaBreaches_withPreviousAgent_shouldIncludeAgentIdInEvent() {
        neglectedTicket.setAgentId("agent-001");

        when(ticketRepository.findNeglectedTickets(any(Instant.class))).thenReturn(List.of(neglectedTicket));
        doAnswer(invocation -> {
            java.util.function.Consumer<?> consumer = invocation.getArgument(0);
            consumer.accept(null);
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());

        slaWatchdogService.checkSlaBreaches();

        ArgumentCaptor<OutboxEvent> outboxCaptor = ArgumentCaptor.forClass(OutboxEvent.class);
        verify(outboxEventRepository).save(outboxCaptor.capture());

        OutboxEvent savedEvent = outboxCaptor.getValue();
        assertTrue(savedEvent.getPayload().contains("agent-001"));
    }
}
