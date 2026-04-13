package com.orchestrix.saga_orchestrator.service.impl;

import com.orchestrix.saga_orchestrator.domain.model.OutboxEvent;
import com.orchestrix.saga_orchestrator.domain.model.SagaInstance;
import com.orchestrix.saga_orchestrator.domain.model.SagaStatus;
import com.orchestrix.saga_orchestrator.domain.port.InventoryCommandPublisher;
import com.orchestrix.saga_orchestrator.domain.port.PaymentCommandPublisher;
import com.orchestrix.saga_orchestrator.domain.repository.OutboxEventRepository;
import com.orchestrix.saga_orchestrator.domain.repository.SagaInstanceRepository;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.InventoryResponseEvent;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.OrderCreatedEvent;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.PaymentProcessedEvent;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ManualOverrideCommand;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.CompensationFailedEvent;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ReserveInventoryCommand;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.ProcessPaymentCommand;
import com.orchestrix.saga_orchestrator.infrastructure.messaging.dto.OrderItemDto;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SagaOrchestratorServiceImplTest {

    @Mock private SagaInstanceRepository sagaRepository;
    @Mock private InventoryCommandPublisher inventoryPublisher;
    @Mock private PaymentCommandPublisher paymentPublisher;
    @Mock private OutboxEventRepository outboxEventRepository;
    @Mock private ObjectMapper objectMapper;

    @InjectMocks
    private SagaOrchestratorServiceImpl sagaService;

    private OrderCreatedEvent orderCreatedEvent;
    private SagaInstance pendingInventorySaga;

    @BeforeEach
    void setUp() {
         OrderItemDto item = new OrderItemDto("prod-1", 1, BigDecimal.valueOf(100.0));
         orderCreatedEvent = new OrderCreatedEvent("order-123", "cust-456", BigDecimal.valueOf(100.0), List.of(item));

         pendingInventorySaga = SagaInstance.builder()
                 .orderId("order-123")
                 .customerId("cust-456")
                 .totalAmount(BigDecimal.valueOf(100.0))
                 .status(SagaStatus.PENDING_INVENTORY)
                 .originalPayload("{\"orderId\":\"order-123\",\"items\":[]}")
                 .build();
    }

    @Test
    void handleOrderCreated_Success_CreatesSagaAndPublishesCommand() throws Exception {
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.empty());
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");

        sagaService.handleOrderCreated(orderCreatedEvent);

        verify(inventoryPublisher, times(1)).publish(any(ReserveInventoryCommand.class));
        verify(sagaRepository, times(1)).save(argThat(saga -> 
                "order-123".equals(saga.getOrderId()) && saga.getStatus() == SagaStatus.PENDING_INVENTORY
        ));
    }

    @Test
    void handleOrderCreated_SagaExists_Skipped() {
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));

        sagaService.handleOrderCreated(orderCreatedEvent);

        verify(inventoryPublisher, never()).publish(any());
        verify(sagaRepository, never()).save(any());
    }

    @Test
    void handleInventoryResponse_Success_TransitionsToPayment() {
        InventoryResponseEvent response = new InventoryResponseEvent("order-123", true, "Reserved");
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));

        sagaService.handleInventoryResponse(response);

        verify(paymentPublisher, times(1)).publish(any(ProcessPaymentCommand.class));
        assertEquals(SagaStatus.PENDING_PAYMENT, pendingInventorySaga.getStatus());
        verify(sagaRepository, times(1)).save(pendingInventorySaga);
    }

    @Test
    void handleInventoryResponse_Failure_FailsSagaAndEmitsResult() throws Exception {
        InventoryResponseEvent response = new InventoryResponseEvent("order-123", false, "OutOfStock");
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");

        sagaService.handleInventoryResponse(response);

        verify(outboxEventRepository, times(1)).save(argThat(event -> 
                "saga-results".equals(event.getAggregateType())
        ));
        assertEquals(SagaStatus.INVENTORY_RESERVATION_FAILED, pendingInventorySaga.getStatus());
        verify(sagaRepository, times(1)).save(pendingInventorySaga);
    }

    @Test
    void handlePaymentResponse_Success_CompletesSaga() throws Exception {
        pendingInventorySaga.setStatus(SagaStatus.PENDING_PAYMENT);
        PaymentProcessedEvent response = new PaymentProcessedEvent("order-123", true, "Paid");
        
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");

        sagaService.handlePaymentResponse(response);

        assertEquals(SagaStatus.COMPLETED, pendingInventorySaga.getStatus());
        verify(outboxEventRepository, times(1)).save(argThat(event -> 
                "saga-results".equals(event.getAggregateType())
        ));
    }

    @Test
    void handlePaymentResponse_Failure_TriggersInventoryCompensation() throws Exception {
        pendingInventorySaga.setStatus(SagaStatus.PENDING_PAYMENT);
        PaymentProcessedEvent response = new PaymentProcessedEvent("order-123", false, "InsufficientFunds");
        
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");
        when(objectMapper.readValue(eq(pendingInventorySaga.getOriginalPayload()), eq(OrderCreatedEvent.class)))
                .thenReturn(orderCreatedEvent);

        sagaService.handlePaymentResponse(response);

        assertEquals(SagaStatus.COMPENSATING_INVENTORY, pendingInventorySaga.getStatus());
        verify(outboxEventRepository, times(1)).save(argThat(event -> 
                "inventory-rollbacks".equals(event.getAggregateType())
        ));
        verify(outboxEventRepository, times(1)).save(argThat(event -> 
                "saga-results".equals(event.getAggregateType())
        ));
    }

    @Test
    void handleInventoryResponse_WhenSagaAlreadyCompleted_IgnoresDuplicate() {
        pendingInventorySaga.setStatus(SagaStatus.COMPLETED);
        InventoryResponseEvent response = new InventoryResponseEvent("order-123", true, "Reserved");
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));

        sagaService.handleInventoryResponse(response);

        verify(paymentPublisher, never()).publish(any());
        verify(sagaRepository, never()).save(any());
    }

    @Test
    void handlePaymentResponse_WhenSagaAlreadyCompleted_IgnoresDuplicate() {
        pendingInventorySaga.setStatus(SagaStatus.COMPLETED);
        PaymentProcessedEvent response = new PaymentProcessedEvent("order-123", true, "Paid");
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));

        sagaService.handlePaymentResponse(response);

        verify(outboxEventRepository, never()).save(any());
    }

    @Test
    void handleManualOverride_ForceRefund_Success() throws Exception {
        pendingInventorySaga.setStatus(SagaStatus.PENDING_PAYMENT);
        ManualOverrideCommand command = new ManualOverrideCommand("order-123", "agent-1", "FORCE_REFUND", "Customer request");

        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");

        sagaService.handleManualOverride(command);

        assertEquals(SagaStatus.COMPENSATING_INVENTORY, pendingInventorySaga.getStatus());
        verify(outboxEventRepository, times(1)).save(argThat(event ->
                "saga-results".equals(event.getAggregateType())
        ));
    }

    @Test
    void handleManualOverride_WhenSagaCompleted_ThrowsException() {
        pendingInventorySaga.setStatus(SagaStatus.COMPLETED);
        ManualOverrideCommand command = new ManualOverrideCommand("order-123", "agent-1", "FORCE_REFUND", "Customer request");

        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));

        assertThrows(IllegalStateException.class, () -> {
            sagaService.handleManualOverride(command);
        });
    }

    @Test
    void handleManualOverride_UnknownAction_ThrowsException() {
        ManualOverrideCommand command = new ManualOverrideCommand("order-123", "agent-1", "UNKNOWN_ACTION", "Test");

        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));

        assertThrows(IllegalArgumentException.class, () -> {
            sagaService.handleManualOverride(command);
        });
    }

    @Test
    void handleCompensationFailed_SetsCompensationFailedStatus() {
        pendingInventorySaga.setStatus(SagaStatus.COMPENSATING_INVENTORY);
        CompensationFailedEvent event = new CompensationFailedEvent("order-123", "Inventory service unavailable");

        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));

        sagaService.handleCompensationFailed(event);

        assertEquals(SagaStatus.COMPENSATION_FAILED, pendingInventorySaga.getStatus());
        assertTrue(pendingInventorySaga.getFailureReason().contains("Rollback failed"));
        verify(sagaRepository, times(1)).save(pendingInventorySaga);
    }

    @Test
    void handleCompensationFailed_WhenSagaNotFound_ThrowsException() {
        CompensationFailedEvent event = new CompensationFailedEvent("unknown-order", "test reason");

        when(sagaRepository.findByOrderId("unknown-order")).thenReturn(Optional.empty());

        assertThrows(RuntimeException.class, () -> {
            sagaService.handleCompensationFailed(event);
        });
    }

    @Test
    void handleManualOverride_WhenSagaNotFound_ThrowsSagaNotFoundException() {
        ManualOverrideCommand command = new ManualOverrideCommand("unknown-order", "agent-1", "FORCE_REFUND", "Test");

        when(sagaRepository.findByOrderId("unknown-order")).thenReturn(Optional.empty());

        assertThrows(SagaOrchestratorServiceImpl.SagaNotFoundException.class, () -> {
            sagaService.handleManualOverride(command);
        });
    }

    @Test
    void handleManualOverride_WhenSagaInCompensationFailed_AllowsOverride() throws Exception {
        pendingInventorySaga.setStatus(SagaStatus.COMPENSATION_FAILED);
        ManualOverrideCommand command = new ManualOverrideCommand("order-123", "agent-1", "FORCE_REFUND", "Customer request");

        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");

        sagaService.handleManualOverride(command);

        assertEquals(SagaStatus.COMPENSATING_INVENTORY, pendingInventorySaga.getStatus());
        assertTrue(pendingInventorySaga.getFailureReason().contains("Manual BPO Refund"));
    }

    @Test
    void handleInventoryResponse_WhenSagaNotFound_ThrowsException() {
        InventoryResponseEvent response = new InventoryResponseEvent("unknown-order", true, "Reserved");
        when(sagaRepository.findByOrderId("unknown-order")).thenReturn(Optional.empty());

        assertThrows(RuntimeException.class, () -> {
            sagaService.handleInventoryResponse(response);
        });
    }

    @Test
    void handlePaymentResponse_WhenSagaNotFound_ThrowsException() {
        PaymentProcessedEvent response = new PaymentProcessedEvent("unknown-order", true, "Paid");
        when(sagaRepository.findByOrderId("unknown-order")).thenReturn(Optional.empty());

        assertThrows(RuntimeException.class, () -> {
            sagaService.handlePaymentResponse(response);
        });
    }

    @Test
    void handleInventoryResponse_WhenSagaInWrongState_IgnoresDuplicate() {
        pendingInventorySaga.setStatus(SagaStatus.COMPENSATING_INVENTORY);
        InventoryResponseEvent response = new InventoryResponseEvent("order-123", true, "Reserved");
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));

        sagaService.handleInventoryResponse(response);

        verify(paymentPublisher, never()).publish(any());
    }

    @Test
    void handlePaymentResponse_WhenSagaInWrongState_IgnoresDuplicate() {
        pendingInventorySaga.setStatus(SagaStatus.COMPENSATING_INVENTORY);
        PaymentProcessedEvent response = new PaymentProcessedEvent("order-123", true, "Paid");
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.of(pendingInventorySaga));

        sagaService.handlePaymentResponse(response);

        verify(outboxEventRepository, never()).save(any());
    }

    @Test
    void sagaNotFoundException_CanBeInstantiated() {
        SagaOrchestratorServiceImpl.SagaNotFoundException ex = 
            new SagaOrchestratorServiceImpl.SagaNotFoundException("test");
        assertEquals("test", ex.getMessage());
    }

    @Test
    void handleOrderCreated_WhenSerializationFails_ThrowsRuntimeException() throws Exception {
        OrderCreatedEvent event = new OrderCreatedEvent("order-123", "cust-456", BigDecimal.valueOf(100.0), List.of());
        when(sagaRepository.findByOrderId("order-123")).thenReturn(Optional.empty());
        when(objectMapper.writeValueAsString(event)).thenThrow(new RuntimeException("JSON error"));

        assertThrows(RuntimeException.class, () -> sagaService.handleOrderCreated(event));
    }
}
