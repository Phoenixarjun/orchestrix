package com.orchestrix.saga_orchestrator.service;

import com.orchestrix.saga_orchestrator.domain.model.OutboxEvent;
import com.orchestrix.saga_orchestrator.domain.model.SagaInstance;
import com.orchestrix.saga_orchestrator.domain.model.SagaStatus;
import com.orchestrix.saga_orchestrator.domain.repository.OutboxEventRepository;
import com.orchestrix.saga_orchestrator.domain.repository.SagaInstanceRepository;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.OrderCreatedEvent;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.OrderItemDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SagaTimeoutSweeperTest {

    @Mock
    private SagaInstanceRepository sagaRepository;

    @Mock
    private OutboxEventRepository outboxEventRepository;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private SagaTimeoutSweeper sagaTimeoutSweeper;

    @BeforeEach
    void setUp() {
    }

    @Test
    void sweepOrphanedSagas_WhenNoStuckSagas_DoesNothing() {
        when(sagaRepository.findStuckSagas(any(), any())).thenReturn(Collections.emptyList());

        sagaTimeoutSweeper.sweepOrphanedSagas();

        verify(sagaRepository, times(1)).findStuckSagas(any(), any());
        verify(outboxEventRepository, never()).save(any());
        verify(sagaRepository, never()).save(any());
    }

    @Test
    void sweepOrphanedSagas_WhenSagaInPendingInventory_MarksTimeoutOnly() throws Exception {
        SagaInstance stuckSaga = SagaInstance.builder()
                .id("saga-1")
                .orderId("order-123")
                .customerId("cust-456")
                .totalAmount(BigDecimal.valueOf(100.0))
                .status(SagaStatus.PENDING_INVENTORY)
                .originalPayload(null)
                .createdAt(Instant.now().minus(10, ChronoUnit.MINUTES))
                .updatedAt(Instant.now().minus(10, ChronoUnit.MINUTES))
                .build();

        when(sagaRepository.findStuckSagas(any(), any())).thenReturn(List.of(stuckSaga));
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");

        sagaTimeoutSweeper.sweepOrphanedSagas();

        assertEquals(SagaStatus.TIMEOUT, stuckSaga.getStatus());
        assertNotNull(stuckSaga.getFailureReason());
        assertTrue(stuckSaga.getFailureReason().contains("PENDING_INVENTORY"));

        verify(sagaRepository, times(1)).save(stuckSaga);
    }

    @Test
    void sweepOrphanedSagas_WhenSagaInPendingPayment_FiresCompensation() throws Exception {
        String payload = "{\"orderId\":\"order-123\",\"customerId\":\"cust-456\",\"totalAmount\":100.00,\"items\":[]}";
        SagaInstance stuckSaga = SagaInstance.builder()
                .id("saga-1")
                .orderId("order-123")
                .customerId("cust-456")
                .totalAmount(BigDecimal.valueOf(100.0))
                .status(SagaStatus.PENDING_PAYMENT)
                .originalPayload(payload)
                .createdAt(Instant.now().minus(10, ChronoUnit.MINUTES))
                .updatedAt(Instant.now().minus(10, ChronoUnit.MINUTES))
                .build();

        OrderCreatedEvent originalEvent = new OrderCreatedEvent("order-123", "cust-456", BigDecimal.valueOf(100.0), List.of());
        String rollbackPayload = "{\"orderId\":\"order-123\",\"items\":[]}";

        when(sagaRepository.findStuckSagas(any(), any())).thenReturn(List.of(stuckSaga));
        when(objectMapper.writeValueAsString(any())).thenReturn(rollbackPayload);
        when(objectMapper.readValue(eq(payload), eq(OrderCreatedEvent.class))).thenReturn(originalEvent);

        sagaTimeoutSweeper.sweepOrphanedSagas();

        assertEquals(SagaStatus.TIMEOUT, stuckSaga.getStatus());

        ArgumentCaptor<OutboxEvent> outboxCaptor = ArgumentCaptor.forClass(OutboxEvent.class);
        verify(outboxEventRepository, times(2)).save(outboxCaptor.capture());

        List<OutboxEvent> savedEvents = outboxCaptor.getAllValues();
        assertTrue(savedEvents.stream().anyMatch(e -> "inventory-rollbacks".equals(e.getAggregateType())));
        assertTrue(savedEvents.stream().anyMatch(e -> "saga-results".equals(e.getAggregateType())));

        verify(sagaRepository, times(1)).save(stuckSaga);
    }

    @Test
    void sweepOrphanedSagas_WhenOrderIdIsNull_SkipsSaga() {
        SagaInstance nullOrderIdSaga = SagaInstance.builder()
                .id("saga-1")
                .orderId(null)
                .status(SagaStatus.PENDING_INVENTORY)
                .createdAt(Instant.now().minus(10, ChronoUnit.MINUTES))
                .updatedAt(Instant.now().minus(10, ChronoUnit.MINUTES))
                .build();

        when(sagaRepository.findStuckSagas(any(), any())).thenReturn(List.of(nullOrderIdSaga));

        sagaTimeoutSweeper.sweepOrphanedSagas();

        verify(sagaRepository, never()).save(any());
        verify(outboxEventRepository, never()).save(any());
    }

    @Test
    void sweepOrphanedSagas_WhenSerializationFails_ContinuesToNextSaga() throws Exception {
        SagaInstance stuckSaga = SagaInstance.builder()
                .id("saga-1")
                .orderId("order-123")
                .status(SagaStatus.PENDING_PAYMENT)
                .originalPayload("{\"orderId\":\"order-123\"}")
                .createdAt(Instant.now().minus(10, ChronoUnit.MINUTES))
                .updatedAt(Instant.now().minus(10, ChronoUnit.MINUTES))
                .build();

        when(sagaRepository.findStuckSagas(any(), any())).thenReturn(List.of(stuckSaga));
        when(objectMapper.writeValueAsString(any())).thenThrow(new RuntimeException("Serialization error"));

        sagaTimeoutSweeper.sweepOrphanedSagas();

        verify(sagaRepository, never()).save(any());
    }

    @Test
    void sweepOrphanedSagas_WhenPendingPaymentWithNullPayload_CompensatesWithoutOriginalEvent() throws Exception {
        SagaInstance stuckSaga = SagaInstance.builder()
                .id("saga-1")
                .orderId("order-123")
                .status(SagaStatus.PENDING_PAYMENT)
                .originalPayload(null)
                .createdAt(Instant.now().minus(10, ChronoUnit.MINUTES))
                .updatedAt(Instant.now().minus(10, ChronoUnit.MINUTES))
                .build();

        when(sagaRepository.findStuckSagas(any(), any())).thenReturn(List.of(stuckSaga));
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");

        sagaTimeoutSweeper.sweepOrphanedSagas();

        assertEquals(SagaStatus.TIMEOUT, stuckSaga.getStatus());
        verify(sagaRepository, times(1)).save(stuckSaga);
    }
}
